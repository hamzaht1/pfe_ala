"""Client MongoDB async (motor) partagé par le service Python.

On partage la base avec Node — mêmes collections, conventions Mongoose :
  - Collection `contentitems` : contenus uploadés (déjà créée par Node)
  - Collection `documentchunks` : chunks + embeddings (créée ici en M6)

Mongoose ajoute auto les champs `createdAt` / `updatedAt` + `__v`. Quand
on écrit depuis Python, on les gère manuellement pour rester cohérents.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Optional

from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

from app.config import settings

logger = logging.getLogger(__name__)

_client: Optional[AsyncIOMotorClient] = None
_db: Optional[AsyncIOMotorDatabase] = None


async def connect() -> None:
    """Ouvre la connexion motor. À appeler dans le lifespan FastAPI."""
    global _client, _db
    if not settings.mongodb_uri:
        logger.warning("MONGODB_URI not set — DB features disabled on Python side")
        return
    if _client is not None:
        return

    _client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=5000)
    _db = _client.get_default_database()
    # Ping pour valider
    try:
        await _client.admin.command("ping")
        logger.info("MongoDB (motor) connected (db=%s)", _db.name)
    except Exception as exc:  # noqa: BLE001
        logger.error("MongoDB connection failed: %s", exc)
        _client = None
        _db = None


async def disconnect() -> None:
    global _client, _db
    if _client is not None:
        _client.close()
        logger.info("MongoDB (motor) disconnected")
    _client = None
    _db = None


def is_connected() -> bool:
    return _db is not None


def db() -> AsyncIOMotorDatabase:
    if _db is None:
        raise RuntimeError("MongoDB not connected — check MONGODB_URI and restart service")
    return _db


def content_items():
    """Collection `contentitems` (gérée par Node via Mongoose)."""
    return db()["contentitems"]


def document_chunks():
    """Collection `documentchunks` — créée et écrite par Python (M6)."""
    return db()["documentchunks"]


def utc_now() -> datetime:
    """Helper unique pour les timestamps cohérents Mongo."""
    return datetime.now(timezone.utc)
