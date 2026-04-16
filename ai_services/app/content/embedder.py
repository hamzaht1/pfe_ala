"""Embeddings locaux via sentence-transformers.

Pourquoi local et pas OpenAI ?
  - Gratuit à vie (pas d'API key, pas de quota)
  - Latence < 100ms pour 20 chunks en batch
  - Suffisant pour un RAG francophone de formation
  - Le modèle pèse ~120 MB, téléchargé au premier run dans ~/.cache/torch

Modèle choisi :
  paraphrase-multilingual-MiniLM-L12-v2 (384 dim, multilingue incluant français)

Lazy-load : on ne charge pas le modèle au boot de FastAPI. Il se charge à
la première requête d'embedding, ce qui évite de ralentir le démarrage et
évite de charger 120 MB de mémoire tant qu'on ne fait pas d'import.
"""
from __future__ import annotations

import logging
from threading import Lock
from typing import Optional

from sentence_transformers import SentenceTransformer

logger = logging.getLogger(__name__)

MODEL_NAME = "paraphrase-multilingual-MiniLM-L12-v2"
EMBEDDING_DIM = 384

_model: Optional[SentenceTransformer] = None
_lock = Lock()


def _get_model() -> SentenceTransformer:
    global _model
    if _model is None:
        with _lock:
            if _model is None:
                logger.info("Loading sentence-transformers model: %s (~120 MB)", MODEL_NAME)
                _model = SentenceTransformer(MODEL_NAME)
                logger.info("Embedding model loaded (dim=%d)", EMBEDDING_DIM)
    return _model


def embed_texts(texts: list[str]) -> list[list[float]]:
    """Encode un batch de textes en vecteurs 384-d."""
    if not texts:
        return []
    model = _get_model()
    # normalize_embeddings=True → cosine similarity = dot product (plus rapide en retrieval)
    arr = model.encode(
        texts,
        batch_size=32,
        show_progress_bar=False,
        normalize_embeddings=True,
    )
    return arr.tolist()


def embed_text(text: str) -> list[float]:
    return embed_texts([text])[0]
