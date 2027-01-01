from fastapi import APIRouter

from app.api.dependencies import Store
from app.api.presenter import Presenter
from app.api.schemas import public as view
from app.api.schemas.requests import PresentRequest, SearchRequest
from app.services import evidence_service, interrogation_service

router = APIRouter(prefix="/api/cases/{case_id}/evidence", tags=["Evidence"])


@router.get("", summary="Evidence found so far")
def list_evidence(case_id: str, store: Store) -> view.EvidenceList:
    state = store.snapshot(case_id)
    show = Presenter(state)
    return view.EvidenceList(evidence=[show.evidence(e) for e in state.discovered()])


@router.post("/search", summary="Search a room")
def search(case_id: str, body: SearchRequest, store: Store) -> view.SearchResult:
    with store.edit(case_id) as state:
        found, new = evidence_service.search(state, body.room_id)
        show = Presenter(state)
        return view.SearchResult(room_id=body.room_id, found=[show.evidence(e) for e in found],
                                 new_contradictions=show.contradictions(new))


@router.post("/{evidence_id}/present", summary="Show evidence to a suspect")
def present(case_id: str, evidence_id: str, body: PresentRequest, store: Store) -> view.PresentResult:
    with store.edit(case_id) as state:
        evidence = evidence_service.get_discovered(state, evidence_id)
        item, _ = interrogation_service.present(state, body.suspect_id, evidence)
        show = Presenter(state)
        return view.PresentResult(interaction=show.interaction(item),
                                  contradictions=show.contradictions_with(body.suspect_id))
