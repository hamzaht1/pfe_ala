"""Health check pour FastAPI.

Indique quelles clés API sont configurées (sans jamais les révéler).
"""
from __future__ import annotations

import time

from fastapi import APIRouter

from app.config import settings
from app.db import client as db_client

router = APIRouter()

_STARTED_AT = time.time()


@router.get("")
async def health() -> dict:
    return {
        "service": "pfe-formation-ai-services",
        "status": "ok",
        "uptime_s": round(time.time() - _STARTED_AT),
        "node_env": settings.node_env,
        "providers_configured": {
            "openrouter": bool(settings.openrouter_api_key),
            "groq": bool(settings.groq_api_key),
            "upstash_redis": bool(settings.upstash_redis_rest_url),
            "mongodb": bool(settings.mongodb_uri),
        },
        "mongodb_connected": db_client.is_connected(),
    }
