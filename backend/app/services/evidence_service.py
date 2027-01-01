"""Find evidence."""
from app.core.exceptions import InvalidActionError, NotFoundError
from app.models.evidence import Evidence
from app.models.fact import Fact
from app.models.game_state import GameState
from app.services import board


def search(state: GameState, room_id: str) -> tuple[list[Evidence], list[list[Fact]]]:
    """Search a room. Returns newly found evidence and new contradictions."""
    board.require_open(state)
    if room_id not in {r.id for r in state.case.public.rooms}:
        raise InvalidActionError(f"Unknown room '{room_id}'.")
    before = set(board.known_facts(state))
    found = [e for e in state.case.evidence
             if e.room == room_id and not e.discovered and not e.destroyed]
    for e in found:
        e.discovered = True
    if room_id not in state.searched_rooms:
        state.searched_rooms.append(room_id)
    return found, board.refresh_conflicts(state, before)


def get_discovered(state: GameState, evidence_id: str) -> Evidence:
    """Undiscovered evidence is reported exactly like evidence that does not exist."""
    for e in state.discovered():
        if e.id == evidence_id:
            return e
    raise NotFoundError("Evidence not found.")
