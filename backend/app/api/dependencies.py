"""Objects shared by the routes. They live on the app, so each app is isolated."""
from typing import Annotated

from fastapi import Depends, Request

from app.services.deduction_service import DeductionService
from app.services.game_service import GameService
from app.storage.game_store import GameStore


def _games(request: Request) -> GameService:
    return request.app.state.games


def _deductions(request: Request) -> DeductionService:
    return request.app.state.deductions


def _store(request: Request) -> GameStore:
    return request.app.state.games.store


Games = Annotated[GameService, Depends(_games)]
Deduction = Annotated[DeductionService, Depends(_deductions)]
Store = Annotated[GameStore, Depends(_store)]
