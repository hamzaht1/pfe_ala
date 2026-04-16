"""Client Whisper via Groq (compatible API OpenAI).

Groq accepte des fichiers audio jusqu'à 25 MB. Les vidéos MP4 dépassent
souvent cette limite, mais Cloudinary peut extraire l'audio à la volée
avec la transformation `f_mp3`, ce qui nous donne un .mp3 de quelques
mégaoctets même pour une vidéo de 100 MB.

Flow :
  1. Construire l'URL audio-only Cloudinary à partir du publicId
  2. Télécharger le MP3 via httpx
  3. Envoyer à Groq Whisper avec response_format=verbose_json
  4. Retour : {text, language, segments}
"""
from __future__ import annotations

import io
import logging

import httpx
from openai import AsyncOpenAI

from app.config import settings

logger = logging.getLogger(__name__)

MAX_AUDIO_BYTES = 25 * 1024 * 1024  # limite Groq

_client: AsyncOpenAI | None = None


def _get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        if not settings.groq_api_key:
            raise RuntimeError("GROQ_API_KEY not configured")
        _client = AsyncOpenAI(
            api_key=settings.groq_api_key,
            base_url=settings.groq_base_url,
        )
    return _client


def build_cloudinary_audio_url(
    cloudinary_url: str | None,
    public_id: str | None,
) -> str | None:
    """
    Construit une URL Cloudinary d'audio-only à partir du publicId.
    Si on a cloud_name en settings, on peut bâtir depuis zéro. Sinon on
    tente de parser le cloud_name depuis l'URL existante.
    """
    cloud_name = settings.cloudinary_cloud_name
    if not cloud_name and cloudinary_url:
        # Format: https://res.cloudinary.com/{cloud}/video/upload/...
        import re

        m = re.match(r"https?://res\.cloudinary\.com/([^/]+)/", cloudinary_url)
        if m:
            cloud_name = m.group(1)

    if not cloud_name or not public_id:
        return None

    # f_mp3 = transforme en MP3. On préfixe `video/upload/` car c'est un asset video.
    return (
        f"https://res.cloudinary.com/{cloud_name}/video/upload/f_mp3/{public_id}.mp3"
    )


async def download_audio(audio_url: str) -> bytes:
    """Télécharge l'audio extrait. Lève si > 25 MB."""
    async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
        resp = await client.get(audio_url)
        resp.raise_for_status()
        data = resp.content

    if len(data) > MAX_AUDIO_BYTES:
        raise ValueError(
            f"Audio trop volumineux pour Groq : {len(data)} bytes (max {MAX_AUDIO_BYTES})",
        )
    return data


async def transcribe_audio_bytes(
    audio_bytes: bytes,
    *,
    filename: str = "audio.mp3",
    language: str | None = "fr",
) -> dict:
    """
    Appelle Groq Whisper avec un buffer audio en mémoire.

    Returns:
        {
          "text": "transcription complète",
          "language": "fr",
          "duration": float,
          "segments": [{id, start, end, text, ...}],
        }
    """
    client = _get_client()
    file_tuple = (filename, io.BytesIO(audio_bytes), "audio/mpeg")

    logger.info(
        "Sending %.1f KB to Groq Whisper (%s)",
        len(audio_bytes) / 1024,
        settings.groq_whisper_model,
    )

    resp = await client.audio.transcriptions.create(
        model=settings.groq_whisper_model,
        file=file_tuple,
        response_format="verbose_json",
        language=language,
        # Timestamps par segment (optionnel dans verbose_json mais on force pour clarté)
        timestamp_granularities=["segment"],
    )

    # Le SDK retourne un objet Pydantic — on sérialise
    data = resp.model_dump() if hasattr(resp, "model_dump") else dict(resp)

    return {
        "text": data.get("text", ""),
        "language": data.get("language", language or "fr"),
        "duration": data.get("duration"),
        "segments": [
            {
                "start": float(s.get("start", 0.0)),
                "end": float(s.get("end", 0.0)),
                "text": s.get("text", ""),
            }
            for s in data.get("segments", [])
        ],
    }
