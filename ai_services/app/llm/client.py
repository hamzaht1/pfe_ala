"""Client LLM unifié — OpenRouter primary + Groq fallback/fast path.

Les deux providers exposent une API compatible OpenAI (chat.completions), donc
on utilise le SDK `openai` avec un `base_url` différent selon le cas.

Stratégie :
  - OpenRouter : chemin par défaut. Accès à Llama/Gemini/DeepSeek en tier gratuit.
  - Groq      : à utiliser pour les endpoints temps-réel (quiz live, insights)
                car la latence est ~10x plus faible (200+ tok/s).

Les LLM sont instanciés paresseusement (pas au boot) pour que le service démarre
même si les clés ne sont pas encore configurées.
"""
from __future__ import annotations

import logging
import time
from enum import Enum
from typing import Any, Optional

from openai import AsyncOpenAI, OpenAIError

from app.config import settings

logger = logging.getLogger(__name__)


class Provider(str, Enum):
    OPENROUTER = "openrouter"
    GROQ = "groq"


_clients: dict[Provider, AsyncOpenAI] = {}


def _build_client(provider: Provider) -> AsyncOpenAI:
    if provider == Provider.OPENROUTER:
        if not settings.openrouter_api_key:
            raise RuntimeError("OPENROUTER_API_KEY not configured")
        return AsyncOpenAI(
            api_key=settings.openrouter_api_key,
            base_url=settings.openrouter_base_url,
            default_headers={
                # OpenRouter recommande ces headers pour identifier l'application
                "HTTP-Referer": "https://pfe-formation.local",
                "X-Title": "PFE Formation Maintenance",
            },
        )
    if provider == Provider.GROQ:
        if not settings.groq_api_key:
            raise RuntimeError("GROQ_API_KEY not configured")
        return AsyncOpenAI(
            api_key=settings.groq_api_key,
            base_url=settings.groq_base_url,
        )
    raise ValueError(f"Unknown provider: {provider}")


def get_client(provider: Provider = Provider.OPENROUTER) -> AsyncOpenAI:
    """Retourne un client SDK openai paresseusement mis en cache."""
    if provider not in _clients:
        _clients[provider] = _build_client(provider)
    return _clients[provider]


def default_model(provider: Provider) -> str:
    if provider == Provider.OPENROUTER:
        return settings.openrouter_model
    if provider == Provider.GROQ:
        return settings.groq_llm_model
    raise ValueError(provider)


async def chat_complete(
    prompt: str,
    *,
    system: Optional[str] = None,
    provider: Provider = Provider.OPENROUTER,
    model: Optional[str] = None,
    temperature: float = 0.7,
    max_tokens: int = 1024,
    response_format: Optional[dict[str, Any]] = None,
) -> dict[str, Any]:
    """
    Effectue un appel chat completion et retourne un dict sérialisable.

    Returns:
        {
          "provider": "openrouter",
          "model": "meta-llama/...",
          "content": "...",
          "usage": {"prompt_tokens": int, "completion_tokens": int, "total_tokens": int},
          "latency_ms": int
        }
    """
    client = get_client(provider)
    resolved_model = model or default_model(provider)

    messages: list[dict[str, str]] = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    kwargs: dict[str, Any] = {
        "model": resolved_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if response_format is not None:
        kwargs["response_format"] = response_format

    started = time.time()
    try:
        resp = await client.chat.completions.create(**kwargs)
    except OpenAIError as exc:
        logger.error("LLM call failed (%s/%s): %s", provider.value, resolved_model, exc)
        raise

    latency_ms = round((time.time() - started) * 1000)

    choice = resp.choices[0]
    content = choice.message.content or ""
    usage = resp.usage

    return {
        "provider": provider.value,
        "model": resolved_model,
        "content": content,
        "finish_reason": choice.finish_reason,
        "usage": {
            "prompt_tokens": getattr(usage, "prompt_tokens", None),
            "completion_tokens": getattr(usage, "completion_tokens", None),
            "total_tokens": getattr(usage, "total_tokens", None),
        },
        "latency_ms": latency_ms,
    }
