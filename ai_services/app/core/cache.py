"""Cache Redis via Upstash REST API.

Pourquoi l'API REST plutôt qu'un client TCP ?
  - Upstash expose un endpoint HTTPS officiel avec Bearer auth
  - Pas besoin de gérer un pool de connexions TCP dans un worker async
  - Fonctionne à l'identique en local, en CI, et sur Railway

Dégradation gracieuse :
  - Si UPSTASH_REDIS_REST_URL ou TOKEN manquent, get()/set() deviennent
    des no-op et log un warning une seule fois.
"""
from __future__ import annotations

import hashlib
import json
import logging
from typing import Any, Optional

import httpx

from app.config import settings

logger = logging.getLogger(__name__)

_warned = False


def _check_configured() -> bool:
    global _warned
    ok = bool(settings.upstash_redis_rest_url and settings.upstash_redis_rest_token)
    if not ok and not _warned:
        logger.warning("Upstash Redis not configured — cache disabled")
        _warned = True
    return ok


def _headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {settings.upstash_redis_rest_token}"}


async def _request(commands: list[Any]) -> Any:
    """Envoie une commande Redis via le POST REST et renvoie result brut."""
    url = settings.upstash_redis_rest_url.rstrip("/")
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.post(url, json=commands, headers=_headers())
        resp.raise_for_status()
        data = resp.json()
        if "error" in data:
            raise RuntimeError(f"Upstash error: {data['error']}")
        return data.get("result")


async def get(key: str) -> Optional[Any]:
    """Renvoie la valeur JSON désérialisée, ou None si absente/cache off."""
    if not _check_configured():
        return None
    try:
        raw = await _request(["GET", key])
        if raw is None:
            return None
        return json.loads(raw)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Cache GET failed for %s: %s", key, exc)
        return None


async def set(key: str, value: Any, ttl_seconds: int = 3600) -> bool:
    """Sérialise en JSON et stocke avec TTL."""
    if not _check_configured():
        return False
    try:
        payload = json.dumps(value, ensure_ascii=False)
        # SET key value EX <ttl>
        await _request(["SET", key, payload, "EX", str(ttl_seconds)])
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("Cache SET failed for %s: %s", key, exc)
        return False


async def delete(key: str) -> bool:
    if not _check_configured():
        return False
    try:
        await _request(["DEL", key])
        return True
    except Exception as exc:  # noqa: BLE001
        logger.warning("Cache DEL failed for %s: %s", key, exc)
        return False


def make_key(namespace: str, *parts: Any) -> str:
    """
    Construit une clé cache stable.

    make_key("llm", model, prompt, temp) -> "llm:<sha256-truncé>"

    Hash pour éviter de stocker des prompts longs comme clés Redis.
    """
    joined = "|".join(str(p) for p in parts)
    digest = hashlib.sha256(joined.encode("utf-8")).hexdigest()[:32]
    return f"{namespace}:{digest}"
