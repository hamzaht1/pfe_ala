"""Router /content — pipeline PDF (M6) + résumé vidéo à la demande."""
from __future__ import annotations

import logging

from bson import ObjectId
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from openai import OpenAIError
from pydantic import BaseModel, Field

from app.content.processor import process_pdf
from app.core.security import verify_internal_key
from app.db import client as db_client
from app.llm import client as llm_client
from app.llm.client import Provider

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])

MAX_TRANSCRIPT_CHARS_FOR_SUMMARY = 20_000

_SUMMARY_SYSTEM = """Tu es un assistant pédagogique pour techniciens de maintenance.
À partir de la transcription d'une vidéo de formation, produis un résumé structuré en français :
- 2-3 phrases d'introduction (sujet + objectif pédagogique)
- 4-7 points clés en bullet (sous forme « - … »)
- 1-2 phrases de conclusion / takeaway

Reste factuel, pas d'invention. Si la transcription est incohérente ou tronquée, signale-le."""


class ProcessRequest(BaseModel):
    content_item_id: str = Field(..., alias="contentItemId", min_length=24, max_length=24)

    model_config = {"populate_by_name": True}


class ProcessResponse(BaseModel):
    queued: bool
    content_item_id: str


@router.post("/process", response_model=ProcessResponse, status_code=status.HTTP_202_ACCEPTED)
async def start_processing(
    body: ProcessRequest,
    bg: BackgroundTasks,
) -> ProcessResponse:
    """
    Enregistre le job de traitement en BackgroundTask et retourne 202
    immédiatement. Le frontend polle GET /api/content/:id pour suivre
    l'avancement via processing.status.
    """
    if not db_client.is_connected():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB non connecté côté Python",
        )

    logger.info("Queuing PDF processing for contentItem=%s", body.content_item_id)
    bg.add_task(process_pdf, body.content_item_id)
    return ProcessResponse(queued=True, content_item_id=body.content_item_id)


# ============================================================
# Résumé IA d'une vidéo à partir de sa transcription Whisper
# ============================================================

class SummarizeRequest(BaseModel):
    content_item_id: str = Field(..., alias="contentItemId", min_length=24, max_length=24)
    force_refresh: bool = Field(False, alias="forceRefresh")
    model_config = {"populate_by_name": True}


class SummarizeResponse(BaseModel):
    summary: str
    cached: bool
    provider: str | None = None
    model: str | None = None
    fallback_used: bool = False


@router.post("/summarize-video", response_model=SummarizeResponse)
async def summarize_video(body: SummarizeRequest) -> SummarizeResponse:
    """
    Génère (ou retourne en cache) un résumé structuré d'une vidéo, à partir
    de sa transcription Whisper. Le résumé est persisté dans
    ContentItem.aiTags.summary pour éviter de recalculer.
    """
    if not db_client.is_connected():
        raise HTTPException(503, "MongoDB non connecté")

    items = db_client.db()["contentitems"]
    oid = ObjectId(body.content_item_id)
    item = await items.find_one({"_id": oid})
    if not item:
        raise HTTPException(404, "ContentItem introuvable")

    if item.get("type") != "video":
        raise HTTPException(400, "Le résumé n'est disponible que pour les vidéos")

    transcript = item.get("transcript") or {}
    if transcript.get("status") != "done":
        raise HTTPException(
            400,
            f"Transcription pas encore prête (status={transcript.get('status', 'idle')})",
        )

    text = transcript.get("text") or ""
    if len(text.strip()) < 50:
        raise HTTPException(400, "Transcription trop courte pour résumer")

    existing = (item.get("aiTags") or {}).get("summary")
    if existing and not body.force_refresh:
        return SummarizeResponse(summary=existing, cached=True)

    truncated_text = text[:MAX_TRANSCRIPT_CHARS_FOR_SUMMARY]
    user_prompt = (
        f"Transcription de la vidéo « {item.get('title', '?')} » "
        f"({len(text)} chars{', tronquée pour résumé' if len(text) > MAX_TRANSCRIPT_CHARS_FOR_SUMMARY else ''}) :\n\n"
        f"{truncated_text}\n\n"
        f"Génère le résumé selon les règles du système."
    )

    try:
        result = await llm_client.chat_complete(
            prompt=user_prompt,
            system=_SUMMARY_SYSTEM,
            provider=Provider.OPENROUTER,
            temperature=0.3,
            max_tokens=600,
        )
    except OpenAIError as exc:
        logger.warning("Video summary LLM failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Service IA temporairement saturé. Réessaie dans quelques minutes.",
        ) from exc

    summary = result["content"].strip()

    # Persiste dans aiTags.summary pour cache
    await items.update_one(
        {"_id": oid},
        {
            "$set": {
                "aiTags.summary": summary,
                "aiTags.generatedAt": db_client.utc_now(),
                "updatedAt": db_client.utc_now(),
            },
        },
    )

    return SummarizeResponse(
        summary=summary,
        cached=False,
        provider=result["provider"],
        model=result["model"],
        fallback_used=result.get("fallback_used", False),
    )
