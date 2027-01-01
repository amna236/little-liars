"""Developer endpoints. Refused unless LITTLE_LIARS_DEBUG is on."""
from fastapi import APIRouter, Depends, Request

from app.api.dependencies import Store
from app.api.presenter import Presenter
from app.api.schemas.debug import NpcDebug, SolutionDebug, WeightedFact
from app.core.exceptions import LittleLiarsError
from app.services.board import mind_of


class DebugDisabled(LittleLiarsError):
    status_code = 403
    code = "debug_disabled"


def _enabled(request: Request) -> None:
    if not request.app.state.settings.debug:
        raise DebugDisabled("Debug endpoints are turned off.")


router = APIRouter(prefix="/api/cases/{case_id}/debug", tags=["Developer debug"],
                   dependencies=[Depends(_enabled)])


@router.get("/npcs/{suspect_id}", summary="One suspect's mind")
def npc(case_id: str, suspect_id: str, store: Store) -> NpcDebug:
    state = store.snapshot(case_id)
    mind, show = mind_of(state, suspect_id), Presenter(state)

    def weighted(facts: dict[str, int]) -> list[WeightedFact]:
        return [WeightedFact(fact=show.fact(f), entrenchment=p) for f, p in sorted(facts.items())]

    return NpcDebug(suspect_id=suspect_id, is_killer=mind.is_killer, pressure=mind.pressure,
                    threshold=mind.threshold, confessed=mind.confessed,
                    knowledge=[show.fact(f) for f in mind.knowledge], beliefs=weighted(mind.beliefs),
                    detective_model=weighted(mind.detective_model), secret=mind.secret,
                    true_route=mind.route(), story=mind.story, hidden_times=mind.hidden_times,
                    plan=mind.plan, revision_log=mind.log)


@router.get("/solution", summary="Ground truth and all evidence")
def solution(case_id: str, store: Store) -> SolutionDebug:
    case = store.snapshot(case_id).case
    return SolutionDebug(seed=case.seed, truth=case.truth, evidence=case.evidence)
