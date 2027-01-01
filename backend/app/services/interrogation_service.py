"""Ask questions and show evidence."""
from app.core.exceptions import InvalidActionError
from app.models.evidence import Evidence
from app.models.fact import Fact
from app.models.game_state import GameState
from app.models.suspect import PHYSICAL
from app.models.testimony import Interaction
from app.reasoning.belief_revision.revision import learn
from app.reasoning.npc_minds.responder import Question, answer
from app.services import board
from app.utils.narration import Narrator

Result = tuple[Interaction, list[list[Fact]]]


def _check(state: GameState, q: Question, suspect_id: str) -> None:
    world = state.case.public
    problems = {
        "location": q.time is None or not 1 <= q.time <= world.times,
        "observation": q.room_id not in {r.id for r in world.rooms},
        "object": q.weapon_id not in {w.id for w in world.weapons},
        "suspect": q.about_id not in {*world.suspect_ids, world.victim.id} - {suspect_id},
        "motive": False,
        "evidence": q.evidence_fact is None}
    if problems[q.kind]:
        raise InvalidActionError(f"The details of this '{q.kind}' question do not fit the case.")


def interrogate(state: GameState, suspect_id: str, question: Question) -> Result:
    """Returns the exchange and any contradictions it created."""
    board.require_open(state)
    mind = board.mind_of(state, suspect_id)
    _check(state, question, suspect_id)
    world, before = state.case.public, set(board.known_facts(state))
    reply = answer(mind, question, world.victim.id)
    tell = Narrator(world)
    item = board.record(state, "evidence" if question.kind == "evidence" else "question", suspect_id,
                        tell.question(question), tell.answer(reply, suspect_id), reply.tone,
                        reply.assertions, reply.opinions)
    return item, board.refresh_conflicts(state, before)


def present(state: GameState, suspect_id: str, evidence: Evidence) -> Result:
    """Show evidence. The suspect now knows the detective has it, may adjust
    whatever they have not said yet, and then responds to it."""
    board.require_open(state)
    mind = board.mind_of(state, suspect_id)
    standing = [c.fact for c in state.assertions(suspect_id)]
    destroyed = learn(state.case.public, mind, {evidence.fact: PHYSICAL}, standing,
                      board.destructible(state, mind))
    board.destroy(state, destroyed)
    return interrogate(state, suspect_id, Question(kind="evidence", evidence_fact=evidence.fact))
