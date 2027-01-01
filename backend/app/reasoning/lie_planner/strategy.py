"""Decide which story a suspect tells. Used by the killer and by innocents with a secret."""
import logging
from collections.abc import Iterable
from dataclasses import dataclass, field

from app.models.case import PublicWorld
from app.models.fact import Fact, fact, parse, time_of
from app.models.suspect import Mind, PlannedAction
from app.reasoning.contradiction_engine.engine import is_consistent, possible_locations
from app.reasoning.contradiction_engine.priorities import resolve
from app.reasoning.detective_assistant.theory import Clue, DetectiveTheory
from app.reasoning.lie_planner import domain
from app.reasoning.lie_planner.awareness import (expected_testimony, murder_time, murder_weapon,
                                                 weapon_disclosure, witnessed_times)
from app.reasoning.lie_planner.strips import Action, search

log = logging.getLogger("little_liars.planner")
MAX_CANDIDATES = 20                                   # stories checked per window
WINDOWS = [(0, 0), (-1, 0), (0, 1), (-1, 1), (-2, 1), (-1, 2), (-2, 2)]
NERVOUS, ACCUSED = 1, 2                               # pressure that unlocks more actions


@dataclass
class StoryPlan:
    actions: list[Action]
    story: dict[int, str]
    hidden_times: list[int]
    destroyed: list[str] = field(default_factory=list)

    def names(self) -> list[str]:
        return [a.name for a in self.actions]


def adopt_initial_story(public: PublicWorld, mind: Mind) -> None:
    """First plan, made before the detective asks anything."""
    if mind.secret and mind.secret.strategy == "evade":
        _refuse(mind)
        return
    plan = plan_story(public, mind, [])
    if plan:
        apply_plan(public, mind, plan)
    elif mind.secret:
        _refuse(mind)


def _refuse(mind: Mind) -> None:
    mind.secret.strategy = "evade"
    mind.hidden_times = [mind.secret.time]
    mind.story.pop(mind.secret.time, None)


def cover_time(mind: Mind) -> int | None:
    if mind.is_killer:
        return murder_time(mind)
    return mind.secret.time if mind.secret and not mind.secret.revealed else None


def plan_story(public: PublicWorld, mind: Mind, standing: Iterable[Fact],
               destructible: list[str] = ()) -> StoryPlan | None:
    """The cheapest story consistent with `standing` (own claims that must be
    kept) and with what this suspect thinks the detective knows or will hear."""
    centre = cover_time(mind)
    if centre is None:
        return None
    standing, route = set(standing), mind.route()
    known, _ = resolve(public, {**mind.detective_model,
                                **expected_testimony(mind, public.victim.id)})
    story, told = dict(route), {}
    for p in map(parse, standing):
        if p.pred == "at" and p.args[0] == mind.suspect_id:
            told[p.args[2]] = p.args[1]
    story.update(told)
    pinned = {time_of(f) for f in standing} | witnessed_times(mind, public.victim.id)

    for window in _windows(public, mind, centre, pinned, told, route):
        base = {t: r for t, r in story.items() if t not in window}
        fixed = known.keys() | standing | {fact("at", mind.suspect_id, r, t) for t, r in base.items()}
        if not is_consistent(public, fixed):
            return None     # no replacement for the open times can help
        claimable = possible_locations(public, mind.suspect_id, fixed) if window else set()
        plan = _plan_window(public, mind, window, base, claimable, fixed, centre, standing, destructible)
        if plan:
            log.info("plan suspect=%s actions=%d window=%s", mind.suspect_id, len(plan.actions), window)
            return plan
    return None


def _windows(public: PublicWorld, mind: Mind, centre: int, pinned: set, told: dict, route: dict) -> list[list[int]]:
    if told.get(centre, route[centre]) != route[centre]:
        return [[]]                                    # the lie has already been told
    if centre in told:
        return []                                      # the truth has already been told
    windows = []
    # House rule: an innocent lies about one time point only. Solvability relies on it.
    for low, high in WINDOWS if mind.is_killer else WINDOWS[:1]:
        window = list(range(centre + low, centre + high + 1))
        if all(1 <= t <= public.times and (t == centre or t not in pinned) for t in window):
            windows.append(window)
    return windows


def _plan_window(public, mind, window, base, claimable, fixed, centre, standing, destructible):
    state = {f"story({t},{r})" for t, r in base.items()} | {f"open({t})" for t in window}
    goals = {f"covered({t})" for t in window}
    actions = domain.location_actions(public, mind, window, base, claimable)
    optional: set[str] = set()
    if mind.is_killer:
        more_state, more_goals, optional, more_actions = _killer_problem(
            public, mind, centre, standing, destructible, fixed)
        state, goals, actions = state | more_state, goals | more_goals, actions + more_actions
    for target in ([goals | optional, goals] if optional else [goals]):
        for i, plan in enumerate(search(frozenset(state), frozenset(target), actions)):
            if i >= MAX_CANDIDATES:
                break
            story = base | _claimed(plan)
            claims = {fact("at", mind.suspect_id, r, t) for t, r in story.items()}
            if is_consistent(public, fixed | claims):
                route = mind.route()
                return StoryPlan(plan, story, sorted(t for t in story if story[t] != route[t]),
                                 [a.name[17:-1] for a in plan if a.name.startswith("destroy_evidence(")])
    return None


def _killer_problem(public, mind, centre, standing, destructible, fixed):
    me, weapon = mind.suspect_id, murder_weapon(mind)
    state, goals, optional = set(), {"weapon_answered", "motive_answered"}, set()
    actions = domain.denial_actions()
    # Denial must also survive what is known about where the weapon lay.
    if (not weapon_disclosure(mind, weapon, public.victim.id)
            and is_consistent(public, fixed | {fact("unseen", me, weapon)})):
        state.add("weapon_unwitnessed")
    if not any(f.startswith(f"motive({me},") for f in mind.detective_model):
        state.add("motive_unknown")
    under_suspicion = mind.pressure >= ACCUSED or len(state) < 2
    if under_suspicion and mind.blame not in standing and mind.alibi_witness not in standing:
        optional.add("suspicion_answered")
        targets = blame_targets(public, mind)
        state |= {f"plausible_culprit({t})" for t in targets}
        actions += domain.deflection_actions(public, mind, centre, targets)
    if mind.pressure >= NERVOUS:
        state |= {f"undiscovered({e})" for e in destructible}
        goals |= {f"threat_gone({e})" for e in destructible}
        actions += domain.destruction_actions(list(destructible))
    return state, goals, optional, actions


def blame_targets(public: PublicWorld, mind: Mind) -> set[str]:
    """Run the detective's own theory on what the killer thinks they know."""
    clues = [Clue(f, f) for f in mind.detective_model]
    suspects = set(DetectiveTheory(public, clues).culprits()) - {mind.suspect_id}
    return {s for s in suspects if fact("no_motive", s) not in mind.detective_model}


def _claimed(plan: list[Action]) -> dict[int, str]:
    parsed = (parse(a.name) for a in plan if a.name.startswith("claim_location("))
    return {p.args[0]: p.args[1] for p in parsed}


def apply_plan(public: PublicWorld, mind: Mind, plan: StoryPlan, standing: Iterable[Fact] = ()) -> None:
    standing = set(standing)
    # Deflections belong to the plan that made them, unless they were already said.
    mind.blame = mind.blame if mind.blame in standing else None
    mind.alibi_witness = mind.alibi_witness if mind.alibi_witness in standing else None
    mind.story, mind.hidden_times = plan.story, plan.hidden_times
    names = plan.names()
    if mind.is_killer:
        mind.weapon_story = "deny" if "deny_weapon" in names else "disclose"
        mind.motive_story = "deny" if "deny_motive" in names else "open"
    for a in plan.actions:
        if a.name.startswith("blame("):
            mind.blame = domain.blame_fact(public, mind, a.name[6:-1])
        elif a.name.startswith("claim_alibi_witness("):
            who = a.name[20:-1]
            when = cover_time(mind)
            mind.alibi_witness = fact("at", who, mind.story[when], when)
    mind.plan = [PlannedAction(name=a.name, cost=a.cost, preconditions=sorted(a.preconditions),
                               add=sorted(a.add), delete=sorted(a.delete)) for a in plan.actions]
