"""Router /transcription — déclenche Whisper Groq en BackgroundTask."""
from __future__ import annotations

import logging

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.security import verify_internal_key
from app.db import client as db_client
from app.transcription.worker import transcribe_video

logger = logging.getLogger(__name__)

router = APIRouter(dependencies=[Depends(verify_internal_key)])


class TranscribeRequest(BaseModel):
    content_item_id: str = Field(..., alias="contentItemId", min_length=24, max_length=24)
    model_config = {"populate_by_name": True}


class TranscribeResponse(BaseModel):
    queued: bool
    content_item_id: str


@router.post(
    "/start",
    response_model=TranscribeResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
async def start_transcription(
    body: TranscribeRequest,
    bg: BackgroundTasks,
) -> TranscribeResponse:
    if not db_client.is_connected():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="MongoDB non connecté côté Python",
        )

    logger.info("Queuing transcription for contentItem=%s", body.content_item_id)
    bg.add_task(transcribe_video, body.content_item_id)
    return TranscribeResponse(queued=True, content_item_id=body.content_item_id)
