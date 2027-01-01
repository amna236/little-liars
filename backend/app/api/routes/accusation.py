from fastapi import APIRouter

from app.api.dependencies import Store
from app.api.presenter import Presenter
from app.api.schemas import public as view
from app.api.schemas.requests import AccuseRequest
from app.core.exceptions import NotFoundError
from app.services import accusation_service

router = APIRouter(prefix="/api/cases/{case_id}", tags=["Accusation"])


@router.post("/accuse", summary="Make the one final accusation. Reveals the solution.")
def accuse(case_id: str, body: AccuseRequest, store: Store) -> view.AccusationResult:
    with store.edit(case_id) as state:
        result = accusation_service.accuse(state, body.suspect_id, body.weapon_id, body.motive_id)
        return Presenter(state).accusation(result)


@router.get("/accusation", summary="The result, once an accusation has been made")
def result(case_id: str, store: Store) -> view.AccusationResult:
    state = store.snapshot(case_id)
    if state.accusation is None:
        raise NotFoundError("No accusation has been made yet.")
    return Presenter(state).accusation(state.accusation)
