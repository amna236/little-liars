"""Ground the lie-planning domain into STRIPS actions."""
from app.models.case import PublicWorld
from app.models.fact import Fact, fact, parse
from app.models.suspect import Mind
from app.reasoning.lie_planner.strips import Action


def _action(name: str, cost: int, pre: set[str], add: set[str], delete: set[str] = frozenset()) -> Action:
    return Action(name, cost, frozenset(pre), frozenset(add), frozenset(delete))


def location_actions(public: PublicWorld, mind: Mind, window: list[int], story: dict[int, str],
                     claimable: set[tuple[int, str]]) -> list[Action]:
    """claim_location(T,R): place yourself in R at T, reachable from the step before."""
    route = mind.route()
    expected = {(p.args[2], p.args[1]) for p in map(parse, mind.beliefs) if p.pred == "at"}
    near_scene = public.neighbours(public.murder_room)
    actions = []
    for t in window:
        for room in sorted(r.id for r in public.rooms):
            if room in (public.murder_room, route[t]) or (t, room) not in claimable:
                continue
            nearby = public.neighbours(room)
            if t + 1 in story and t + 1 not in window and story[t + 1] not in nearby:
                continue
            # Someone believed to be there could deny it; near the scene looks bad.
            cost = 1 + 3 * ((t, room) in expected) + (room in near_scene)
            before = [None] if t == 1 else sorted(nearby)
            for previous in before:
                pre = {f"open({t})"} | ({f"story({t - 1},{previous})"} if previous else set())
                actions.append(_action(f"claim_location({t},{room})", cost, pre,
                                       {f"story({t},{room})", f"covered({t})"}, {f"open({t})"}))
    return actions


def denial_actions() -> list[Action]:
    """Deny while nothing contradicts it; otherwise admit the least possible."""
    return [
        _action("deny_weapon", 1, {"weapon_unwitnessed"}, {"weapon_answered"}),
        _action("disclose_weapon", 3, set(), {"weapon_answered"}),
        _action("deny_motive", 1, {"motive_unknown"}, {"motive_answered"}),
        _action("admit_motive", 3, set(), {"motive_answered"}),
    ]


def deflection_actions(public: PublicWorld, mind: Mind, cover_time: int, targets: set[str]) -> list[Action]:
    """blame(P) and claim_alibi_witness(P)."""
    actions = []
    for target in sorted(targets):
        rumour = believed_motive(mind, target)
        actions.append(_action(f"blame({target})", 3 if rumour else 5, {f"plausible_culprit({target})"},
                               {"suspicion_answered", f"blamed({target})"}))
    for f in sorted(mind.beliefs):
        pred, args = parse(f)
        if pred == "at" and args[2] == cover_time and args[0] in public.suspect_ids:
            actions.append(_action(f"claim_alibi_witness({args[0]})", 4,
                                   {f"story({cover_time},{args[1]})"},
                                   {"suspicion_answered", f"vouched({args[0]},{args[1]})"}))
    return actions


def destruction_actions(evidence_ids: list[str]) -> list[Action]:
    """destroy_evidence(E): only for evidence nobody has found yet."""
    return [_action(f"destroy_evidence({e})", 2, {f"undiscovered({e})"}, {f"threat_gone({e})"},
                    {f"undiscovered({e})"}) for e in evidence_ids]


def believed_motive(mind: Mind, target: str) -> Fact | None:
    return next((f for f in sorted(mind.beliefs) if f.startswith(f"motive({target},")), None)


def blame_fact(public: PublicWorld, mind: Mind, target: str) -> Fact:
    """The accusation made: a rumour if there is one, otherwise an invention."""
    return believed_motive(mind, target) or fact("motive", target, sorted(m.id for m in public.motives)[0])
