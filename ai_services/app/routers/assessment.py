"""Router /assessment — génération de quiz, IRT, SM-2."""
from __future__ import annotations

import logging

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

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

    # 3. Générer via LLM
    questions_data = await generate_quiz(
        chunks,
        num_questions=body.num_questions,
        domaine=domaine,
        niveau=niveau,
        provider=body.provider,
    )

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
