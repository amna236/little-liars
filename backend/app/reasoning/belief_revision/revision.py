"""AGM-inspired revision: contract, expand, re-evaluate, then admit, repair or deflect."""
import logging
from typing import Literal

from pydantic import BaseModel

from app.models.case import PublicWorld
from app.models.fact import Fact, fact, parse
from app.models.suspect import OWN, PHYSICAL, Mind
from app.reasoning.contradiction_engine.priorities import resolve
from app.reasoning.lie_planner.awareness import murder_weapon, weapon_disclosure
from app.reasoning.lie_planner.domain import blame_fact
from app.reasoning.lie_planner.strategy import apply_plan, blame_targets, plan_story

log = logging.getLogger("little_liars.revision")


class Revision(BaseModel):
    response: Literal["admit", "repair", "deflect"]
    reason: str
    withdrawn: list[Fact] = []
    new_claims: list[Fact] = []
    beliefs_added: list[Fact] = []
    beliefs_removed: list[Fact] = []
    pressure_before: int = 0
    pressure_after: int = 0
    destroyed: list[str] = []


def expand(public: PublicWorld, mind: Mind, news: dict[Fact, int]) -> tuple[list[Fact], list[Fact]]:
    """Take in new information, giving up less entrenched beliefs that clash.

    Direct knowledge is never given up: news that contradicts it is noted as
    something the detective has heard, but is not believed.
    """
    before = set(mind.beliefs)
    knowledge = {f: PHYSICAL + 1 for f in mind.knowledge}
    incoming = {f: max(p, mind.beliefs.get(f, 0)) for f, p in news.items() if f not in knowledge}
    kept, _ = resolve(public, {**mind.beliefs, **incoming, **knowledge})
    mind.beliefs = {f: p for f, p in kept.items() if f not in knowledge}
    mind.detective_model, _ = resolve(public, {**mind.detective_model, **news})
    after = set(mind.beliefs)
    return sorted(after - before), sorted(before - after)


def learn(public: PublicWorld, mind: Mind, news: dict[Fact, int], standing: list[Fact],
          destructible: list[str]) -> list[str]:
    """The suspect is shown something. They may quietly adjust what they have
    not said yet. Returns ids of evidence destroyed as part of the new plan."""
    expand(public, mind, news)
    if mind.confessed or mind.secret and (mind.secret.revealed or mind.secret.strategy == "evade"):
        return []
    plan = plan_story(public, mind, standing, destructible)
    if plan is None:
        return []
    apply_plan(public, mind, plan, standing)
    return plan.destroyed


def truthful(mind: Mind, f: Fact) -> bool:
    pred, args = parse(f)
    if pred == "unseen":
        return not any(args[1] in parse(k).args for k in mind.knowledge
                       if parse(k).pred in {"has", "weapon_at", "handled"})
    return f in mind.knowledge


def confront(public: PublicWorld, mind: Mind, standing: list[Fact], conflict: list[Fact],
             shown: dict[Fact, int], destructible: list[str]) -> Revision:
    """`conflict` is a minimal conflict (or empty) and `shown` everything the
    detective put on the table, with its entrenchment."""
    before = mind.pressure
    # 1. Contraction: own statements are least entrenched; fabricated ones go first.
    exposed = [f for f in conflict if f in standing and not truthful(mind, f)]
    guilty = _incriminating(mind, shown)
    # A suspect learns nothing from hearing their own lie repeated.
    news = {f: p for f, p in shown.items() if f not in standing or truthful(mind, f)}
    physical = any(news.get(f) == PHYSICAL for f in (conflict or guilty))
    fresh = [f for f in news if f not in mind.confronted]
    # New material, or a lie that is still standing, adds pressure. Repeating a
    # point that was answered truthfully does not.
    if exposed or (fresh and (conflict or guilty)):
        mind.pressure += 2 if physical and fresh else 1
    mind.confronted = sorted({*mind.confronted, *news})

    # 2. Expansion.
    added, removed = expand(public, mind, news)
    revision = Revision(response="deflect", reason="", beliefs_added=added, beliefs_removed=removed,
                        pressure_before=before, pressure_after=mind.pressure)

    # Contraction, completed: any other fabrication that can no longer stand
    # beside what the detective is known to have goes too.
    lies = {f: OWN for f in standing if f not in exposed and not truthful(mind, f)}
    if lies:
        _, lost = resolve(public, {**lies, **mind.detective_model})
        exposed += [f for f in lost if f in lies]

    # 3-4. Re-evaluation and decision.
    kept = [f for f in standing if f not in exposed]
    has_something_to_hide = mind.is_killer or bool(mind.secret and not mind.secret.revealed)
    if mind.confessed or not has_something_to_hide:
        revision.reason = "Nothing left to hide, so the statement stands."
    elif mind.pressure >= mind.threshold:
        _admit(mind, standing, revision, "The pressure reached this suspect's breaking point.")
    elif not exposed and not guilty:
        revision.reason = "Their own statements are true as far as they know, so they stand by them."
    elif not mind.is_killer and (physical or mind.secret.strategy == "evade"):
        _admit(mind, standing, revision, "The secret is exposed and is not worth a murder charge.")
    else:
        _replan(public, mind, standing, kept, exposed, physical, destructible, revision)
    revision.pressure_after = mind.pressure
    mind.log.append(f"{revision.response}: {revision.reason}")
    log.info("revision suspect=%s response=%s pressure=%d->%d withdrawn=%d", mind.suspect_id,
             revision.response, before, mind.pressure, len(revision.withdrawn))
    return revision


def _incriminating(mind: Mind, shown: dict[Fact, int]) -> list[Fact]:
    """Shown facts that touch what this suspect is hiding, even without a clash."""
    me = mind.suspect_id
    if mind.is_killer:
        sore = {fact("handled", me, murder_weapon(mind)), *(
            f for f in mind.knowledge if f.startswith(f"motive({me},"))}
        return [f for f in shown if f in sore]
    return [f for f in shown if mind.secret and not mind.secret.revealed and f == mind.secret.fact]


def _replan(public, mind, standing, kept, exposed, physical, destructible, revision) -> None:
    plan = plan_story(public, mind, kept, destructible)
    if plan:
        apply_plan(public, mind, plan, kept)
        revision.destroyed = plan.destroyed
        revision.withdrawn = exposed
        replacements = _replacement_claims(public, mind, exposed)
        revision.new_claims = replacements + [
            f for f in (mind.blame, mind.alibi_witness) if f and f not in standing]
        if exposed:
            revision.response = "repair"
            revision.reason = "A consistent replacement story exists, so the lie was repaired."
        else:
            revision.reason = "The story still holds, so they explain the point away."
        return
    targets = blame_targets(public, mind) if mind.is_killer and not physical else set()
    if targets:
        target = min(targets, key=lambda t: (not any(
            f.startswith(f"motive({t},") for f in mind.beliefs), t))
        mind.blame = blame_fact(public, mind, target)
        revision.new_claims = [mind.blame] if mind.blame not in standing else []
        revision.reason = "The story cannot be repaired, but another suspect is still a plausible culprit."
        return
    _admit(mind, standing, revision, "No consistent story is left.")


def _replacement_claims(public: PublicWorld, mind: Mind, exposed: list[Fact]) -> list[Fact]:
    me, claims = mind.suspect_id, []
    for pred, args in map(parse, exposed):
        if pred == "at" and args[0] == me:
            claims.append(fact("at", me, mind.story[args[2]], args[2]))
        elif pred == "unseen":
            claims += weapon_disclosure(mind, args[1], public.victim.id)
        elif pred == "no_motive":
            claims += [f for f in mind.knowledge if f.startswith(f"motive({me},")]
    return list(dict.fromkeys(claims))


def _admit(mind: Mind, standing: list[Fact], revision: Revision, reason: str) -> None:
    me, route = mind.suspect_id, mind.route()
    revision.response, revision.reason = "admit", reason
    revision.withdrawn = [f for f in standing if not truthful(mind, f)]
    if mind.is_killer:
        mind.confessed = True
        when = next(parse(f).args[0] for f in mind.knowledge if f.startswith("murder_time("))
        revision.new_claims = [fact("killer", me), fact("at", me, route[when], when),
                               fact("handled", me, murder_weapon(mind)),
                               *(f for f in mind.knowledge if f.startswith(f"motive({me},"))]
    else:
        mind.secret.revealed = True
        revision.new_claims = [mind.secret.fact]
    mind.story, mind.hidden_times = route, []
    mind.weapon_story = mind.motive_story = "open"
    mind.blame = mind.alibi_witness = None
    mind.plan = []
