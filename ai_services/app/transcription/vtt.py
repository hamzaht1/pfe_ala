"""Conversion segments Whisper -> WebVTT (format standard HTML5 <track>)."""
from __future__ import annotations

from typing import Iterable


def _format_timestamp(seconds: float) -> str:
    """Convertit un temps en secondes vers le format WebVTT hh:mm:ss.mmm."""
    if seconds < 0:
        seconds = 0.0
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = seconds % 60
    millis = int(round((secs - int(secs)) * 1000))
    return f"{hours:02d}:{minutes:02d}:{int(secs):02d}.{millis:03d}"


def segments_to_vtt(segments: Iterable[dict]) -> str:
    """
    Prend une liste de segments (format Groq/Whisper verbose_json) :
      [{start: float, end: float, text: str}, ...]
    et retourne le contenu d'un fichier WebVTT complet.
    """
    lines: list[str] = ["WEBVTT", ""]
    for i, seg in enumerate(segments, start=1):
        start = float(seg.get("start", 0.0))
        end = float(seg.get("end", start + 1.0))
        text = str(seg.get("text", "")).strip().replace("\n", " ")
        if not text:
            continue
        lines.append(str(i))
        lines.append(f"{_format_timestamp(start)} --> {_format_timestamp(end)}")
        lines.append(text)
        lines.append("")
    return "\n".join(lines).strip() + "\n"
