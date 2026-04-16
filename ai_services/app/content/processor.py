"""Orchestrateur : download PDF -> extract -> chunk -> tag -> embed -> save.

Tout se passe en BackgroundTask (non bloquant pour le client HTTP).
Le status est tracké dans ContentItem.processing pour que le frontend
puisse poll l'avancement.
"""
from __future__ import annotations

import asyncio
import logging
from bson import ObjectId

from app.content import chunker, embedder, extractor, tagger
from app.db import client as db_client

logger = logging.getLogger(__name__)


async def _set_status(
    content_id: ObjectId,
    status: str,
    *,
    error: str | None = None,
    extra: dict | None = None,
) -> None:
    """Met à jour ContentItem.processing.{status, error, timestamps, extra}"""
    update_set: dict = {
        "processing.status": status,
        "processing.error": error,
        "updatedAt": db_client.utc_now(),
    }
    if status == "extracting":
        update_set["processing.startedAt"] = db_client.utc_now()
    if status in ("done", "failed"):
        update_set["processing.completedAt"] = db_client.utc_now()
    if extra:
        update_set.update(extra)

    await db_client.content_items().update_one(
        {"_id": content_id},
        {"$set": update_set},
    )


async def process_pdf(content_item_id: str) -> None:
    """
    Lance le pipeline complet pour un ContentItem de type PDF.
    Ne throw jamais — toute erreur est capturée et écrite dans processing.error.
    """
    if not db_client.is_connected():
        logger.error("MongoDB not connected — cannot process PDF")
        return

    try:
        oid = ObjectId(content_item_id)
    except Exception:
        logger.error("Invalid contentItemId: %s", content_item_id)
        return

    items = db_client.content_items()
    doc = await items.find_one({"_id": oid})
    if not doc:
        logger.error("ContentItem %s not found", content_item_id)
        return

    if doc.get("type") != "pdf":
        logger.warning(
            "Skipping non-pdf contentItem %s (type=%s)", content_item_id, doc.get("type"),
        )
        return

    pdf_url = doc.get("cloudinary", {}).get("secureUrl") or doc.get("cloudinary", {}).get("url")
    if not pdf_url:
        await _set_status(oid, "failed", error="Missing cloudinary URL")
        return

    title = doc.get("title")
    logger.info("=== Processing PDF contentItem=%s title=%r ===", content_item_id, title)

    # --- 1. EXTRACT ---
    try:
        await _set_status(oid, "extracting")
        extracted = await extractor.extract_pdf(pdf_url)
    except Exception as exc:  # noqa: BLE001
        logger.exception("Extraction failed for %s", content_item_id)
        await _set_status(oid, "failed", error=f"extraction: {exc}")
        return

    if extracted.char_count < 50:
        await _set_status(
            oid,
            "failed",
            error="PDF vide ou non textuel (OCR nécessaire, non supporté)",
        )
        return

    # --- 2. CHUNK ---
    chunks = chunker.chunk_pages(extracted.pages)
    logger.info("Chunked into %d chunks", len(chunks))

    # --- 3. AUTO-TAG (en parallèle de l'embedding pour économiser du temps) ---
    await _set_status(oid, "tagging")
    tag_task = asyncio.create_task(
        tagger.auto_tag(extracted.full_text, title=title),
    )

    # --- 4. EMBED ---
    await _set_status(oid, "embedding")
    texts = [c.text for c in chunks]
    try:
        # sentence-transformers est sync/CPU-bound → on l'exécute dans un thread
        embeddings = await asyncio.to_thread(embedder.embed_texts, texts)
    except Exception as exc:  # noqa: BLE001
        logger.exception("Embedding failed for %s", content_item_id)
        tag_task.cancel()
        await _set_status(oid, "failed", error=f"embedding: {exc}")
        return

    # Attente de la tâche de tagging
    try:
        tags = await tag_task
    except Exception as exc:  # noqa: BLE001
        logger.exception("Tagging failed for %s", content_item_id)
        await _set_status(oid, "failed", error=f"tagging: {exc}")
        return

    # --- 5. PERSIST CHUNKS ---
    chunks_col = db_client.document_chunks()
    # On nettoie d'éventuels chunks existants (retraitement)
    await chunks_col.delete_many({"contentItem": oid})

    if chunks:
        now = db_client.utc_now()
        await chunks_col.insert_many(
            [
                {
                    "contentItem": oid,
                    "chunkIndex": c.index,
                    "text": c.text,
                    "embedding": emb,
                    "embeddingDim": embedder.EMBEDDING_DIM,
                    "embeddingModel": embedder.MODEL_NAME,
                    "metadata": {"pageNumber": c.page_number},
                    "createdAt": now,
                    "updatedAt": now,
                }
                for c, emb in zip(chunks, embeddings)
            ],
        )
    logger.info("Stored %d chunks with embeddings", len(chunks))

    # --- 6. UPDATE CONTENT_ITEM ---
    await _set_status(
        oid,
        "done",
        extra={
            "aiTags.domaine": tags.domaine,
            "aiTags.niveau": tags.niveau,
            "aiTags.equipement": tags.equipement,
            "aiTags.summary": tags.summary,
            "aiTags.confidence": tags.confidence,
            "aiTags.generatedAt": db_client.utc_now(),
            "processing.pageCount": extracted.page_count,
            "processing.charCount": extracted.char_count,
            "processing.chunksCount": len(chunks),
        },
    )

    logger.info(
        "=== Done contentItem=%s domaine=%s niveau=%s chunks=%d ===",
        content_item_id,
        tags.domaine,
        tags.niveau,
        len(chunks),
    )
