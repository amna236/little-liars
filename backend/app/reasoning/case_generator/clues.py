"""Choose the evidence so that the clues, and only the clues, identify the killer."""
import random

from app.models.case import GroundTruth, PublicWorld
from app.models.evidence import Evidence
from app.models.fact import Fact, fact, parse, time_of
from app.models.suspect import Mind
from app.reasoning.detective_assistant.theory import Clue, DetectiveTheory

MAX_EXTRA_CLUES = 2


def guaranteed_testimony(minds: dict[str, Mind]) -> list[Clue]:
    """What innocents will truthfully say whenever asked.

    The killer's statements and everything about an innocent's secret moment are
    left out. Extra true-in-the-real-world clues can only remove suspects, so a
    case solvable from this set stays solvable whatever lies are told.
    """
    said = {"at", "headcount", "has", "weapon_at", "motive", "no_motive"}
    clues = []
    for mind in minds.values():
        if mind.is_killer:
            continue
        secret = mind.secret.time if mind.secret else None
        clues += [Clue(f"{mind.suspect_id}:{f}", f, mind.suspect_id) for f in mind.knowledge
                  if parse(f).pred in said and (secret is None or time_of(f) != secret)]
    return clues


def essential_clues(evidence: list[Evidence], minds: dict[str, Mind]) -> list[Clue]:
    return [Clue(e.id, e.fact) for e in evidence if e.essential] + guaranteed_testimony(minds)


def assemble_evidence(public: PublicWorld, truth: GroundTruth, minds: dict[str, Mind],
                      rng: random.Random, extra_cameras: int = 0) -> list[Evidence] | None:
    """Evidence for a uniquely solvable case, or None if this world will not do."""
    facts = set(truth.facts)
    killer, when, weapon = truth.killer, truth.murder_time, truth.murder_weapon
    items: list[Evidence] = []

    def add(kind: str, content: Fact, essential: bool = False, room: str | None = None) -> None:
        if all(e.fact != content for e in items):
            items.append(Evidence(id=f"tmp{len(items)}", kind=kind, fact=content, essential=essential,
                                  room=room or rng.choice(public.rooms).id))

    add("coroner", fact("murder_time", when), True, public.murder_room)
    add("forensics", fact("murder_weapon", weapon), True, public.murder_room)
    add("letter", fact("motive", killer, truth.killer_motive), True)
    # A sensor in the room the killer will claim: their first alibi is breakable.
    alibi_room = minds[killer].story.get(when)
    if alibi_room is None or alibi_room == public.murder_room:
        return None
    present = sum(f.startswith("at(") and parse(f).args[1:] == (alibi_room, when) for f in facts)
    add("sensor", fact("headcount", alibi_room, when, present), True)

    # Non-essential: true, but they point in several directions.
    add("fingerprint", fact("handled", killer, weapon))
    for f in sorted(facts):
        pred, args = parse(f)
        if pred == "has" and args[1] == weapon and args[0] != killer:
            add("fingerprint", fact("handled", args[0], weapon))
        elif pred == "motive" and args[0] != killer:
            add("letter", f)
    # One camera caught an innocent liar: a contradiction that is a false trail.
    liars = [m for m in minds.values() if m.secret and m.secret.strategy == "lie"]
    add("cctv", rng.choice(liars).secret.fact)

    innocents = [s for s in public.suspect_ids if s != killer]
    for person in rng.sample(innocents, extra_cameras):
        add("cctv", next(f for f in facts if f.startswith(f"at({person},") and time_of(f) == when))

    # Uniqueness: a second ASP problem that sees only the discoverable clues.
    testimony = guaranteed_testimony(minds)
    for _ in range(MAX_EXTRA_CLUES + 1):
        clues = [Clue(e.id, e.fact) for e in items if e.essential] + testimony
        culprits = DetectiveTheory(public, clues).culprits()
        if culprits == [killer]:
            break
        if killer not in culprits:
            raise AssertionError("the true killer must always be consistent with the clues")
        innocent = rng.choice([c for c in culprits if c != killer])
        proof = next(f for f in facts if f.startswith(f"at({innocent},") and time_of(f) == when)
        existing = next((e for e in items if e.fact == proof), None)
        if existing:
            existing.essential = True
        else:
            add("cctv", proof, True)
    else:
        return None
    # Physical evidence alone must not solve it: the suspects have to matter.
    if len(DetectiveTheory(public, [Clue(e.id, e.fact) for e in items]).culprits()) == 1:
        return None
    return items
