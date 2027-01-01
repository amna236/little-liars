from fastapi import APIRouter

from app.api.dependencies import Deduction, Games, Store
from app.api.presenter import Presenter
from app.api.schemas import public as view
from app.api.schemas.requests import GenerateRequest, ImportRequest

router = APIRouter(prefix="/api/cases", tags=["Cases"])


@router.post("/generate", status_code=201, summary="Start a new investigation")
def generate(body: GenerateRequest, games: Games) -> view.CaseView:
    return Presenter(games.create(body.difficulty, body.seed)).case()


@router.post("/import", status_code=201, summary="Restore a saved investigation")
def restore(body: ImportRequest, games: Games) -> view.CaseView:
    return Presenter(games.restore(body.payload, body.overwrite)).case()


@router.get("/{case_id}", summary="Suspects, status and progress")
def get_case(case_id: str, store: Store) -> view.CaseView:
    return Presenter(store.snapshot(case_id)).case()


@router.get("/{case_id}/briefing", summary="Everything known at the start")
def briefing(case_id: str, store: Store) -> view.Briefing:
    return Presenter(store.snapshot(case_id)).briefing()


@router.get("/{case_id}/export", summary="Save as sealed JSON")
def export(case_id: str, games: Games) -> view.SaveFile:
    return view.SaveFile(case_id=case_id, payload=games.export(case_id))


@router.get("/{case_id}/contradictions", tags=["Reasoning"], summary="Minimal conflicts on the board")
def contradictions(case_id: str, store: Store) -> view.ContradictionReport:
    found = Presenter(store.snapshot(case_id)).contradictions()
    return view.ContradictionReport(contradictory=bool(found), contradictions=found)


@router.get("/{case_id}/deductions", tags=["Reasoning"], summary="Proven, ambiguous, best explanation")
def deductions(case_id: str, store: Store, service: Deduction) -> view.DeductionView:
    state = store.snapshot(case_id)
    return Presenter(state).deductions(service.deductions(state))
