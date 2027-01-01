"""Theory of mind: what a suspect expects others to know or be able to say."""
from app.models.fact import Fact, fact, parse, time_of
from app.models.suspect import PHYSICAL, Mind


def witnessed_times(mind: Mind, victim: str) -> set[int]:
    """Times at which another living person saw this suspect, as far as they know."""
    return {p.args[2] for p in map(parse, mind.knowledge)
            if p.pred == "at" and p.args[0] not in (mind.suspect_id, victim)}


def expected_testimony(mind: Mind, victim: str) -> dict[Fact, int]:
    """Shared observations that some witness is able to reveal."""
    shared = witnessed_times(mind, victim)
    return {f: PHYSICAL for f in mind.knowledge
            if parse(f).pred in {"at", "headcount", "has", "weapon_at"} and time_of(f) in shared}


def weapon_disclosure(mind: Mind, weapon: str, victim: str) -> list[Fact]:
    """What can no longer be denied about the weapon: seen by others, or proven."""
    shared = {**expected_testimony(mind, victim),
              **{f: p for f, p in mind.detective_model.items() if f in mind.knowledge}}
    seen = [f for f in shared if parse(f).pred == "weapon_at" and parse(f).args[0] == weapon
            or parse(f).pred == "has" and parse(f).args[1] == weapon]
    touched = fact("handled", mind.suspect_id, weapon)
    if touched in mind.detective_model or any(
            f.startswith(f"has({mind.suspect_id},") for f in seen):
        seen.append(touched)
    return sorted(seen)


def murder_weapon(mind: Mind) -> str | None:
    return next((parse(f).args[0] for f in mind.knowledge if f.startswith("murder_weapon(")), None)


def murder_time(mind: Mind) -> int | None:
    return next((parse(f).args[0] for f in mind.knowledge if f.startswith("murder_time(")), None)
