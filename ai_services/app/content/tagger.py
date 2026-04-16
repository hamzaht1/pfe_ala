"""Auto-tagging d'un document via LLM.

Problématique :
  Les modèles gratuits (Llama, DeepSeek) ne respectent pas toujours le
  response_format=json_object. On adopte donc une approche défensive :
    1. Prompt explicite avec schéma et exemples
    2. Demande JSON mode
    3. Parsing Pydantic strict
    4. Retry une fois avec un prompt "reprend le JSON valide" si échec

Output Pydantic : TagResult (domaine, niveau, equipement, summary, confidence)
"""
from __future__ import annotations

import json
import logging
import re
from typing import Optional

from pydantic import BaseModel, Field, ValidationError

from app.llm import client as llm_client
from app.llm.client import Provider

logger = logging.getLogger(__name__)


# Enums stables — doivent matcher server/src/models/constants.js
DOMAINES = ["hydraulique", "electrique", "pneumatique", "mecanique", "automatisme", "securite"]
NIVEAUX = ["debutant", "intermediaire", "avance", "expert"]


class TagResult(BaseModel):
    domaine: str = Field(..., description="Un de : " + ", ".join(DOMAINES))
    niveau: str = Field(..., description="Un de : " + ", ".join(NIVEAUX))
    equipement: str = Field(default="", description="Équipement principal visé, string libre")
    summary: str = Field(default="", description="Résumé en 2-3 phrases, français")
    confidence: float = Field(default=0.6, ge=0.0, le=1.0)

    @classmethod
    def normalize(cls, raw: dict) -> "TagResult":
        """Nettoie les valeurs avant validation (lowercase, strip, fallback)."""
        domaine = str(raw.get("domaine", "")).strip().lower()
        if domaine not in DOMAINES:
            # Tentative de matching approximatif
            for d in DOMAINES:
                if d in domaine or domaine in d:
                    domaine = d
                    break
            else:
                domaine = "mecanique"  # fallback générique

        niveau = str(raw.get("niveau", "")).strip().lower()
        if niveau not in NIVEAUX:
            niveau = "debutant"

        return cls(
            domaine=domaine,
            niveau=niveau,
            equipement=str(raw.get("equipement", "")).strip()[:200],
            summary=str(raw.get("summary", "")).strip()[:800],
            confidence=float(raw.get("confidence", 0.6) or 0.6),
        )


_SYSTEM_PROMPT = """Tu es un expert en maintenance industrielle qui classe des documents de formation.
Tu DOIS répondre uniquement avec un objet JSON valide, sans texte avant ni après.
Format attendu :
{
  "domaine": "hydraulique" | "electrique" | "pneumatique" | "mecanique" | "automatisme" | "securite",
  "niveau": "debutant" | "intermediaire" | "avance" | "expert",
  "equipement": "string court décrivant l'équipement principal (ex: 'pompe centrifuge', 'automate S7-1500')",
  "summary": "résumé en 2-3 phrases, français, à destination d'un technicien",
  "confidence": 0.0 à 1.0
}"""


def _build_user_prompt(document_excerpt: str, title: str | None = None) -> str:
    header = f"Titre du document : {title}\n\n" if title else ""
    return (
        f"{header}Analyse le document de formation suivant et renvoie la classification JSON.\n\n"
        f"Début du document :\n```\n{document_excerpt}\n```"
    )


def _extract_json(text: str) -> Optional[dict]:
    """
    Tolère les LLM qui enrobent le JSON (markdown, texte autour).
    Cherche la première accolade { et la dernière } et essaie de parser.
    """
    text = text.strip()
    # Retirer les fences markdown si présentes
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    # Tentative par matching de braces
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            return None
    return None


async def auto_tag(
    document_excerpt: str,
    *,
    title: str | None = None,
    provider: Provider = Provider.OPENROUTER,
) -> TagResult:
    """
    Classifie le document. Tronque l'extrait à 4000 caractères pour rester
    dans les context-windows gratuits et limiter les tokens.
    """
    excerpt = document_excerpt[:4000]
    user_prompt = _build_user_prompt(excerpt, title)

    async def _call(extra_instruction: str = "") -> dict:
        prompt = user_prompt + extra_instruction
        result = await llm_client.chat_complete(
            prompt=prompt,
            system=_SYSTEM_PROMPT,
            provider=provider,
            temperature=0.2,
            max_tokens=600,
            response_format={"type": "json_object"},
        )
        return result

    # Tentative 1
    result = await _call()
    parsed = _extract_json(result["content"])

    # Tentative 2 (retry si parsing a échoué)
    if parsed is None:
        logger.warning("Auto-tag: JSON malformé — retry avec instruction renforcée")
        result = await _call(
            "\n\nRAPPEL STRICT : ta réponse DOIT être uniquement un objet JSON valide, "
            "sans aucun texte avant ou après, sans balises markdown.",
        )
        parsed = _extract_json(result["content"])

    if parsed is None:
        raise RuntimeError(
            f"Auto-tag impossible — LLM n'a pas renvoyé de JSON exploitable : "
            f"{result['content'][:200]}",
        )

    try:
        return TagResult.normalize(parsed)
    except ValidationError as exc:
        raise RuntimeError(f"Auto-tag validation failed: {exc}") from exc
