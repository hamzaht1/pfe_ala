"""Extraction de texte depuis un PDF hébergé sur Cloudinary.

Flow :
  1. Téléchargement du PDF en mémoire via httpx (pas de fichier temp sur disque)
  2. Ouverture avec PyMuPDF depuis le buffer
  3. Extraction page par page (conserve la pagination pour l'UI future)
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Iterable

import fitz  # PyMuPDF
import httpx

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class PdfPage:
    page_number: int   # 1-indexed (ce que verra l'utilisateur)
    text: str


@dataclass(frozen=True)
class ExtractedPdf:
    pages: list[PdfPage]
    full_text: str
    page_count: int
    char_count: int


async def download_pdf(url: str) -> bytes:
    """Télécharge un PDF via HTTP. Taille limite souple pour protéger la mémoire."""
    async with httpx.AsyncClient(timeout=60.0, follow_redirects=True) as client:
        resp = await client.get(url)
        resp.raise_for_status()
        content_type = resp.headers.get("content-type", "").lower()
        if "pdf" not in content_type and not url.lower().endswith(".pdf"):
            logger.warning("Content-Type inattendu pour %s: %s", url, content_type)
        data = resp.content
        if len(data) > 150 * 1024 * 1024:  # 150 MB
            raise ValueError(f"PDF trop volumineux ({len(data)} bytes)")
        return data


def extract_from_bytes(pdf_bytes: bytes) -> ExtractedPdf:
    """Ouvre le PDF en mémoire et extrait le texte page par page."""
    pages: list[PdfPage] = []
    with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
        for i, page in enumerate(doc):
            # "text" mode = layout-preserving, bon pour maintenir les listes et titres
            text = page.get_text("text").strip()
            pages.append(PdfPage(page_number=i + 1, text=text))

    full_text = "\n\n".join(p.text for p in pages if p.text)
    return ExtractedPdf(
        pages=pages,
        full_text=full_text,
        page_count=len(pages),
        char_count=len(full_text),
    )


async def extract_pdf(url: str) -> ExtractedPdf:
    """Raccourci : download + extract."""
    logger.info("Downloading PDF from %s", url)
    pdf_bytes = await download_pdf(url)
    logger.info("Extracting text from PDF (%d bytes)", len(pdf_bytes))
    extracted = extract_from_bytes(pdf_bytes)
    logger.info(
        "Extracted %d pages / %d chars",
        extracted.page_count,
        extracted.char_count,
    )
    return extracted


def iter_page_texts(pages: Iterable[PdfPage]) -> Iterable[tuple[int, str]]:
    """Itérateur pratique (page_number, text) en sautant les pages vides."""
    for p in pages:
        if p.text.strip():
            yield p.page_number, p.text
