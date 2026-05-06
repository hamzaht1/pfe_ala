"""Readiness predictor — probabilité qu'un apprenant valide un cours.

Combine signaux déterministes (scores par module, theta IRT, attempts) et
un avis qualitatif LLM pour produire :
  - score 0-100 (likelihood de validation)
  - statut : not_ready / almost_ready / ready / validated
  - explication courte
  - 2-3 actions recommandées

Le score numérique est calculé côté router (déterministe, cohérent), le LLM
ajoute la couche explicative + actions.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Any

from pydantic import BaseModel, Field, ValidationError

from openai import OpenAIError

from app.llm import client as llm_client
from app.llm.client import Provider
from app.recommender.readiness_score import compute_readiness_score  # re-export

logger = logging.getLogger(__name__)

__all__ = [
    "compute_readiness_score",
    "explain_readiness",
    "ReadinessNarrative",
]


class ReadinessNarrative(BaseModel):
    explanation: str = Field(..., min_length=10, max_length=500)
    next_actions: list[str] = Field(default_factory=list, max_length=4)


_SYSTEM = """Tu es un coach pédagogique en formation maintenance industrielle.
Tu DOIS répondre UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.

On te fournit le score numérique de readiness déjà calculé (déterministe) et
les stats détaillées par module. Ta mission : produire UNIQUEMENT le narratif
qui aide l'apprenant à comprendre où il en est.

Format JSON attendu :
{
  "explanation": "2-3 phrases en français qui expliquent le score (forces + manques principaux)",
  "next_actions": [
    "action 1 concrète et brève",
    "action 2",
    "action 3"
  ]
}

Règles :
  - explanation : factuelle, ne pas inventer de chiffres autres que ceux fournis
  - next_actions : 2 à 4 actions concrètes (« Rejouer le module X », « Réviser le concept Y »)
  - Si le cours est validé (score=100), célèbre brièvement et propose 1 cours connexe à explorer
"""


def _extract_json(text: str) -> dict | None:
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end > start:
        try:
            return json.loads(text[start : end + 1])
        except json.JSONDecodeError:
            return None
    return None


def _format_modules(modules: list[dict[str, Any]]) -> str:
    lines = []
    for m in modules:
        best = m.get("best_score")
        best_str = f"{best}/100" if best is not None else "—"
        lines.append(
            f"- « {m.get('title', '?')} » (passing={m.get('passing_score', 70)}) "
            f": status={m.get('status')}, best={best_str}, attempts={m.get('attempts', 0)}"
        )
    return "\n".join(lines) if lines else "Aucun module"


async def explain_readiness(
    *,
    course_title: str,
    score: int,
    status: str,
    modules: list[dict[str, Any]],
    overall_theta: float,
    provider: Provider = Provider.OPENROUTER,
) -> dict[str, Any]:
    """Demande au LLM une explication + actions à partir du score déterministe."""
    user_prompt = (
        f"### Cours : {course_title}\n"
        f"Score readiness calculé : {score}/100 (statut : {status})\n"
        f"Niveau IRT global de l'apprenant (theta) : {overall_theta:.2f}\n\n"
        f"### Modules du cours\n{_format_modules(modules)}\n\n"
        f"Génère le narratif JSON."
    )
    try:
        result = await llm_client.chat_complete(
            prompt=user_prompt,
            system=_SYSTEM,
            provider=provider,
            temperature=0.3,
            max_tokens=512,
            response_format={"type": "json_object"},
        )
    except OpenAIError as exc:
        # OpenRouter free tier régulièrement rate-limité upstream → on dégrade
        # gracieusement avec le narratif déterministe au lieu de propager un 500.
        logger.warning("Readiness LLM unavailable (%s) — fallback", exc)
        return {
            "explanation": _fallback_explanation(score, status, modules),
            "next_actions": _fallback_actions(modules),
        }

    parsed = _extract_json(result["content"])
    if not parsed:
        logger.warning("Readiness narrative: no JSON, fallback")
        return {
            "explanation": _fallback_explanation(score, status, modules),
            "next_actions": _fallback_actions(modules),
        }
    try:
        narrative = ReadinessNarrative(**parsed)
    except ValidationError as exc:
        logger.warning("Readiness narrative invalid (%s) — fallback", exc)
        return {
            "explanation": _fallback_explanation(score, status, modules),
            "next_actions": _fallback_actions(modules),
        }
    return narrative.model_dump()


def _fallback_explanation(score: int, status: str, modules: list[dict[str, Any]]) -> str:
    completed = sum(1 for m in modules if m.get("status") == "completed")
    return (
        f"Tu es à {score}/100 sur ce cours ({status}). "
        f"{completed}/{len(modules)} module(s) validé(s). "
        f"Continue à progresser sur les modules non terminés."
    )


def _fallback_actions(modules: list[dict[str, Any]]) -> list[str]:
    actions = []
    for m in modules:
        if m.get("status") != "completed":
            actions.append(f"Compléter le module « {m.get('title', '?')} »")
        if len(actions) >= 3:
            break
    if not actions:
        actions.append("Cours validé, explorer un cours connexe.")
    return actions
