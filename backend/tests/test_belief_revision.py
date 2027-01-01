from app.models.suspect import EYEWITNESS, PHYSICAL, Mind, Secret
from app.reasoning.belief_revision.revision import confront, expand
from app.reasoning.lie_planner.strategy import adopt_initial_story
from tests.conftest import route_facts


def lying_killer(world, killer):
    adopt_initial_story(world, killer)
    return f"at(kim,{killer.story[4]},4)", f"headcount({killer.story[4]},4,0)"


def innocent(strategy="lie"):
    route = ["ra", "rb", "rb", "rb", "rb", "ra"]
    return Mind(suspect_id="ivy", is_killer=False, knowledge=route_facts("ivy", route) + ["no_motive(ivy)"],
                beliefs={"at(leo,ra,4)": 0}, story=dict(enumerate(route, 1)),
                secret=Secret(kind="theft", fact="at(ivy,rb,3)", time=3, strategy=strategy))


def test_expansion_replaces_a_weaker_belief(world, killer):
    added, removed = expand(world, killer, {"at(ivy,ra,4)": PHYSICAL})
    assert "at(ivy,ra,4)" in added and removed == ["at(ivy,rd,4)"]
    assert killer.beliefs["at(ivy,ra,4)"] == PHYSICAL
    assert "at(ivy,ra,4)" in killer.detective_model


def test_knowledge_survives_false_news(world, killer):
    expand(world, killer, {"at(kim,ra,1)": EYEWITNESS})
    assert "at(kim,ra,1)" not in killer.beliefs
    assert "at(kim,rd,1)" in killer.knowledge


def test_repair_contracts_the_lie_and_tells_a_new_consistent_one(world, killer):
    lie, proof = lying_killer(world, killer)
    out = confront(world, killer, [lie], [lie, proof], {lie: 2, proof: EYEWITNESS}, [])
    assert out.response == "repair" and out.withdrawn == [lie]
    replacement = f"at(kim,{killer.story[4]},4)"
    assert replacement in out.new_claims and replacement not in (lie, "at(kim,rf,4)")


def test_physical_evidence_adds_more_pressure_than_testimony(world, killer):
    other = killer.model_copy(deep=True)
    lie, proof = lying_killer(world, killer)
    lying_killer(world, other)
    confront(world, killer, [lie], [lie, proof], {lie: 2, proof: PHYSICAL}, [])
    confront(world, other, [lie], [lie, proof], {lie: 2, proof: EYEWITNESS}, [])
    assert (killer.pressure, other.pressure) == (2, 1)


def test_deflect_when_story_survives_but_motive_is_exposed(world, killer):
    adopt_initial_story(world, killer)
    out = confront(world, killer, [], [], {"motive(kim,greed)": PHYSICAL}, [])
    assert out.response == "deflect" and out.withdrawn == []
    assert out.new_claims == ["motive(leo,envy)"]


def test_deflect_when_unrepairable_but_another_suspect_is_plausible(world, killer):
    adopt_initial_story(world, killer)
    lie = f"at(kim,{killer.story[4]},4)"
    news = {f"headcount({r},4,0)": EYEWITNESS for r in ("rd", "re")}
    # Already told where they were just before and after, so no wider lie is open.
    told = ["at(kim,re,3)", "at(kim,re,5)"]
    out = confront(world, killer, [lie, *told], [lie, f"headcount({killer.story[4]},4,0)"], {lie: 2, **news}, [])
    assert out.response == "deflect" and "cannot be repaired" in out.reason
    assert out.new_claims == ["motive(leo,envy)"] and out.withdrawn == []


def test_admit_when_nothing_consistent_is_left(world, killer):
    lie, _ = lying_killer(world, killer)
    camera = "at(kim,rf,4)"
    out = confront(world, killer, [lie], [lie, camera], {lie: 2, camera: PHYSICAL}, [])
    assert out.response == "admit" and killer.confessed
    assert {"killer(kim)", camera} <= set(out.new_claims) and out.withdrawn == [lie]


def cornered(world, killer):
    """An alibi that cannot be repaired while another suspect can still be blamed."""
    lie, proof = lying_killer(world, killer)
    standing = [lie, "at(kim,re,3)", "at(kim,re,5)"]
    return standing, [lie, proof], {lie: 2, **{f"headcount({r},4,0)": EYEWITNESS for r in ("rd", "re")}}


def test_repeating_an_exposed_lie_raises_pressure_until_confession(world, killer):
    standing, conflict, shown = cornered(world, killer)
    responses, seen = [], []
    while not killer.confessed and len(seen) < 10:
        out = confront(world, killer, standing, conflict, shown, [])
        standing += out.new_claims
        responses.append(out.response)
        seen.append(killer.pressure)
    assert seen == [1, 2, 3, 4, 5] and responses == ["deflect"] * 4 + ["admit"]


def test_repeating_a_truthfully_answered_point_adds_no_pressure(world):
    ivy = innocent("evade")
    adopt_initial_story(world, ivy)
    args = (["at(ivy,rb,4)"], ["at(ivy,rb,4)", "at(ivy,rc,4)"], {"at(ivy,rc,4)": EYEWITNESS}, [])
    confront(world, ivy, *args)
    assert ivy.pressure == 1
    confront(world, ivy, *args)
    assert ivy.pressure == 1 and not ivy.secret.revealed


def test_own_lie_read_back_is_not_treated_as_knowledge(world, killer):
    lie, proof = lying_killer(world, killer)
    confront(world, killer, [lie], [], {lie: EYEWITNESS}, [])
    assert lie not in killer.detective_model
    out = confront(world, killer, [lie], [lie, proof], {proof: EYEWITNESS}, [])
    assert out.response == "repair" and lie not in out.new_claims


def test_a_disproved_denial_is_not_told_again(world, killer):
    """Nobody saw kim near the knife, but its position gives the denial away."""
    killer.knowledge.append("weapon_at(knife,rd,1)")
    adopt_initial_story(world, killer)
    assert killer.weapon_story == "deny"
    denial, conflict = "unseen(kim,knife)", ["at(kim,rd,1)", "unseen(kim,knife)", "weapon_at(knife,rd,1)"]
    out = confront(world, killer, [denial, "at(kim,rd,1)"], conflict, {"weapon_at(knife,rd,1)": EYEWITNESS}, [])
    assert out.response == "repair" and denial in out.withdrawn
    assert "weapon_at(knife,rd,1)" in out.new_claims and denial not in out.new_claims
    assert killer.weapon_story == "disclose"


def test_stale_alibi_witness_is_dropped_with_the_old_alibi(world, killer):
    lie, proof = lying_killer(world, killer)
    killer.alibi_witness = f"at(leo,{killer.story[4]},4)"
    out = confront(world, killer, [lie], [lie, proof], {proof: PHYSICAL}, [])
    assert out.response == "repair" and killer.alibi_witness is None


def test_same_situation_gives_same_response(world, killer):
    lie, proof = lying_killer(world, killer)
    twin = killer.model_copy(deep=True)
    args = ([lie], [lie, proof], {lie: 2, proof: PHYSICAL}, [])
    assert confront(world, killer, *args) == confront(world, twin, *args)


def test_innocent_admits_secret_to_physical_evidence_but_repairs_for_testimony(world):
    for priority, expected in ((PHYSICAL, "admit"), (EYEWITNESS, "repair")):
        ivy = innocent()
        adopt_initial_story(world, ivy)
        lie = f"at(ivy,{ivy.story[3]},3)"
        proof = f"headcount({ivy.story[3]},3,0)"
        assert ivy.hidden_times == [3]
        out = confront(world, ivy, [lie], [lie, proof], {lie: 2, proof: priority}, [])
        assert out.response == expected
        assert ivy.secret.revealed == (expected == "admit")
        assert "killer(ivy)" not in out.new_claims


def test_truthful_suspect_stands_by_a_true_statement(world):
    ivy = innocent("evade")
    adopt_initial_story(world, ivy)
    claim, false = "at(ivy,rb,4)", "at(ivy,rc,4)"
    out = confront(world, ivy, [claim], [claim, false], {claim: 2, false: EYEWITNESS}, [])
    assert out.response == "deflect" and out.withdrawn == [] and "at(ivy,rb,4)" in ivy.knowledge
