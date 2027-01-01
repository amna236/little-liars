"""Confront a suspect and apply the outcome of their belief revision."""
from app.core.exceptions import InvalidActionError, NotFoundError
from app.models.fact import Fact
from app.models.game_state import GameState
from app.models.suspect import EYEWITNESS, PHYSICAL
from app.models.testimony import Interaction
from app.reasoning.belief_revision.revision import Revision, confront
from app.reasoning.contradiction_engine.engine import StatementTheory
from app.services import board
from app.services.evidence_service import get_discovered
from app.utils.narration import Narrator

TONES = {"admit": "broken", "repair": "evasive", "deflect": "defiant"}


def run(state: GameState, suspect_id: str, contradiction_id: str | None, evidence_ids: list[str],
        claim_ids: list[str]) -> tuple[Interaction, Revision, list[str], list[list[Fact]]]:
    board.require_open(state)
    mind, world = board.mind_of(state, suspect_id), state.case.public
    standing = [c.fact for c in state.assertions(suspect_id)]
    shown = {get_discovered(state, e).fact: PHYSICAL for e in evidence_ids}
    active = {c.id: c for c in state.assertions()}
    for cid in claim_ids:
        if cid not in active:
            raise NotFoundError(f"There is no active claim '{cid}'.")
        shown.setdefault(active[cid].fact, EYEWITNESS)
    conflict = _find_conflict(state, contradiction_id, standing, shown)
    known = board.known_facts(state)
    shown = {**{f: known[f] for f in conflict}, **shown}
    if not shown:
        raise InvalidActionError("Give a contradiction, evidence or claims to confront them with.")

    before = set(known)
    outcome = confront(world, mind, standing, conflict, shown, board.destructible(state, mind))
    withdrawn = board.withdraw(state, suspect_id, outcome.withdrawn)
    board.destroy(state, outcome.destroyed)
    tell = Narrator(world)
    prompt = "How do you explain this? " + " ".join(tell.fact(f) for f in shown)
    item = board.record(state, "confrontation", suspect_id, prompt,
                        tell.reaction(outcome.response, outcome.new_claims, suspect_id),
                        TONES[outcome.response], outcome.new_claims)
    return item, outcome, withdrawn, board.refresh_conflicts(state, before)


def _find_conflict(state: GameState, contradiction_id: str | None, standing: list[Fact],
                   shown: dict[Fact, int]) -> list[Fact]:
    if contradiction_id:
        for c in state.conflicts:
            if board.conflict_id(c) == contradiction_id:
                if not set(c) & set(standing):
                    raise InvalidActionError("This suspect made none of the statements involved.")
                return c
        raise NotFoundError("Contradiction not found. It may already be resolved.")
    table = {*standing, *shown}
    for c in state.conflicts:
        if set(c) <= table and set(c) & set(standing) and set(c) & set(shown):
            return c
    found = StatementTheory(state.case.public, table).minimal_conflict(table)
    return found if found and set(found) & set(standing) else []
