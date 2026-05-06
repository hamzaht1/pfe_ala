"""
Point d'entrée FastAPI — Services IA.

Lancement local :
    uvicorn main:app --reload --port 8000
"""
from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.db import client as db_client
from app.routers import assessment as assessment_router
from app.routers import chat as chat_router
from app.routers import content as content_router
from app.routers import health, llm
from app.routers import recommendations as recommendations_router
from app.routers import transcription as transcription_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("ai_services")


@asynccontextmanager
async def lifespan(_: FastAPI):
    logger.info("FastAPI starting up (env=%s)", settings.node_env)
    await db_client.connect()
    yield
    await db_client.disconnect()
    logger.info("FastAPI shutting down")


app = FastAPI(
    title="PFE Formation — AI Services",
    version="0.1.0",
    description="Services IA : LLM (OpenRouter), Whisper (Groq), embeddings, RAG, IRT, SM-2.",
    lifespan=lifespan,
)

# CORS — seul le backend Node doit appeler ce service en prod,
# mais en dev on autorise aussi localhost:5173 pour debug direct.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.server_url, settings.client_url],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request, call_next):
    start = time.time()
    response = await call_next(request)
    elapsed_ms = round((time.time() - start) * 1000)
    logger.info(
        "%s %s -> %d (%dms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


# Routers
app.include_router(health.router, prefix="/health", tags=["health"])
app.include_router(llm.router, prefix="/llm", tags=["llm"])
app.include_router(content_router.router, prefix="/content", tags=["content"])
app.include_router(
    transcription_router.router, prefix="/transcription", tags=["transcription"],
)
app.include_router(
    assessment_router.router, prefix="/assessment", tags=["assessment"],
)
app.include_router(
    recommendations_router.router, prefix="/recommendations", tags=["recommendations"],
)
app.include_router(chat_router.router, prefix="/chat", tags=["chat"])


@app.get("/", tags=["root"])
async def root() -> dict:
    return {
        "service": "pfe-formation-ai-services",
        "version": "0.1.0",
        "docs": "/docs",
    }
