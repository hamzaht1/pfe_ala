"""Router /assessment — génération de quiz, IRT, SM-2."""
from __future__ import annotations

import logging
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.assessment import irt_scorer, sm2
from app.assessment.quiz_gen import generate_quiz
from app.core.security import verify_internal_key
from app.db import client as db_client
from app.llm.client import Provider

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])


class GenerateQuizRequest(BaseModel):
    module_id: str = Field(..., alias="moduleId", min_length=24, max_length=24)
    num_questions: int = Field(10, alias="numQuestions", ge=3, le=30)
    provider: Provider = Provider.OPENROUTER
    model_config = {"populate_by_name": True}


class GenerateQuizResponse(BaseModel):
    generated: int
    module_id: str


@router.post("/generate-quiz", response_model=GenerateQuizResponse)
async def generate_quiz_endpoint(body: GenerateQuizRequest) -> GenerateQuizResponse:
    """
    Génère N questions pour un module en analysant les chunks des ContentItems liés.
    Node appelle cet endpoint depuis POST /api/modules/:id/generate-quiz.
    """
    if not db_client.is_connected():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB non connecté",
        )

    oid = ObjectId(body.module_id)

    # 1. Trouver le module et son course (pour domaine/niveau)
    modules_col = db_client.db()["modules"]
    mod = await modules_col.find_one({"_id": oid})
    if not mod:
        raise HTTPException(status_code=404, detail="Module introuvable")

    courses_col = db_client.db()["courses"]
    course = await courses_col.find_one({"_id": mod.get("course")})
    domaine = course.get("domaine") if course else None
    niveau = course.get("niveau") if course else None

    # 2. Récupérer les chunks des ContentItems du module
    item_ids = mod.get("items", [])
    chunks_col = db_client.document_chunks()
    chunks = []
    async for doc in chunks_col.find(
        {"contentItem": {"$in": item_ids}},
    ).sort("chunkIndex", 1).limit(15):
        chunks.append(doc["text"])

    if not chunks:
        # Pas de chunks = pas de contenu indexé, on utilise les titres/descriptions
        items_col = db_client.db()["contentitems"]
        async for item in items_col.find({"_id": {"$in": item_ids}}):
            text = f"{item.get('title', '')}. {item.get('description', '')}"
            if item.get("aiTags", {}).get("summary"):
                text += f" {item['aiTags']['summary']}"
            chunks.append(text)

    if not chunks:
        raise HTTPException(
            status_code=400,
            detail="Aucun contenu trouvé pour ce module — uploadez du contenu d'abord",
        )

    # 3. Générer via LLM (cascade providers OpenRouter → Groq)
    try:
        questions_data = await generate_quiz(
            chunks,
            num_questions=body.num_questions,
            domaine=domaine,
            niveau=niveau,
            provider=body.provider,
        )
    except RuntimeError as exc:
        # Tous les providers ont échoué (rate-limit upstream OpenRouter free
        # tier + pas de clé Groq, ou les deux saturés)
        logger.warning("Quiz gen failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Service IA temporairement saturé (free tier rate-limit). "
                "Réessaie dans quelques minutes."
            ),
        ) from exc

    # 4. Persister dans la collection questions
    questions_col = db_client.db()["questions"]
    now = db_client.utc_now()
    for q in questions_data:
        q["module"] = oid
        q["createdAt"] = now
        q["updatedAt"] = now
        q["isActive"] = True
        q["timesAnswered"] = 0
        q["timesCorrect"] = 0

    if questions_data:
        await questions_col.insert_many(questions_data)

    logger.info(
        "Generated %d questions for module=%s (%s/%s)",
        len(questions_data),
        body.module_id,
        domaine,
        niveau,
    )

    return GenerateQuizResponse(
        generated=len(questions_data),
        module_id=body.module_id,
    )


# ============================================================
# IRT — sélection adaptative de la prochaine question
# ============================================================

class IRTNextRequest(BaseModel):
    theta: float = Field(0.0, ge=-4.0, le=4.0)
    answered_ids: list[str] = Field(default_factory=list)
    module_id: str = Field(..., alias="moduleId", min_length=24, max_length=24)
    model_config = {"populate_by_name": True}


class IRTNextResponse(BaseModel):
    question_id: str | None
    theta: float


class IRTUpdateRequest(BaseModel):
    theta: float = Field(0.0, ge=-4.0, le=4.0)
    difficulty: float = Field(0.5, ge=0.0, le=1.0)
    is_correct: bool = Field(..., alias="isCorrect")
    model_config = {"populate_by_name": True}


class IRTUpdateResponse(BaseModel):
    new_theta: float
    probability_was: float


@router.post("/irt/next-question", response_model=IRTNextResponse)
async def irt_next_question(body: IRTNextRequest) -> IRTNextResponse:
    """Sélectionne la prochaine question optimale selon IRT-Rasch."""
    if not db_client.is_connected():
        raise HTTPException(503, "MongoDB non connecté")

    answered_oids = [ObjectId(aid) for aid in body.answered_ids if len(aid) == 24]
    questions_col = db_client.db()["questions"]

    cursor = questions_col.find({
        "module": ObjectId(body.module_id),
        "isActive": True,
        "_id": {"$nin": answered_oids},
    })
    candidates: list[dict[str, Any]] = []
    async for q in cursor:
        candidates.append({
            "_id": str(q["_id"]),
            "difficulty": q.get("difficulty", 0.5),
        })

    chosen = irt_scorer.select_next_question(body.theta, candidates)
    return IRTNextResponse(
        question_id=chosen["_id"] if chosen else None,
        theta=body.theta,
    )


@router.post("/irt/update-theta", response_model=IRTUpdateResponse)
async def irt_update_theta(body: IRTUpdateRequest) -> IRTUpdateResponse:
    """Met à jour theta après une réponse."""
    b = irt_scorer._b_from_difficulty(body.difficulty)
    prob = irt_scorer.probability_correct(body.theta, b)
    new_theta = irt_scorer.update_theta(body.theta, b, body.is_correct)
    return IRTUpdateResponse(
        new_theta=round(new_theta, 4),
        probability_was=round(prob, 4),
    )


# ============================================================
# SM-2 — révision espacée
# ============================================================

class SM2ComputeRequest(BaseModel):
    score: int = Field(..., ge=0, le=100, description="Score du quiz 0-100")
    ease_factor: float = Field(2.5, alias="easeFactor", ge=1.3)
    interval: int = Field(1, ge=1)
    repetitions: int = Field(0, ge=0)
    model_config = {"populate_by_name": True}


class SM2ComputeResponse(BaseModel):
    quality: int
    ease_factor: float
    interval: int
    repetitions: int
    next_review_date: str


@router.post("/sm2/compute", response_model=SM2ComputeResponse)
async def sm2_compute(body: SM2ComputeRequest) -> SM2ComputeResponse:
    """Calcule le prochain intervalle de révision SM-2 à partir d'un score quiz."""
    quality = sm2.score_to_quality(body.score)
    state = sm2.compute_sm2(
        quality=quality,
        ease_factor=body.ease_factor,
        interval=body.interval,
        repetitions=body.repetitions,
    )
    return SM2ComputeResponse(
        quality=quality,
        ease_factor=state.ease_factor,
        interval=state.interval,
        repetitions=state.repetitions,
        next_review_date=state.next_review_date,
    )
