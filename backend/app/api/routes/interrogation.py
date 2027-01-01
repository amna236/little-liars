from fastapi import APIRouter

from app.api.dependencies import Store
from app.api.presenter import Presenter
from app.api.schemas import public as view
from app.api.schemas.requests import InterrogateRequest
from app.reasoning.npc_minds.responder import Question
from app.services import interrogation_service
from app.services.evidence_service import get_discovered

router = APIRouter(prefix="/api/cases/{case_id}", tags=["Interrogation"])


@router.post("/interrogate", summary="Ask one structured question")
def interrogate(case_id: str, body: InterrogateRequest, store: Store) -> view.InterrogationResult:
    with store.edit(case_id) as state:
        if body.evidence_id:
            # Asking about evidence reveals that you have it, like presenting it.
            item, new = interrogation_service.present(
                state, body.suspect_id, get_discovered(state, body.evidence_id))
        else:
            item, new = interrogation_service.interrogate(state, body.suspect_id, Question(
                kind=body.question, time=body.time, room_id=body.room_id,
                weapon_id=body.weapon_id, about_id=body.about_id))
        show = Presenter(state)
        return view.InterrogationResult(interaction=show.interaction(item),
                                        new_contradictions=show.contradictions(new))


@router.get("/testimonies", summary="Every exchange so far")
def testimonies(case_id: str, store: Store, suspect_id: str | None = None) -> view.TestimonyLog:
    state = store.snapshot(case_id)
    show = Presenter(state)
    return view.TestimonyLog(interactions=[show.interaction(i) for i in state.interactions
                                           if suspect_id in (None, i.suspect_id)])
