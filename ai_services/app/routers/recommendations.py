"""Router /recommendations — recommandations IA pour les apprenants."""
from __future__ import annotations

import logging
from typing import Any

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core import cache
from app.core.security import verify_internal_key
from app.db import client as db_client
from app.llm.client import Provider
from app.recommender.recommender import recommend_courses

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])

_CACHE_TTL = 6 * 3600  # 6h


class RecommendCoursesRequest(BaseModel):
    user_id: str = Field(..., alias="userId", min_length=24, max_length=24)
    top_k: int = Field(3, alias="topK", ge=1, le=10)
    provider: Provider = Provider.OPENROUTER
    force_refresh: bool = Field(False, alias="forceRefresh")
    model_config = {"populate_by_name": True}


class RecommendationItem(BaseModel):
    course_id: str
    reason: str
    score: int


class RecommendCoursesResponse(BaseModel):
    user_id: str
    recommendations: list[RecommendationItem]
    cached: bool


async def _build_user_context(user_id: str) -> dict[str, Any]:
    """Charge profil + historique + cours candidats depuis MongoDB."""
    oid = ObjectId(user_id)

    users = db_client.db()["users"]
    user = await users.find_one({"_id": oid})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    profile = {
        "job_title": user.get("jobTitle"),
        "department": user.get("department"),
        "role": user.get("role"),
    }

    progresses = db_client.db()["progresses"]
    courses = db_client.db()["courses"]

    # Historique : cours sur lesquels l'apprenant a une progression
    progress_docs = []
    completed_course_ids: set[ObjectId] = set()
    async for p in progresses.find({"user": oid}):
        progress_docs.append(p)
        if p.get("status") == "completed":
            completed_course_ids.add(p["course"])

    history: list[dict[str, Any]] = []
    course_ids_seen = {p["course"] for p in progress_docs}
    if course_ids_seen:
        async for c in courses.find({"_id": {"$in": list(course_ids_seen)}}):
            related = [p for p in progress_docs if p["course"] == c["_id"]]
            best_score = None
            status_label = "available"
            for p in related:
                if p.get("bestScore") is not None and (
                    best_score is None or p["bestScore"] > best_score
                ):
                    best_score = p["bestScore"]
                # le plus avancé l'emporte
                order = ["locked", "available", "in_progress", "completed"]
                if order.index(p.get("status", "available")) > order.index(status_label):
                    status_label = p.get("status", "available")
            history.append(
                {
                    "course_title": c.get("title"),
                    "domaine": c.get("domaine"),
                    "niveau": c.get("niveau"),
                    "status": status_label,
                    "best_score": best_score,
                }
            )

    # Candidats : cours publiés non encore terminés
    candidates: list[dict[str, Any]] = []
    query = {"isPublished": True}
    if completed_course_ids:
        query["_id"] = {"$nin": list(completed_course_ids)}
    async for c in courses.find(query).limit(60):
        candidates.append(
            {
                "_id": str(c["_id"]),
                "title": c.get("title"),
                "domaine": c.get("domaine"),
                "niveau": c.get("niveau"),
                "equipement": c.get("equipement"),
                "description": (c.get("description") or "")[:200],
            }
        )

    return {"profile": profile, "history": history, "candidates": candidates}


@router.post("/courses", response_model=RecommendCoursesResponse)
async def recommend_courses_endpoint(
    body: RecommendCoursesRequest,
) -> RecommendCoursesResponse:
    """Top-K cours pour un apprenant. Cache Redis 6h par user_id+top_k."""
    if not db_client.is_connected():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB non connecté",
        )

    cache_key = cache.make_key("reco:courses", body.user_id, body.top_k)
    if not body.force_refresh:
        cached = await cache.get(cache_key)
        if cached:
            return RecommendCoursesResponse(
                user_id=body.user_id,
                recommendations=[RecommendationItem(**r) for r in cached],
                cached=True,
            )

    ctx = await _build_user_context(body.user_id)
    if not ctx["candidates"]:
        return RecommendCoursesResponse(
            user_id=body.user_id, recommendations=[], cached=False
        )

    recos = await recommend_courses(
        profile=ctx["profile"],
        history=ctx["history"],
        candidates=ctx["candidates"],
        top_k=body.top_k,
        provider=body.provider,
    )

    if recos:
        await cache.set(cache_key, recos, ttl_seconds=_CACHE_TTL)

    return RecommendCoursesResponse(
        user_id=body.user_id,
        recommendations=[RecommendationItem(**r) for r in recos],
        cached=False,
    )
