"""What the detective has collected, and how it clashes. Shared by the services."""
import hashlib
from collections.abc import Iterable

from app.core.exceptions import ConflictError, InvalidActionError
from app.models.fact import Fact
from app.models.game_state import GameState
from app.models.suspect import EYEWITNESS, PHYSICAL, Mind
from app.models.testimony import Claim, Interaction
from app.reasoning.contradiction_engine.engine import find_conflicts
from app.reasoning.detective_assistant.theory import Clue


def require_open(state: GameState) -> None:
    if state.status != "open":
        raise ConflictError("This case is closed: an accusation has already been made.")


def mind_of(state: GameState, suspect_id: str) -> Mind:
    if suspect_id not in state.minds:
        raise InvalidActionError(f"Unknown suspect '{suspect_id}'.")
    return state.minds[suspect_id]


def clues(state: GameState) -> list[Clue]:
    return [Clue(e.id, e.fact) for e in state.discovered()] + [
        Clue(c.id, c.fact, c.speaker) for c in state.assertions()]


def known_facts(state: GameState) -> dict[Fact, int]:
    facts = {c.fact: EYEWITNESS for c in state.assertions()}
    return facts | {e.fact: PHYSICAL for e in state.discovered()}


def record(state: GameState, kind: str, speaker: str, prompt: str, answer: str, tone: str,
           assertions: Iterable[Fact], opinions: Iterable[Fact] = ()) -> Interaction:
    """Log an exchange. Repeating an active statement reuses its claim."""
    item = Interaction(id=f"I{len(state.interactions) + 1:03d}", kind=kind, suspect_id=speaker,
                       prompt=prompt, answer=answer, tone=tone)
    active = {(c.fact, c.modality): c for c in state.claims
              if c.speaker == speaker and c.status == "active"}
    for modality, facts in (("assertion", assertions), ("belief", opinions)):
        for f in facts:
            claim = active.get((f, modality))
            if claim is None:
                claim = Claim(id=f"C{len(state.claims) + 1:03d}", speaker=speaker, fact=f,
                              modality=modality, interaction_id=item.id)
                active[f, modality] = claim
                state.claims.append(claim)
            item.claim_ids.append(claim.id)
    state.interactions.append(item)
    return item


def withdraw(state: GameState, speaker: str, facts: Iterable[Fact]) -> list[str]:
    facts = set(facts)
    gone = [c for c in state.assertions(speaker) if c.fact in facts]
    for claim in gone:
        claim.status = "withdrawn"
    return [c.id for c in gone]


def conflict_id(conflict: Iterable[Fact]) -> str:
    return "X" + hashlib.sha1("|".join(sorted(conflict)).encode()).hexdigest()[:8]


def refresh_conflicts(state: GameState, before: set[Fact]) -> list[list[Fact]]:
    """Update the conflict list; solve only if the known facts changed. Returns new ones."""
    now = set(known_facts(state))
    old = {conflict_id(c) for c in state.conflicts}
    if now != before:
        state.conflicts = find_conflicts(state.case.public, now)
    return [c for c in state.conflicts if conflict_id(c) not in old]


def destructible(state: GameState, mind: Mind) -> list[str]:
    """Undiscovered traces of their own that this suspect knows they left behind.
    Evidence needed to keep the case solvable is out of reach."""
    return [e.id for e in state.case.evidence if mind.is_killer and e.kind == "fingerprint"
            and e.fact in mind.knowledge and e.fact.startswith(f"handled({mind.suspect_id},")
            and not (e.essential or e.discovered or e.destroyed)]


def destroy(state: GameState, evidence_ids: Iterable[str]) -> None:
    ids = set(evidence_ids)
    for e in state.case.evidence:
        if e.id in ids:
            e.destroyed = True
