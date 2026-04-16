"""Orchestrateur : download audio Cloudinary -> Whisper Groq -> VTT -> MongoDB.

Tout se passe en BackgroundTask (non bloquant). Le statut évolue :
  pending -> processing -> done | failed
"""
from __future__ import annotations

import logging
from bson import ObjectId

from app.db import client as db_client
from app.transcription import vtt, whisper

logger = logging.getLogger(__name__)


async def _set_transcript(
    content_id: ObjectId,
    *,
    status: str,
    error: str | None = None,
    extra: dict | None = None,
) -> None:
    update_set = {
        "transcript.status": status,
        "transcript.error": error,
        "updatedAt": db_client.utc_now(),
    }
    if status == "done":
        update_set["transcript.processedAt"] = db_client.utc_now()
    if extra:
        update_set.update(extra)

    await db_client.content_items().update_one(
        {"_id": content_id},
        {"$set": update_set},
    )


async def transcribe_video(content_item_id: str) -> None:
    """Pipeline complet. Ne throw jamais — erreurs écrites dans transcript.error."""
    if not db_client.is_connected():
        logger.error("MongoDB not connected — cannot transcribe")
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
    if doc.get("type") != "video":
        logger.warning("Skipping non-video item %s", content_item_id)
        return

    cloud = doc.get("cloudinary") or {}
    public_id = cloud.get("publicId")
    video_url = cloud.get("secureUrl") or cloud.get("url")
    audio_url = whisper.build_cloudinary_audio_url(video_url, public_id)
    if not audio_url:
        await _set_transcript(
            oid,
            status="failed",
            error="Impossible de construire l'URL audio Cloudinary (cloud_name manquant ?)",
        )
        return

    logger.info("=== Transcribing video item=%s ===", content_item_id)
    logger.info("Audio URL : %s", audio_url)

    # Status : processing
    await _set_transcript(oid, status="processing")

    # 1. Download audio
    try:
        audio_bytes = await whisper.download_audio(audio_url)
    except Exception as exc:  # noqa: BLE001
        logger.exception("Audio download failed")
        await _set_transcript(oid, status="failed", error=f"download: {exc}")
        return

    # 2. Transcribe via Groq
    try:
        result = await whisper.transcribe_audio_bytes(
            audio_bytes,
            filename=f"{public_id}.mp3",
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Whisper transcription failed")
        await _set_transcript(oid, status="failed", error=f"whisper: {exc}")
        return

    # 3. Generate VTT
    try:
        vtt_text = vtt.segments_to_vtt(result["segments"])
    except Exception as exc:  # noqa: BLE001
        logger.exception("VTT generation failed")
        await _set_transcript(oid, status="failed", error=f"vtt: {exc}")
        return

    # 4. Persist
    await _set_transcript(
        oid,
        status="done",
        extra={
            "transcript.text": result["text"],
            "transcript.language": result["language"],
            "transcript.segments": result["segments"],
            "transcript.vttText": vtt_text,
            "transcript.duration": result.get("duration"),
        },
    )

    logger.info(
        "=== Done item=%s lang=%s segments=%d chars=%d ===",
        content_item_id,
        result["language"],
        len(result["segments"]),
        len(result["text"]),
    )
