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
from app.recommender.gap_analysis import analyze_gaps
from app.recommender.readiness import compute_readiness_score, explain_readiness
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


# ============================================================
# Gap analysis — repère les topics faibles à partir des Answer
# ============================================================

_GAP_CACHE_TTL = 24 * 3600  # 24h (les stats bougent peu)
_GAP_MIN_ANSWERS = 5  # minimum de réponses pour analyser


class GapAnalysisRequest(BaseModel):
    user_id: str = Field(..., alias="userId", min_length=24, max_length=24)
    provider: Provider = Provider.OPENROUTER
    force_refresh: bool = Field(False, alias="forceRefresh")
    model_config = {"populate_by_name": True}


class WeakTopicItem(BaseModel):
    topic: str
    severity: str
    error_rate: int
    why: str
    recommended_module_ids: list[str]


class GapAnalysisResponse(BaseModel):
    user_id: str
    summary: str
    weak_topics: list[WeakTopicItem]
    answered_total: int
    cached: bool


async def _aggregate_user_answers(user_id: str) -> dict[str, Any]:
    """Calcule les stats par module + un échantillon de questions ratées."""
    oid = ObjectId(user_id)
    sessions_col = db_client.db()["quizsessions"]
    answers_col = db_client.db()["answers"]
    questions_col = db_client.db()["questions"]
    modules_col = db_client.db()["modules"]
    courses_col = db_client.db()["courses"]

    # Sessions de l'utilisateur
    session_ids: list[ObjectId] = []
    async for s in sessions_col.find({"user": oid}, {"_id": 1}):
        session_ids.append(s["_id"])

    if not session_ids:
        return {"module_stats": [], "wrong_samples": [], "answered_total": 0}

    # Toutes les réponses
    answers: list[dict[str, Any]] = []
    async for a in answers_col.find({"session": {"$in": session_ids}}):
        answers.append(a)

    if not answers:
        return {"module_stats": [], "wrong_samples": [], "answered_total": 0}

    question_ids = list({a["question"] for a in answers})
    questions: dict[ObjectId, dict[str, Any]] = {}
    async for q in questions_col.find({"_id": {"$in": question_ids}}):
        questions[q["_id"]] = q

    # Agrégation par module
    by_module: dict[ObjectId, dict[str, Any]] = {}
    wrong_samples: list[dict[str, Any]] = []
    for a in answers:
        q = questions.get(a["question"])
        if not q:
            continue
        mid = q.get("module")
        if mid is None:
            continue
        bucket = by_module.setdefault(
            mid,
            {"answered": 0, "wrong": 0, "domaine": q.get("domaine"), "niveau": q.get("niveau")},
        )
        bucket["answered"] += 1
        if not a.get("isCorrect"):
            bucket["wrong"] += 1
            if len(wrong_samples) < 20:
                wrong_samples.append(
                    {
                        "text": q.get("text", "")[:200],
                        "domaine": q.get("domaine"),
                        "niveau": q.get("niveau"),
                    }
                )

    if not by_module:
        return {"module_stats": [], "wrong_samples": [], "answered_total": len(answers)}

    # Enrichir avec titres modules
    module_titles: dict[ObjectId, str] = {}
    async for m in modules_col.find({"_id": {"$in": list(by_module.keys())}}):
        module_titles[m["_id"]] = m.get("title", "?")
        # Si domaine pas sur la question, prendre celui du course
        if not by_module[m["_id"]]["domaine"]:
            course = await courses_col.find_one({"_id": m.get("course")})
            if course:
                by_module[m["_id"]]["domaine"] = course.get("domaine")
                by_module[m["_id"]]["niveau"] = course.get("niveau")

    module_stats = []
    for mid, stats in by_module.items():
        if stats["answered"] == 0:
            continue
        error_rate = round(100 * stats["wrong"] / stats["answered"])
        module_stats.append(
            {
                "module_id": str(mid),
                "module_title": module_titles.get(mid, "?"),
                "domaine": stats["domaine"],
                "niveau": stats["niveau"],
                "answered": stats["answered"],
                "wrong": stats["wrong"],
                "error_rate": error_rate,
            }
        )

    module_stats.sort(key=lambda s: s["error_rate"], reverse=True)
    return {
        "module_stats": module_stats,
        "wrong_samples": wrong_samples,
        "answered_total": len(answers),
    }


@router.post("/gap-analysis", response_model=GapAnalysisResponse)
async def gap_analysis_endpoint(body: GapAnalysisRequest) -> GapAnalysisResponse:
    """Analyse des lacunes pour un apprenant. Cache 24h."""
    if not db_client.is_connected():
        raise HTTPException(503, "MongoDB non connecté")

    cache_key = cache.make_key("reco:gap", body.user_id)
    if not body.force_refresh:
        cached = await cache.get(cache_key)
        if cached:
            return GapAnalysisResponse(
                user_id=body.user_id,
                summary=cached["summary"],
                weak_topics=[WeakTopicItem(**t) for t in cached["weak_topics"]],
                answered_total=cached["answered_total"],
                cached=True,
            )

    agg = await _aggregate_user_answers(body.user_id)
    if agg["answered_total"] < _GAP_MIN_ANSWERS:
        return GapAnalysisResponse(
            user_id=body.user_id,
            summary=(
                f"Pas encore assez de réponses ({agg['answered_total']}/{_GAP_MIN_ANSWERS}) "
                f"pour analyser tes lacunes. Termine quelques quiz pour démarrer."
            ),
            weak_topics=[],
            answered_total=agg["answered_total"],
            cached=False,
        )

    result = await analyze_gaps(
        module_stats=agg["module_stats"],
        wrong_samples=agg["wrong_samples"],
        provider=body.provider,
    )

    payload = {
        "summary": result["summary"],
        "weak_topics": result["weak_topics"],
        "answered_total": agg["answered_total"],
    }
    await cache.set(cache_key, payload, ttl_seconds=_GAP_CACHE_TTL)

    return GapAnalysisResponse(
        user_id=body.user_id,
        summary=result["summary"],
        weak_topics=[WeakTopicItem(**t) for t in result["weak_topics"]],
        answered_total=agg["answered_total"],
        cached=False,
    )


# ============================================================
# Readiness — probabilité de valider un cours
# ============================================================

_READINESS_CACHE_TTL = 12 * 3600  # 12h


class ReadinessRequest(BaseModel):
    user_id: str = Field(..., alias="userId", min_length=24, max_length=24)
    course_id: str = Field(..., alias="courseId", min_length=24, max_length=24)
    provider: Provider = Provider.OPENROUTER
    force_refresh: bool = Field(False, alias="forceRefresh")
    model_config = {"populate_by_name": True}


class ReadinessModuleStat(BaseModel):
    module_id: str
    title: str
    status: str
    best_score: int | None
    attempts: int
    passing_score: int


class ReadinessResponse(BaseModel):
    user_id: str
    course_id: str
    course_title: str
    score: int
    status: str  # not_ready | almost_ready | ready | validated
    explanation: str
    next_actions: list[str]
    modules: list[ReadinessModuleStat]
    cached: bool


async def _build_readiness_context(
    user_id: str, course_id: str
) -> dict[str, Any]:
    """Charge le cours, ses modules, la progression de l'utilisateur, et theta moyen."""
    user_oid = ObjectId(user_id)
    course_oid = ObjectId(course_id)

    courses_col = db_client.db()["courses"]
    course = await courses_col.find_one({"_id": course_oid})
    if not course:
        raise HTTPException(status_code=404, detail="Cours introuvable")

    modules_col = db_client.db()["modules"]
    modules: list[dict[str, Any]] = []
    async for m in modules_col.find({"course": course_oid, "isPublished": True}).sort(
        "order", 1
    ):
        modules.append(m)

    progress_col = db_client.db()["progresses"]
    progress_by_module: dict[ObjectId, dict[str, Any]] = {}
    async for p in progress_col.find(
        {"user": user_oid, "course": course_oid},
    ):
        progress_by_module[p["module"]] = p

    module_stats = []
    for m in modules:
        p = progress_by_module.get(m["_id"])
        module_stats.append(
            {
                "module_id": str(m["_id"]),
                "title": m.get("title", "?"),
                "status": (p or {}).get("status", "available"),
                "best_score": (p or {}).get("bestScore"),
                "attempts": (p or {}).get("attempts", 0),
                "passing_score": m.get("passingScore", 70),
            }
        )

    # Theta global = moyenne des thetaEstimate des QuizSession completed
    sessions_col = db_client.db()["quizsessions"]
    thetas: list[float] = []
    async for s in sessions_col.find(
        {"user": user_oid, "status": "completed"},
        {"thetaEstimate": 1},
    ):
        if s.get("thetaEstimate") is not None:
            thetas.append(float(s["thetaEstimate"]))
    overall_theta = sum(thetas) / len(thetas) if thetas else 0.0

    return {
        "course_title": course.get("title", "?"),
        "module_stats": module_stats,
        "overall_theta": overall_theta,
    }


@router.post("/readiness", response_model=ReadinessResponse)
async def readiness_endpoint(body: ReadinessRequest) -> ReadinessResponse:
    """Score 0-100 + statut + explication LLM. Cache 12h."""
    if not db_client.is_connected():
        raise HTTPException(503, "MongoDB non connecté")

    cache_key = cache.make_key("reco:readiness", body.user_id, body.course_id)
    if not body.force_refresh:
        cached = await cache.get(cache_key)
        if cached:
            return ReadinessResponse(**cached, cached=True)

    ctx = await _build_readiness_context(body.user_id, body.course_id)
    score, status_label = compute_readiness_score(
        module_stats=ctx["module_stats"],
        overall_theta=ctx["overall_theta"],
    )
    narrative = await explain_readiness(
        course_title=ctx["course_title"],
        score=score,
        status=status_label,
        modules=ctx["module_stats"],
        overall_theta=ctx["overall_theta"],
        provider=body.provider,
    )

    payload = {
        "user_id": body.user_id,
        "course_id": body.course_id,
        "course_title": ctx["course_title"],
        "score": score,
        "status": status_label,
        "explanation": narrative["explanation"],
        "next_actions": narrative["next_actions"],
        "modules": ctx["module_stats"],
    }
    await cache.set(cache_key, payload, ttl_seconds=_READINESS_CACHE_TTL)
    return ReadinessResponse(**payload, cached=False)
