from app.models.suspect import PHYSICAL
from app.reasoning.contradiction_engine.engine import is_consistent
from app.reasoning.lie_planner.strategy import adopt_initial_story, apply_plan, plan_story
from app.reasoning.lie_planner.strips import Action, search


def act(name, cost, pre, add, delete=()):
    return Action(name, cost, frozenset(pre), frozenset(add), frozenset(delete))


def test_search_returns_cheapest_plan_first_and_respects_effects():
    actions = [act("direct", 5, {"s"}, {"g"}), act("step", 1, {"s"}, {"m"}, {"s"}), act("finish", 1, {"m"}, {"g"})]
    plans = [[a.name for a in p] for p in search(frozenset({"s"}), frozenset({"g"}), actions)]
    assert plans[0] == ["step", "finish"]
    assert ["direct"] in plans


def test_search_always_terminates():
    loop = [act("on", 1, set(), {"x"}), act("off", 1, {"x"}, {"y"}, {"x"})]
    assert list(search(frozenset(), frozenset({"never"}), loop)) == []
    endless = [act(f"a{i}", 1, set(), {f"p{i}"}) for i in range(40)]
    assert list(search(frozenset(), frozenset({"never"}), endless, max_nodes=200)) == []


def test_initial_alibi_is_a_lie_that_is_consistent_and_avoids_expected_witnesses(world, killer):
    adopt_initial_story(world, killer)
    assert killer.hidden_times == [4]
    # From re and back to re: only rd or re are reachable. rd is believed occupied.
    assert killer.story[4] == "re"
    assert is_consistent(world, [f"at(kim,{r},{t})" for t, r in killer.story.items()])
    assert (killer.weapon_story, killer.motive_story) == ("deny", "deny")
    for a in killer.plan:
        assert a.cost > 0 and a.add


def test_alibi_incompatible_with_known_evidence_is_rejected(world, killer):
    killer.detective_model = {"headcount(re,4,0)": PHYSICAL}
    adopt_initial_story(world, killer)
    assert killer.story[4] == "rd"


def test_no_alibi_when_camera_already_proves_location(world, killer):
    killer.detective_model = {"at(kim,rf,4)": PHYSICAL}
    assert plan_story(world, killer, []) is None


def test_replanning_after_new_evidence_changes_the_story(world, killer):
    adopt_initial_story(world, killer)
    first = killer.story[4]
    killer.detective_model = {f"headcount({first},4,0)": PHYSICAL}
    plan = plan_story(world, killer, [])
    apply_plan(world, killer, plan)
    assert killer.story[4] not in (first, "rf")


def test_told_claims_bind_the_planner(world, killer):
    adopt_initial_story(world, killer)
    plan = plan_story(world, killer, ["at(kim,rd,4)"])
    assert plan.story[4] == "rd"
    killer.detective_model = {"headcount(rd,4,0)": PHYSICAL}
    assert plan_story(world, killer, ["at(kim,rd,4)"]) is None


def test_denials_stop_once_the_detective_has_proof(world, killer):
    killer.detective_model = {"handled(kim,knife)": PHYSICAL, "motive(kim,greed)": PHYSICAL}
    names = plan_story(world, killer, []).names()
    assert "disclose_weapon" in names and "admit_motive" in names


def test_blame_targets_the_believed_motive_and_evidence_is_destroyed_under_pressure(world, killer):
    assert not any(n.startswith(("blame", "destroy")) for n in plan_story(world, killer, [], ["E09"]).names())
    killer.pressure = 2
    plan = plan_story(world, killer, [], ["E09"])
    assert "blame(leo)" in plan.names()
    assert plan.destroyed == ["E09"]


def test_alibi_witness_is_used_when_nobody_can_be_blamed(world, killer):
    killer.pressure = 2
    # The killer thinks the detective has cleared ivy and leo, and that ivy was in re.
    killer.detective_model = {"murder_time(4)": 3, "at(ivy,re,4)": 3, "at(leo,ra,4)": 3}
    killer.beliefs = {"at(ivy,re,4)": 3}
    names = plan_story(world, killer, []).names()
    assert "claim_alibi_witness(ivy)" in names
    assert not any(n.startswith("blame(") for n in names)


def test_generated_killers_start_with_a_consistent_story(generated):
    case, minds = generated
    mind = minds[case.truth.killer]
    assert mind.story[case.truth.murder_time] != case.public.murder_room
    assert is_consistent(case.public, [f"at({mind.suspect_id},{r},{t})" for t, r in mind.story.items()])
