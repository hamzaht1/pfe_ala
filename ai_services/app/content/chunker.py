"""Découpage du texte en chunks pour le RAG.

Taille choisie :
  - chunk_size=1000 chars  → bon compromis pour embeddings multilingues 512-token
  - chunk_overlap=200      → assure la continuité sémantique (contexte partagé)
  - separators prioritaires ['\\n\\n', '\\n', '. ', ' ', '']
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app.content.extractor import PdfPage


@dataclass(frozen=True)
class Chunk:
    index: int
    text: str
    page_number: int | None


_splitter: RecursiveCharacterTextSplitter | None = None


def _get_splitter() -> RecursiveCharacterTextSplitter:
    global _splitter
    if _splitter is None:
        _splitter = RecursiveCharacterTextSplitter(
            chunk_size=1000,
            chunk_overlap=200,
            length_function=len,
            separators=["\n\n", "\n", ". ", " ", ""],
        )
    return _splitter


def chunk_pages(pages: Iterable[PdfPage]) -> list[Chunk]:
    """
    Chunke en préservant la page d'origine.

    Stratégie : on chunke page par page. Les chunks d'une même page gardent
    leur `page_number`. C'est suffisant pour nos PDF de formation (pas de
    longues narrations qui traversent plusieurs pages).
    """
    splitter = _get_splitter()
    chunks: list[Chunk] = []
    running_idx = 0
    for page in pages:
        if not page.text.strip():
            continue
        for text in splitter.split_text(page.text):
            chunks.append(
                Chunk(index=running_idx, text=text.strip(), page_number=page.page_number),
            )
            running_idx += 1
    return chunks


def chunk_text(text: str) -> list[Chunk]:
    """Variante sans pagination, pour les documents non paginés."""
    splitter = _get_splitter()
    return [
        Chunk(index=i, text=t.strip(), page_number=None)
        for i, t in enumerate(splitter.split_text(text))
    ]
