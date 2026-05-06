"""Recommandations de cours via LLM — remplace un classique collaborative filtering.

Le LLM reçoit un profil apprenant (poste, département, niveau global) + son
historique (cours commencés/finis avec scores) + une liste de cours candidats
non encore terminés, et renvoie les 3 plus pertinents avec une justification
courte en français.

Pourquoi pas un modèle ML maison : pas assez de données utilisateurs au début,
et la recommandation par expertise métier (poste → domaines pertinents) est
exactement ce qu'un LLM sait faire avec contexte structuré.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Any

from openai import OpenAIError
from pydantic import BaseModel, Field, ValidationError

from app.llm import client as llm_client
from app.llm.client import Provider

logger = logging.getLogger(__name__)


class Recommendation(BaseModel):
    course_id: str = Field(..., min_length=24, max_length=24)
    reason: str = Field(..., min_length=10, max_length=300)
    score: int = Field(..., ge=0, le=100)


class RecommenderResult(BaseModel):
    recommendations: list[Recommendation]


_SYSTEM = """Tu es un conseiller pédagogique expert en formation maintenance industrielle.
Tu DOIS répondre UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.

Mission : sélectionner les 3 cours les plus pertinents pour cet apprenant
parmi la liste de candidats. Privilégie :
  1. Cours alignés sur le poste/département de l'apprenant
  2. Cours qui comblent ses lacunes (scores faibles dans des domaines proches)
  3. Cours du bon niveau (ne pas proposer "expert" si l'apprenant débute)
  4. Diversité des domaines (éviter de tout proposer dans le même domaine)

Format JSON attendu :
{
  "recommendations": [
    {
      "course_id": "<_id MongoDB sur 24 caractères>",
      "reason": "1 phrase concise en français expliquant la pertinence",
      "score": 85
    }
  ]
}

Le score (0-100) traduit la pertinence : 100 = match parfait, 50 = match modéré.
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


def _format_profile(profile: dict[str, Any]) -> str:
    parts = []
    if profile.get("job_title"):
        parts.append(f"Poste : {profile['job_title']}")
    if profile.get("department"):
        parts.append(f"Département : {profile['department']}")
    if profile.get("role"):
        parts.append(f"Rôle plateforme : {profile['role']}")
    return "\n".join(parts) if parts else "Profil non renseigné"


def _format_history(history: list[dict[str, Any]]) -> str:
    if not history:
        return "Aucun cours commencé pour le moment."
    lines = []
    for h in history[:20]:
        status = h.get("status", "?")
        score = h.get("best_score")
        score_str = f", meilleur score {score}/100" if score is not None else ""
        lines.append(
            f"- « {h.get('course_title', '?')} » "
            f"({h.get('domaine', '?')}/{h.get('niveau', '?')}) : {status}{score_str}"
        )
    return "\n".join(lines)


def _format_candidates(candidates: list[dict[str, Any]]) -> str:
    lines = []
    for c in candidates[:30]:
        lines.append(
            f"- _id={c['_id']} | « {c.get('title', '?')} » "
            f"| domaine={c.get('domaine', '?')} | niveau={c.get('niveau', '?')}"
            + (f" | équipement={c.get('equipement')}" if c.get("equipement") else "")
        )
    return "\n".join(lines)


async def recommend_courses(
    *,
    profile: dict[str, Any],
    history: list[dict[str, Any]],
    candidates: list[dict[str, Any]],
    top_k: int = 3,
    provider: Provider = Provider.OPENROUTER,
) -> list[dict[str, Any]]:
    """
    Args:
        profile: {job_title, department, role}
        history: liste de {course_title, domaine, niveau, status, best_score}
        candidates: liste de cours publiés non terminés
                    [{_id, title, domaine, niveau, equipement, description}]
        top_k: nombre de recommandations à retourner

    Returns:
        Liste de dicts {course_id, reason, score} (au plus top_k éléments).
    """
    if not candidates:
        return []

    valid_ids = {c["_id"] for c in candidates}

    user_prompt = (
        f"### Profil apprenant\n{_format_profile(profile)}\n\n"
        f"### Historique formations\n{_format_history(history)}\n\n"
        f"### Cours candidats (sélectionner exactement {top_k})\n"
        f"{_format_candidates(candidates)}\n\n"
        f"Rappel : réponse en JSON uniquement, le course_id doit être copié à l'identique "
        f"depuis la liste ci-dessus."
    )

    try:
        result = await llm_client.chat_complete(
            prompt=user_prompt,
            system=_SYSTEM,
            provider=provider,
            temperature=0.3,
            max_tokens=1024,
            response_format={"type": "json_object"},
        )
    except OpenAIError as exc:
        # Rate-limit / panne provider → fallback : top top_k cours du même domaine
        # que le profil ou les premiers candidats, sans personnalisation poussée.
        logger.warning("Recommender LLM unavailable (%s) — fallback", exc)
        return _fallback_recommendations(profile, candidates, top_k)

    parsed = _extract_json(result["content"])
    if not parsed or "recommendations" not in parsed:
        logger.error("Recommender failed — no valid JSON: %s", result["content"][:200])
        return _fallback_recommendations(profile, candidates, top_k)

    out: list[dict[str, Any]] = []
    for r in parsed["recommendations"]:
        try:
            rec = Recommendation(**r)
        except ValidationError as exc:
            logger.warning("Skipping malformed recommendation: %s", exc)
            continue
        if rec.course_id not in valid_ids:
            logger.warning("LLM hallucinated course_id=%s — skipped", rec.course_id)
            continue
        out.append(rec.model_dump())
        if len(out) >= top_k:
            break

    if not out:
        return _fallback_recommendations(profile, candidates, top_k)
    return out


def _fallback_recommendations(
    profile: dict[str, Any],
    candidates: list[dict[str, Any]],
    top_k: int,
) -> list[dict[str, Any]]:
    """Sélection sans LLM : priorise le département apprenant + premier niveau."""
    dept = (profile.get("department") or "").lower()
    job = (profile.get("job_title") or "").lower()

    def affinity(c):
        text = f"{c.get('domaine', '')} {c.get('equipement', '')}".lower()
        score = 0
        for token in dept.split() + job.split():
            if len(token) > 3 and token in text:
                score += 10
        # bonus niveau débutant si profil pas senior
        if c.get("niveau") == "debutant" and "senior" not in job:
            score += 2
        return score

    ranked = sorted(candidates, key=affinity, reverse=True)
    out = []
    for c in ranked[:top_k]:
        out.append(
            {
                "course_id": c["_id"],
                "reason": (
                    f"Cours {c.get('domaine', '?')} niveau {c.get('niveau', '?')} "
                    f"— sélection automatique (service IA temporairement indisponible)."
                ),
                "score": 60,
            }
        )
    return out
