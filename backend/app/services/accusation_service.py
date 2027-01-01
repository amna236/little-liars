"""Verify the final accusation and explain the solution."""
from app.core.exceptions import InvalidActionError
from app.models.fact import fact
from app.models.game_state import Accusation, GameState
from app.reasoning.detective_assistant.theory import DetectiveTheory
from app.services import board
from app.utils.narration import Narrator, clock


def accuse(state: GameState, suspect_id: str, weapon_id: str, motive_id: str) -> Accusation:
    board.require_open(state)
    board.mind_of(state, suspect_id)
    world, truth = state.case.public, state.case.truth
    if weapon_id not in {w.id for w in world.weapons} or motive_id not in {m.id for m in world.motives}:
        raise InvalidActionError("Unknown weapon or motive.")
    theory = DetectiveTheory(world, board.clues(state))
    culprits = theory.culprits()
    state.accusation = Accusation(
        suspect_id=suspect_id, weapon_id=weapon_id, motive_id=motive_id,
        culprit_correct=suspect_id == truth.killer, weapon_correct=weapon_id == truth.murder_weapon,
        motive_correct=motive_id == truth.killer_motive, proven=culprits == [suspect_id],
        explanation=_explain(state, theory, culprits))
    state.status = "solved" if state.accusation.culprit_correct else "failed"
    return state.accusation


def _explain(state: GameState, theory: DetectiveTheory, culprits: list[str]) -> list[str]:
    world, truth = state.case.public, state.case.truth
    tell = Narrator(world)
    name, killer = tell.names, truth.killer
    lines = [f"{name[killer]} killed {world.victim.name} in the {name[world.murder_room].lower()} at "
             f"{clock(truth.murder_time)} with the {name[truth.murder_weapon].lower()}.",
             tell.fact(fact("motive", killer, truth.killer_motive))]
    for suspect in world.suspect_ids:
        if suspect == killer:
            continue
        if suspect in culprits:
            lines.append(f"Your clues never ruled out {name[suspect]}.")
        else:
            why = theory.why_not(suspect) or []
            lines.append(f"{name[suspect]} was ruled out by: "
                         + " ".join(f"[{c.id}] {tell.fact(c.fact)}" for c in why))
    return lines
