"""Router /content — déclenche le pipeline de traitement PDF (M6)."""
from __future__ import annotations

import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.content.processor import process_pdf
from app.core.security import verify_internal_key
from app.db import client as db_client

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])


class ProcessRequest(BaseModel):
    content_item_id: str = Field(..., alias="contentItemId", min_length=24, max_length=24)

    model_config = {"populate_by_name": True}


class ProcessResponse(BaseModel):
    queued: bool
    content_item_id: str


@router.post("/process", response_model=ProcessResponse, status_code=status.HTTP_202_ACCEPTED)
async def start_processing(
    body: ProcessRequest,
    bg: BackgroundTasks,
) -> ProcessResponse:
    """
    Enregistre le job de traitement en BackgroundTask et retourne 202
    immédiatement. Le frontend polle GET /api/content/:id pour suivre
    l'avancement via processing.status.
    """
    if not db_client.is_connected():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB non connecté côté Python",
        )

    logger.info("Queuing PDF processing for contentItem=%s", body.content_item_id)
    bg.add_task(process_pdf, body.content_item_id)
    return ProcessResponse(queued=True, content_item_id=body.content_item_id)
