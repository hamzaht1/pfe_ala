"""Analyse de lacunes — repère les topics faibles d'un apprenant via ses réponses.

Pipeline :
  1. Agréger les Answer de l'utilisateur (correct/incorrect) par module et par domaine
  2. Calculer le taux d'erreur par groupe
  3. Envoyer au LLM les groupes les plus faibles + un échantillon de questions
     mal répondues pour qu'il identifie les concepts sous-jacents
  4. Le LLM retourne un résumé structuré : topics, gravité, modules à rejouer

Pourquoi LLM plutôt qu'un classifieur : les concepts mal maîtrisés sont rarement
visibles d'une simple stat "domaine X = 45% d'erreurs" — il faut comprendre la
nature des questions ratées (calculs vs vocabulaire vs procédure…).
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


class WeakTopic(BaseModel):
    topic: str = Field(..., min_length=3, max_length=120)
    severity: str = Field(..., pattern=r"^(low|medium|high)$")
    error_rate: int = Field(..., ge=0, le=100)
    why: str = Field(..., min_length=10, max_length=400)
    recommended_module_ids: list[str] = Field(default_factory=list)


class GapAnalysisResult(BaseModel):
    summary: str
    weak_topics: list[WeakTopic]


_SYSTEM = """Tu es un coach pédagogique en formation maintenance industrielle.
Tu DOIS répondre UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.

Mission : analyser les statistiques de réponses d'un apprenant et identifier
ses 3 à 5 lacunes principales. Pour chaque lacune :
  - Donne un nom de concept clair (ex : « lecture des schémas hydrauliques »,
    « calcul de pertes de charge », « consignation électrique »)
  - Évalue la gravité : low (<30% erreurs), medium (30-60%), high (>60%)
  - Explique en 1-2 phrases POURQUOI tu identifies cette lacune (pattern dans les questions ratées)
  - Recommande 0 à 2 modules à rejouer parmi ceux fournis
    (utiliser leur _id à 24 caractères tel quel, ne pas inventer)

Format JSON attendu :
{
  "summary": "1-2 phrases en français résumant le profil apprenant",
  "weak_topics": [
    {
      "topic": "...",
      "severity": "medium",
      "error_rate": 45,
      "why": "...",
      "recommended_module_ids": ["66f1a2..."]
    }
  ]
}

Si l'apprenant n'a pas de lacune notable, renvoie weak_topics: [] et résume positivement.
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


def _format_module_stats(stats: list[dict[str, Any]]) -> str:
    lines = []
    for s in stats[:15]:
        lines.append(
            f"- _id={s['module_id']} | « {s.get('module_title', '?')} » "
            f"| domaine={s.get('domaine', '?')}/{s.get('niveau', '?')} "
            f"| {s['answered']} réponses, {s['wrong']} erreurs ({s['error_rate']}%)"
        )
    return "\n".join(lines) if lines else "Aucune donnée"


def _format_wrong_samples(samples: list[dict[str, Any]]) -> str:
    lines = []
    for s in samples[:12]:
        lines.append(
            f"- [{s.get('domaine', '?')}] « {s.get('text', '')[:150]} »"
        )
    return "\n".join(lines) if lines else "—"


async def analyze_gaps(
    *,
    module_stats: list[dict[str, Any]],
    wrong_samples: list[dict[str, Any]],
    provider: Provider = Provider.OPENROUTER,
) -> dict[str, Any]:
    """
    Args:
        module_stats: [{module_id, module_title, domaine, niveau, answered, wrong, error_rate}]
                      pré-trié par error_rate desc, ne contenir QUE les modules joués.
        wrong_samples: [{text, domaine, niveau}] échantillon de questions ratées récentes.

    Returns:
        {summary: str, weak_topics: [WeakTopic.model_dump()]}
    """
    if not module_stats:
        return {
            "summary": (
                "Pas encore assez de données pour analyser tes lacunes. "
                "Termine quelques quiz pour démarrer le diagnostic."
            ),
            "weak_topics": [],
        }

    valid_module_ids = {s["module_id"] for s in module_stats}

    user_prompt = (
        f"### Statistiques par module (taux d'erreur décroissant)\n"
        f"{_format_module_stats(module_stats)}\n\n"
        f"### Échantillon de questions mal répondues récemment\n"
        f"{_format_wrong_samples(wrong_samples)}\n\n"
        f"Identifie les lacunes et propose les modules à rejouer "
        f"(uniquement parmi les _id ci-dessus)."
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
        # Rate-limit / panne provider → fallback déterministe minimal :
        # on liste les 3 modules au plus haut taux d'erreur sans nommage de concept.
        logger.warning("Gap analysis LLM unavailable (%s) — fallback", exc)
        return _fallback_gap_analysis(module_stats)

    parsed = _extract_json(result["content"])
    if not parsed:
        logger.error("Gap analysis failed — no JSON: %s", result["content"][:200])
        return _fallback_gap_analysis(module_stats)

    try:
        validated = GapAnalysisResult(**parsed)
    except ValidationError as exc:
        logger.error("Gap analysis JSON invalid: %s", exc)
        raise RuntimeError("Réponse LLM mal formée") from exc

    cleaned: list[dict[str, Any]] = []
    for wt in validated.weak_topics:
        # Filtre les module_ids hallucinés
        valid_recos = [m for m in wt.recommended_module_ids if m in valid_module_ids]
        item = wt.model_dump()
        item["recommended_module_ids"] = valid_recos
        cleaned.append(item)

    return {"summary": validated.summary, "weak_topics": cleaned}


def _fallback_gap_analysis(module_stats: list[dict[str, Any]]) -> dict[str, Any]:
    """Fallback sans LLM : top 3 modules à plus haut taux d'erreur, gravité brute."""
    top = module_stats[:3]
    weak = []
    for m in top:
        rate = m.get("error_rate", 0)
        if rate >= 60:
            sev = "high"
        elif rate >= 30:
            sev = "medium"
        else:
            sev = "low"
        weak.append(
            {
                "topic": m.get("module_title", "Module à revoir"),
                "severity": sev,
                "error_rate": rate,
                "why": (
                    f"Taux d'erreur élevé ({rate}%) sur ce module — "
                    f"{m.get('wrong', 0)}/{m.get('answered', 0)} mauvaises réponses."
                ),
                "recommended_module_ids": [m["module_id"]],
            }
        )
    return {
        "summary": (
            "Service IA temporairement indisponible — voici tes modules les "
            "plus difficiles d'après tes réponses."
        ),
        "weak_topics": weak,
    }
