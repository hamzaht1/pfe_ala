"""Schemas Pydantic pour l'API LLM — validation des inputs + shape des réponses."""
from __future__ import annotations

from typing import Any, Optional

from pydantic import BaseModel, Field

from app.llm.client import Provider


class CompleteRequest(BaseModel):
    """Corps d'un appel /llm/complete."""

    prompt: str = Field(..., min_length=1, max_length=16_000)
    system: Optional[str] = Field(None, max_length=8_000)
    provider: Provider = Provider.OPENROUTER
    model: Optional[str] = None
    temperature: float = Field(0.7, ge=0.0, le=2.0)
    max_tokens: int = Field(1024, ge=1, le=8192)
    # Cache TTL en secondes. 0 = pas de cache.
    cache_ttl: int = Field(0, ge=0, le=86_400 * 7)
    # Si true, demande du JSON structuré (Llama et Gemini free le supportent)
    json_mode: bool = False


class UsageInfo(BaseModel):
    prompt_tokens: Optional[int] = None
    completion_tokens: Optional[int] = None
    total_tokens: Optional[int] = None


class CompleteResponse(BaseModel):
    provider: str
    model: str
    content: str
    finish_reason: Optional[str] = None
    usage: UsageInfo
    latency_ms: int
    cached: bool = False


class TestRequest(BaseModel):
    """Requête minimale pour la page de test admin."""

    prompt: str = Field(..., min_length=1, max_length=2_000)
    provider: Provider = Provider.OPENROUTER
    use_cache: bool = True


class TestResponse(BaseModel):
    provider: str
    model: str
    content: str
    latency_ms: int
    cached: bool
    usage: UsageInfo | dict[str, Any] = {}
