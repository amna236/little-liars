"""Speech for the suspects' lines. It says only the text it is given, so it knows nothing about any case."""
from typing import Annotated

from fastapi import APIRouter, Query, Request, Response
from pydantic import BaseModel

from app.core.exceptions import InvalidActionError, VoiceUnavailable
from app.speech.actor import CAST

router = APIRouter(prefix="/api/voice", tags=["Voice"])


class VoiceStatus(BaseModel):
    status: str  # ready, loading or missing


@router.get("")
def status(request: Request) -> VoiceStatus:
    return VoiceStatus(status=request.app.state.studio.warm_up())


@router.get("/line", response_class=Response, responses={200: {"content": {"audio/wav": {}}}})
async def line(request: Request, who: str, text: Annotated[str, Query(min_length=1, max_length=300)]) -> Response:
    if who not in CAST:
        raise InvalidActionError("Nobody by that name has a voice.")
    sound = await request.app.state.studio.line(who, text, request.is_disconnected)
    if sound is None:
        raise VoiceUnavailable("The natural voices are not available.")
    return Response(sound, media_type="audio/wav", headers={"Cache-Control": "private, max-age=86400"})
