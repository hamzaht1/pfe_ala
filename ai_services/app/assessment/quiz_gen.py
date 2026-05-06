"""Génération de questions de quiz à partir de chunks documentaires via LLM.

Produit un mix de MCQ (4 options) et de Vrai/Faux avec :
  - difficulté estimée (0-1 pour l'IRT)
  - explication détaillée de la bonne réponse
  - tags de domaine pour filtrage

Le prompt est structuré pour obtenir du JSON strict même avec les modèles
free-tier (Llama 3.3, DeepSeek).
"""
from __future__ import annotations

import json
import logging
import re
from typing import Any

from openai import OpenAIError
from pydantic import BaseModel, Field

from app.config import settings
from app.llm import client as llm_client
from app.llm.client import Provider

logger = logging.getLogger(__name__)


class GeneratedQuestion(BaseModel):
    type: str = Field(..., pattern=r"^(mcq|true_false)$")
    text: str
    options: list[dict[str, str]] = []  # [{id: "a", text: "..."}, ...]
    correct_option_id: str | None = None  # for mcq
    correct_answer: bool | None = None  # for true_false
    explanation: str = ""
    difficulty: float = Field(0.5, ge=0.0, le=1.0)


class QuizGenResult(BaseModel):
    questions: list[GeneratedQuestion]


_SYSTEM = """Tu es un expert en création de quiz pour la formation en maintenance industrielle.
Tu DOIS répondre UNIQUEMENT avec un objet JSON valide, sans texte avant ou après.

Règles :
- Génère exactement le nombre de questions demandé
- Mix recommandé : 70% MCQ (4 options a/b/c/d) + 30% vrai/faux
- Les distracteurs (mauvaises réponses) doivent être plausibles
- L'explication justifie pourquoi la bonne réponse est correcte
- La difficulté 0.0 = trivial, 0.5 = intermédiaire, 1.0 = expert
- Les questions sont en français

Format JSON attendu :
{
  "questions": [
    {
      "type": "mcq",
      "text": "question ?",
      "options": [
        {"id": "a", "text": "..."},
        {"id": "b", "text": "..."},
        {"id": "c", "text": "..."},
        {"id": "d", "text": "..."}
      ],
      "correct_option_id": "b",
      "explanation": "...",
      "difficulty": 0.5
    },
    {
      "type": "true_false",
      "text": "affirmation à évaluer",
      "correct_answer": true,
      "explanation": "...",
      "difficulty": 0.3
    }
  ]
}"""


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


def _validate_questions(raw: list[dict]) -> list[GeneratedQuestion]:
    """Valide et normalise chaque question. Saute les malformées."""
    valid = []
    for q in raw:
        try:
            qtype = q.get("type", "mcq")
            if qtype == "mcq":
                # Vérifier que correct_option_id est dans les options
                opts = q.get("options", [])
                correct = q.get("correct_option_id")
                opt_ids = [o.get("id") for o in opts]
                if correct not in opt_ids and opt_ids:
                    q["correct_option_id"] = opt_ids[0]
            gq = GeneratedQuestion(**q)
            valid.append(gq)
        except Exception as exc:  # noqa: BLE001
            logger.warning("Skipping malformed question: %s", exc)
    return valid


async def generate_quiz(
    chunks_text: list[str],
    *,
    num_questions: int = 10,
    domaine: str | None = None,
    niveau: str | None = None,
    provider: Provider = Provider.OPENROUTER,
) -> list[dict[str, Any]]:
    """
    Génère des questions à partir de chunks de texte documentaire.

    Returns: liste de dicts prêts à l'insertion MongoDB (format Question).
    """
    context = "\n\n---\n\n".join(chunks_text[:10])  # max 10 chunks pour limiter les tokens
    if len(context) > 6000:
        context = context[:6000]

    level_hint = f" (niveau ciblé : {niveau})" if niveau else ""
    domain_hint = f" dans le domaine {domaine}" if domaine else ""

    user_prompt = (
        f"Génère exactement {num_questions} questions de quiz{domain_hint}{level_hint} "
        f"basées sur le contenu de formation suivant :\n\n"
        f"```\n{context}\n```\n\n"
        f"Rappel : réponse en JSON uniquement."
    )

    # Cascade providers : OpenRouter (free) en premier, Groq en fallback
    # automatique si rate-limit upstream. Les modèles free OpenRouter sont
    # routés via plusieurs providers (Venice, etc.) qui saturent vite.
    providers_to_try: list[Provider] = [provider]
    if provider == Provider.OPENROUTER and settings.groq_api_key:
        providers_to_try.append(Provider.GROQ)

    result = None
    last_error: Exception | None = None
    for attempt_provider in providers_to_try:
        try:
            result = await llm_client.chat_complete(
                prompt=user_prompt,
                system=_SYSTEM,
                provider=attempt_provider,
                temperature=0.4,
                max_tokens=4096,
                response_format={"type": "json_object"},
            )
            logger.info("Quiz gen via %s OK", attempt_provider.value)
            break
        except OpenAIError as exc:
            logger.warning(
                "Quiz gen via %s failed (%s) — trying next provider",
                attempt_provider.value,
                exc,
            )
            last_error = exc
            continue

    if result is None:
        raise RuntimeError(
            f"Tous les providers LLM ont échoué : {last_error}",
        )

    parsed = _extract_json(result["content"])
    if not parsed or "questions" not in parsed:
        logger.error("Quiz gen failed — no valid JSON: %s", result["content"][:200])
        raise RuntimeError("LLM n'a pas retourné un JSON de questions exploitable")

    questions = _validate_questions(parsed["questions"])
    logger.info("Generated %d/%d valid questions", len(questions), num_questions)

    # Convertir en format MongoDB-ready (snake_case → camelCase Mongoose)
    docs: list[dict[str, Any]] = []
    for q in questions:
        doc: dict[str, Any] = {
            "type": q.type,
            "text": q.text,
            "explanation": q.explanation,
            "difficulty": q.difficulty,
            "isGenerated": True,
            "domaine": domaine,
            "niveau": niveau,
        }
        if q.type == "mcq":
            doc["options"] = [{"id": o["id"], "text": o["text"]} for o in q.options]
            doc["correctOptionId"] = q.correct_option_id
        elif q.type == "true_false":
            doc["correctAnswer"] = q.correct_answer
        docs.append(doc)

    return docs
