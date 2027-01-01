"""Answer structured questions from a mind's knowledge, beliefs and current story."""
from typing import Literal

from pydantic import BaseModel

from app.models.fact import Fact, fact, parse, time_of
from app.models.suspect import Mind
from app.reasoning.lie_planner.awareness import murder_weapon, weapon_disclosure

Tone = Literal["direct", "evasive", "uncertain", "defiant", "broken"]


class Question(BaseModel):
    kind: Literal["location", "observation", "object", "suspect", "motive", "evidence"]
    time: int | None = None
    room_id: str | None = None
    weapon_id: str | None = None
    about_id: str | None = None
    evidence_fact: Fact | None = None


class Answer(BaseModel):
    assertions: list[Fact] = []
    opinions: list[Fact] = []
    tone: Tone = "direct"


def answer(mind: Mind, question: Question, victim: str) -> Answer:
    return {"location": _location, "observation": _observation, "object": _object,
            "suspect": _suspect, "motive": _motive, "evidence": _evidence}[question.kind](
                mind, question, victim)


def _open(mind: Mind, f: Fact) -> bool:
    """May this observation be shared without breaking the current story?"""
    return time_of(f) not in mind.hidden_times


def _location(mind: Mind, q: Question, _: str) -> Answer:
    if q.time not in mind.story:
        return Answer(tone="evasive")
    return Answer(assertions=[fact("at", mind.suspect_id, mind.story[q.time], q.time)])


def _observation(mind: Mind, q: Question, _: str) -> Answer:
    said = []
    for t, room in sorted(mind.story.items()):
        if room != q.room_id:
            continue
        said.append(fact("at", mind.suspect_id, room, t))
        if t not in mind.hidden_times:
            said += [f for f in mind.knowledge if time_of(f) == t and f not in said
                     and parse(f).pred in {"at", "headcount"}]
        elif mind.alibi_witness and time_of(mind.alibi_witness) == t:
            said.append(mind.alibi_witness)
    return Answer(assertions=said)


def _object(mind: Mind, q: Question, victim: str) -> Answer:
    weapon, me = q.weapon_id, mind.suspect_id
    if weapon == murder_weapon(mind) and mind.weapon_story != "open":
        if mind.weapon_story == "deny":
            return Answer(assertions=[fact("unseen", me, weapon)])
        return Answer(assertions=weapon_disclosure(mind, weapon, victim), tone="evasive")
    about = [f for f in mind.knowledge if parse(f).pred == "weapon_at" and parse(f).args[0] == weapon
             or parse(f).pred in {"has", "handled"} and parse(f).args[1] == weapon]
    if not about:
        return Answer(assertions=[fact("unseen", me, weapon)])
    timed = [f for f in about if time_of(f) is not None and _open(mind, f)]
    # Only repeat "X handled it" when the sighting behind it can be shared too.
    backed = [f for f in about if time_of(f) is None and any(
        parse(s).pred == "has" and parse(s).args[0] == parse(f).args[0] for s in timed)]
    return Answer(assertions=timed + backed, tone="direct" if timed else "evasive")


def _suspect(mind: Mind, q: Question, _: str) -> Answer:
    other = q.about_id
    seen = [f for f in mind.knowledge if parse(f).pred in {"at", "has"}
            and parse(f).args[0] == other and _open(mind, f)]
    opinions = [f for f in mind.beliefs if f.startswith(f"motive({other},")]
    if mind.alibi_witness and parse(mind.alibi_witness).args[0] == other:
        seen.append(mind.alibi_witness)
    if mind.blame and parse(mind.blame).args[0] == other:
        seen.append(mind.blame)
        opinions = [o for o in opinions if o != mind.blame]
    return Answer(assertions=seen, opinions=opinions, tone="direct" if seen else "uncertain")


def _motive(mind: Mind, q: Question, _: str) -> Answer:
    if mind.motive_story == "deny":
        return Answer(assertions=[fact("no_motive", mind.suspect_id)])
    return Answer(assertions=[f for f in mind.knowledge if parse(f).pred in {"motive", "no_motive"}])


def _evidence(mind: Mind, q: Question, _: str) -> Answer:
    f = q.evidence_fact
    if f not in mind.knowledge:
        return Answer(tone="uncertain")
    pred, args = parse(f)
    if pred in {"murder_time", "murder_weapon"} and not mind.confessed:
        return Answer(tone="uncertain")         # an innocent could not know this
    denied = (pred == "handled" and args[0] == mind.suspect_id and mind.weapon_story == "deny"
              or pred == "motive" and args[0] == mind.suspect_id and mind.motive_story == "deny")
    if denied or not _open(mind, f):
        return Answer(tone="evasive")
    return Answer(assertions=[f])
