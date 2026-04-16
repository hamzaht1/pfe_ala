"""Router FastAPI pour les endpoints LLM.

Endpoints :
  - POST /llm/test     : version simplifiée pour la page admin (TTL fixe 6h)
  - POST /llm/complete : version complète avec tous les params (appel Node backend)

Tous les endpoints nécessitent le header X-Internal-Key (sauf config dev).
"""
from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, status
from openai import OpenAIError

from app.config import settings
from app.core import cache
from app.core.security import verify_internal_key
from app.llm import client as llm_client
from app.llm.client import Provider
from app.llm.schemas import (
    CompleteRequest,
    CompleteResponse,
    TestRequest,
    TestResponse,
    UsageInfo,
)

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])


def _is_provider_configured(provider: Provider) -> bool:
    if provider == Provider.OPENROUTER:
        return bool(settings.openrouter_api_key)
    if provider == Provider.GROQ:
        return bool(settings.groq_api_key)
    return False


@router.post("/complete", response_model=CompleteResponse)
async def complete(body: CompleteRequest) -> CompleteResponse:
    if not _is_provider_configured(body.provider):
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"{body.provider.value} API key not configured",
        )

    # Cache key : on prend tout ce qui affecte la sortie
    cache_key = cache.make_key(
        "llm",
        body.provider.value,
        body.model or llm_client.default_model(body.provider),
        body.prompt,
        body.system or "",
        body.temperature,
        body.max_tokens,
        int(body.json_mode),
    )

    cached = None
    if body.cache_ttl > 0:
        cached = await cache.get(cache_key)

    if cached is not None:
        logger.info("Cache HIT for %s", cache_key)
        return CompleteResponse(
            provider=cached["provider"],
            model=cached["model"],
            content=cached["content"],
            finish_reason=cached.get("finish_reason"),
            usage=UsageInfo(**cached.get("usage", {})),
            latency_ms=cached["latency_ms"],
            cached=True,
        )

    logger.info(
        "Cache MISS — calling %s/%s (prompt %d chars)",
        body.provider.value,
        body.model or llm_client.default_model(body.provider),
        len(body.prompt),
    )

    try:
        result = await llm_client.chat_complete(
            prompt=body.prompt,
            system=body.system,
            provider=body.provider,
            model=body.model,
            temperature=body.temperature,
            max_tokens=body.max_tokens,
            response_format={"type": "json_object"} if body.json_mode else None,
        )
    except OpenAIError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"LLM provider error: {exc}",
        ) from exc

    if body.cache_ttl > 0:
        await cache.set(cache_key, result, ttl_seconds=body.cache_ttl)

    return CompleteResponse(
        provider=result["provider"],
        model=result["model"],
        content=result["content"],
        finish_reason=result.get("finish_reason"),
        usage=UsageInfo(**result["usage"]),
        latency_ms=result["latency_ms"],
        cached=False,
    )


@router.post("/test", response_model=TestResponse)
async def test_endpoint(body: TestRequest) -> TestResponse:
    """
    Endpoint de test utilisé par la page admin pour vérifier la stack LLM.
    TTL cache = 6h fixe, params tous à leurs valeurs par défaut.
    """
    req = CompleteRequest(
        prompt=body.prompt,
        provider=body.provider,
        cache_ttl=6 * 3600 if body.use_cache else 0,
    )
    resp = await complete(req)
    return TestResponse(
        provider=resp.provider,
        model=resp.model,
        content=resp.content,
        latency_ms=resp.latency_ms,
        cached=resp.cached,
        usage=resp.usage,
    )
