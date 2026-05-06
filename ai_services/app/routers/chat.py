"""Router /chat — conversation IA pour apprenants avec attachments.

Flow :
  - Node poste les messages historiques + URLs des pièces jointes (déjà
    sur Cloudinary). Python ne stocke rien lui-même.
  - Pour chaque PDF attaché : on télécharge + extrait le texte via PyMuPDF
    et on prépend dans le contenu du message user (les LLM n'ouvrent pas
    de PDF natifs sur l'API standard).
  - Pour les images : on construit un message multimodal OpenAI-format et
    on route vers un modèle vision (Gemini Flash free par défaut).
  - Fallback automatique cascade Groq via chat_complete_multimodal.
"""
from __future__ import annotations

import logging
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from openai import OpenAIError
from pydantic import BaseModel, Field

from app.content.extractor import extract_pdf
from app.core.security import verify_internal_key
from app.llm import client as llm_client
from app.llm.client import Provider

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])

# Modèle vision par défaut (Gemini 2.0 Flash, gratuit sur OpenRouter)
VISION_MODEL = "google/gemini-2.0-flash-exp:free"
# Limite chars d'un PDF injecté dans le prompt (économie tokens)
MAX_PDF_CHARS = 8_000

_SYSTEM = """Tu es un assistant pédagogique pour techniciens de maintenance industrielle.
Tu réponds en français, de manière concise et structurée.
Tu peux analyser des images d'équipements (schémas, vues éclatées, photos de pannes)
et synthétiser des PDF de documentation technique.

Règles :
- Réponses courtes et factuelles, jamais inventer de données
- Si l'utilisateur joint un document/image et pose une question : répondre en t'appuyant
  prioritairement sur ce contenu
- Si tu n'as pas l'info, le dire explicitement
- Citer les pages PDF si pertinent (« voir page 4 du document »)
"""


class ChatAttachment(BaseModel):
    type: Literal["image", "pdf"]
    url: str
    filename: str | None = None


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = ""
    attachments: list[ChatAttachment] = Field(default_factory=list)


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    user_id: str = Field(..., alias="userId")
    model_config = {"populate_by_name": True}


class ChatResponse(BaseModel):
    content: str
    provider: str
    model: str
    fallback_used: bool
    latency_ms: int
    pdf_extractions: list[dict[str, Any]] = Field(default_factory=list)


async def _enrich_user_message_with_pdfs(
    msg: ChatMessage,
) -> tuple[str, list[dict[str, Any]]]:
    """Extrait le texte des PDFs attachés et le préfixe au contenu du message."""
    extractions: list[dict[str, Any]] = []
    pdf_blocks: list[str] = []

    for att in msg.attachments:
        if att.type != "pdf":
            continue
        try:
            extracted = await extract_pdf(att.url)
        except Exception as exc:  # noqa: BLE001
            logger.warning("PDF extract failed for %s: %s", att.url, exc)
            extractions.append(
                {"filename": att.filename, "error": str(exc)[:200]},
            )
            continue

        text = extracted.full_text[:MAX_PDF_CHARS]
        truncated = extracted.char_count > MAX_PDF_CHARS
        block = (
            f"### Document PDF joint « {att.filename or 'document.pdf'} »"
            f" ({extracted.page_count} pages, {extracted.char_count} chars"
            f"{' — tronqué' if truncated else ''})\n\n"
            f"{text}\n\n---\n"
        )
        pdf_blocks.append(block)
        extractions.append(
            {
                "filename": att.filename,
                "pages": extracted.page_count,
                "chars": extracted.char_count,
                "truncated": truncated,
            },
        )

    if not pdf_blocks:
        return msg.content, extractions

    prefix = "\n\n".join(pdf_blocks)
    enriched = f"{prefix}\n### Question\n{msg.content}"
    return enriched, extractions


def _build_openai_messages(
    chat_messages: list[ChatMessage],
    enriched_last_user_content: str,
    image_urls: list[str],
) -> list[dict[str, Any]]:
    """Convertit l'historique en messages OpenAI-format, vision si images."""
    out: list[dict[str, Any]] = [{"role": "system", "content": _SYSTEM}]

    # Historique sauf dernier user (qu'on enrichit avec PDF/images)
    *history, last = chat_messages
    for m in history:
        out.append({"role": m.role, "content": m.content})

    # Dernier user : multimodal si images
    if image_urls:
        content_parts: list[dict[str, Any]] = [
            {"type": "text", "text": enriched_last_user_content},
        ]
        for url in image_urls:
            content_parts.append(
                {"type": "image_url", "image_url": {"url": url}},
            )
        out.append({"role": "user", "content": content_parts})
    else:
        out.append({"role": "user", "content": enriched_last_user_content})

    return out


@router.post("/respond", response_model=ChatResponse)
async def chat_respond(body: ChatRequest) -> ChatResponse:
    if not body.messages:
        raise HTTPException(status_code=400, detail="messages vide")
    if body.messages[-1].role != "user":
        raise HTTPException(
            status_code=400, detail="Dernier message doit être role=user",
        )

    last_user = body.messages[-1]

    # 1. Enrichir avec extraits PDF
    enriched_content, pdf_extractions = await _enrich_user_message_with_pdfs(last_user)

    # 2. Collecter URLs images
    image_urls = [a.url for a in last_user.attachments if a.type == "image"]

    # 3. Choisir le modèle : vision si images, sinon cascade default
    use_vision = len(image_urls) > 0
    selected_model = VISION_MODEL if use_vision else None

    # 4. Construire les messages OpenAI-format
    openai_messages = _build_openai_messages(
        body.messages, enriched_content, image_urls,
    )

    # 5. Appel LLM
    try:
        result = await llm_client.chat_complete_multimodal(
            messages=openai_messages,
            provider=Provider.OPENROUTER,
            model=selected_model,
            temperature=0.4,
            max_tokens=1500,
        )
    except OpenAIError as exc:
        logger.warning("Chat LLM failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Service IA temporairement saturé. Réessaie dans quelques minutes "
                "ou retire les pièces jointes."
            ),
        ) from exc

    return ChatResponse(
        content=result["content"],
        provider=result["provider"],
        model=result["model"],
        fallback_used=result.get("fallback_used", False),
        latency_ms=result["latency_ms"],
        pdf_extractions=pdf_extractions,
    )
