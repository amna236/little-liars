from app.reasoning.contradiction_engine.engine import find_conflicts, is_consistent
from app.reasoning.contradiction_engine.priorities import resolve

NOISE = ["at(leo,ra,1)", "at(leo,rb,2)", "at(ivy,rc,1)", "weapon_at(rope,rb,2)", "motive(leo,envy)"]


def only(world, *facts):
    """The injected conflict must be found exactly, with no bystanders."""
    assert find_conflicts(world, [*NOISE, *facts]) == [sorted(facts)]


def test_consistent_statements(world):
    assert is_consistent(world, NOISE) and find_conflicts(world, NOISE) == []


def test_two_rooms_at_once(world):
    only(world, "at(kim,ra,3)", "at(kim,rb,3)")


def test_impossible_movement(world):
    only(world, "at(kim,ra,3)", "at(kim,rd,5)")
    assert is_consistent(world, ["at(kim,ra,3)", "at(kim,rc,5)"])


def test_headcount_exposes_a_false_alibi(world):
    only(world, "at(kim,rc,4)", "headcount(rc,4,0)")
    only(world, "at(kim,rc,4)", "at(ivy,rc,4)", "headcount(rc,4,1)")


def test_weapon_conflicts(world):
    only(world, "has(kim,knife,3)", "has(ivy,knife,3)")
    only(world, "weapon_at(knife,ra,3)", "weapon_at(knife,rb,3)")
    only(world, "has(kim,knife,3)", "weapon_at(knife,rb,3)")
    only(world, "unseen(kim,knife)", "handled(kim,knife)")
    only(world, "unseen(kim,knife)", "at(kim,ra,2)", "weapon_at(knife,ra,2)")


def test_motive_conflict(world):
    only(world, "no_motive(kim)", "motive(kim,greed)")


def test_several_independent_conflicts_are_all_found(world):
    pairs = [["at(kim,ra,3)", "at(kim,rb,3)"], ["at(ivy,rc,4)", "at(ivy,rd,4)"],
             ["no_motive(kim)", "motive(kim,greed)"]]
    found = find_conflicts(world, [*NOISE, *(f for p in pairs for f in p)])
    assert sorted(found) == sorted(sorted(p) for p in pairs)


def test_every_reported_conflict_is_minimal(world):
    facts = ["at(kim,ra,3)", "at(kim,rb,3)", "at(kim,rd,5)", "headcount(ra,3,0)", "at(ivy,ra,3)"]
    for c in find_conflicts(world, facts):
        assert not is_consistent(world, c)
        assert all(is_consistent(world, set(c) - {f}) for f in c)


def test_priorities_decide_who_gives_way(world):
    kept, dropped = resolve(world, {"at(kim,ra,3)": 1, "at(kim,rb,3)": 2})
    assert dropped == ["at(kim,ra,3)"]
    kept, dropped = resolve(world, {"at(kim,ra,3)": 3, "at(kim,rb,3)": 2})
    assert dropped == ["at(kim,rb,3)"] and kept == {"at(kim,ra,3)": 3}


def test_direct_conflicts_are_not_buried_by_derived_ones(world):
    """One false alibi against a full, truthful evening: only plain clashes are listed."""
    evening = [f"at({p},ra,{t})" for p in ("ivy", "leo") for t in range(1, 7)]
    evening += [f"headcount(ra,{t},2)" for t in range(1, 7)] + ["at(kim,rd,3)", "at(kim,rd,5)"]
    found = find_conflicts(world, [*evening, "at(kim,ra,4)", "at(kim,rd,4)"])
    assert ["at(kim,ra,4)", "at(kim,rd,4)"] in found
    assert all("at(kim,ra,4)" in c for c in found) and len(found) <= 4
