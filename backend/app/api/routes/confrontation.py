from fastapi import APIRouter

from app.api.dependencies import Store
from app.api.presenter import Presenter, composure
from app.api.schemas import public as view
from app.api.schemas.requests import ConfrontRequest
from app.services import confrontation_service

router = APIRouter(prefix="/api/cases/{case_id}", tags=["Confrontation"])


@router.post("/confront", summary="Confront a suspect with a contradiction, evidence or claims")
def confront(case_id: str, body: ConfrontRequest, store: Store) -> view.ConfrontResult:
    with store.edit(case_id) as state:
        item, outcome, withdrawn, new = confrontation_service.run(
            state, body.suspect_id, body.contradiction_id, body.evidence_ids, body.claim_ids)
        show, mind = Presenter(state), state.minds[body.suspect_id]
        return view.ConfrontResult(response=outcome.response, interaction=show.interaction(item),
                                   withdrawn_claim_ids=withdrawn, composure=composure(mind),
                                   confessed=mind.confessed, new_contradictions=show.contradictions(new))
