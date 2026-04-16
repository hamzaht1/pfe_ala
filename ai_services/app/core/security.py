"""Authentification inter-service Node <-> Python.

Le backend Node envoie un header X-Internal-Key sur chaque appel.
Python vérifie qu'il matche la variable d'env INTERNAL_API_KEY partagée.

Cela empêche qu'un attaquant qui découvrirait l'URL du service Python
(même exposée par erreur) puisse appeler les endpoints LLM coûteux.
"""
from __future__ import annotations

import hmac
import logging

from fastapi import Header, HTTPException, status

from app.config import settings

logger = logging.getLogger(__name__)


def verify_internal_key(x_internal_key: str | None = Header(default=None)) -> None:
    """Dependency FastAPI — bloque si la clé interne ne correspond pas."""
    expected = settings.internal_api_key
    if not expected:
        # En dev, si la clé n'est pas configurée, on laisse passer avec un warning.
        # En production on doit toujours la configurer (Railway env).
        logger.warning(
            "INTERNAL_API_KEY not set — skipping inter-service auth (dev only)",
        )
        return

    if not x_internal_key or not hmac.compare_digest(x_internal_key, expected):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal API key",
        )
