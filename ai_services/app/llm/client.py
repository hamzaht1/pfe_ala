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
    cascade_to_groq: bool = True,
) -> dict[str, Any]:
    """
    Effectue un appel chat completion et retourne un dict sérialisable.

    Cascade automatique : si provider=OPENROUTER échoue (typiquement
    rate-limit upstream du free tier — Venice/etc), on retombe sur Groq
    si la clé est configurée. Mettre cascade_to_groq=False pour désactiver
    (utile pour la page de test admin qui veut forcer un provider).

    Returns:
        {
          "provider": "openrouter" | "groq",
          "model": "meta-llama/...",
          "content": "...",
          "usage": {"prompt_tokens": int, "completion_tokens": int, "total_tokens": int},
          "latency_ms": int,
          "fallback_used": bool  # true si on a basculé sur le fallback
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
        # Cascade : OpenRouter free tier souvent rate-limité upstream → Groq
        if (
            cascade_to_groq
            and provider == Provider.OPENROUTER
            and settings.groq_api_key
        ):
            logger.warning(
                "OpenRouter failed (%s) — cascading to Groq",
                str(exc)[:140],
            )
            fallback = await chat_complete(
                prompt=prompt,
                system=system,
                provider=Provider.GROQ,
                model=None,  # défaut Groq
                temperature=temperature,
                max_tokens=max_tokens,
                response_format=response_format,
                cascade_to_groq=False,  # éviter récursion infinie
            )
            fallback["fallback_used"] = True
            return fallback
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
        "fallback_used": False,
    }


async def chat_complete_multimodal(
    messages: list[dict[str, Any]],
    *,
    provider: Provider = Provider.OPENROUTER,
    model: Optional[str] = None,
    temperature: float = 0.7,
    max_tokens: int = 1024,
    cascade_to_groq: bool = True,
) -> dict[str, Any]:
    """
    Variant qui accepte des messages déjà formattés (OpenAI multimodal),
    pour le chat avec pièces jointes images.

    Format messages :
      [
        {"role": "system", "content": "..."},
        {"role": "user", "content": [
            {"type": "text", "text": "..."},
            {"type": "image_url", "image_url": {"url": "https://..."}}
        ]},
        {"role": "assistant", "content": "..."},
      ]
    """
    client = get_client(provider)
    resolved_model = model or default_model(provider)

    kwargs: dict[str, Any] = {
        "model": resolved_model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }

    started = time.time()
    try:
        resp = await client.chat.completions.create(**kwargs)
    except OpenAIError as exc:
        if (
            cascade_to_groq
            and provider == Provider.OPENROUTER
            and settings.groq_api_key
        ):
            logger.warning(
                "Multimodal OpenRouter failed (%s) — cascading to Groq",
                str(exc)[:140],
            )
            fallback = await chat_complete_multimodal(
                messages=messages,
                provider=Provider.GROQ,
                model=None,
                temperature=temperature,
                max_tokens=max_tokens,
                cascade_to_groq=False,
            )
            fallback["fallback_used"] = True
            return fallback
        logger.error(
            "Multimodal LLM failed (%s/%s): %s",
            provider.value,
            resolved_model,
            exc,
        )
        raise

    latency_ms = round((time.time() - started) * 1000)
    choice = resp.choices[0]
    usage = resp.usage

    return {
        "provider": provider.value,
        "model": resolved_model,
        "content": choice.message.content or "",
        "finish_reason": choice.finish_reason,
        "usage": {
            "prompt_tokens": getattr(usage, "prompt_tokens", None),
            "completion_tokens": getattr(usage, "completion_tokens", None),
            "total_tokens": getattr(usage, "total_tokens", None),
        },
        "latency_ms": latency_ms,
        "fallback_used": False,
    }
