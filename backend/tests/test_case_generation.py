import pytest

from app.models.fact import fact, parse
from app.reasoning.case_generator.clues import essential_clues
from app.utils.narration import clock
from app.reasoning.case_generator.generator import DIFFICULTY, generate_case
from app.reasoning.detective_assistant.theory import DetectiveTheory


def positions(case):
    return {(p.args[0], p.args[2]): p.args[1] for p in map(parse, case.truth.facts) if p.pred == "at"}


def test_shape(generated):
    case, minds = generated
    n, times, liars, _ = DIFFICULTY[case.difficulty]
    assert (len(case.public.suspects), case.public.times, len(case.public.rooms)) == (n, times, 6)
    assert sum(m.secret is not None and m.secret.strategy == "lie" for m in minds.values()) == liars
    assert all(m.secret for m in minds.values() if not m.is_killer)
    assert case.truth.murder_time in case.public.window


def test_exactly_one_actual_culprit_who_was_alone_with_the_victim(generated):
    case, _ = generated
    where, t = positions(case), case.truth.murder_time
    assert sum(f.startswith("killer(") for f in case.truth.facts) == 1
    present = {p for (p, when), r in where.items() if when == t and r == case.public.murder_room}
    assert present == {case.truth.killer, case.public.victim.id}
    assert fact("has", case.truth.killer, case.truth.murder_weapon, t) in case.truth.facts
    assert fact("motive", case.truth.killer, case.truth.killer_motive) in case.truth.facts


def test_exactly_one_discoverable_culprit(generated):
    case, minds = generated
    assert DetectiveTheory(case.public, essential_clues(case.evidence, minds)).culprits() == [case.truth.killer]


def test_rooms_and_movement_are_valid(generated):
    case, _ = generated
    where, world = positions(case), case.public
    people = [*world.suspect_ids, world.victim.id]
    assert sum(f.startswith("at(") for f in case.truth.facts) == len(people) * world.times
    for p in people:
        for t in range(1, world.times):
            assert where[p, t + 1] in world.neighbours(where[p, t])


def test_all_evidence_is_true(generated):
    case, _ = generated
    where = positions(case)
    for e in case.evidence:
        pred, a = parse(e.fact)
        if pred == "headcount":
            assert sum(r == a[0] and t == a[1] for (_, t), r in where.items()) == a[2]
        elif pred == "handled":
            assert any(f.startswith(f"has({a[0]},{a[1]},") for f in case.truth.facts)
        else:
            assert e.fact in case.truth.facts


def test_physical_evidence_alone_is_not_enough(generated):
    case, _ = generated
    from app.reasoning.detective_assistant.theory import Clue
    assert len(DetectiveTheory(case.public, [Clue(e.id, e.fact) for e in case.evidence]).culprits()) > 1


def test_same_seed_same_case_and_new_seed_new_case():
    a, b, c = (generate_case("easy", s)[0] for s in (11, 11, 12))
    assert a == b
    assert a.truth.facts != c.truth.facts


@pytest.mark.parametrize("difficulty", DIFFICULTY)
def test_public_world_holds_no_truth(difficulty):
    case, _ = generate_case(difficulty, 5)
    assert not {"killer", "murder_time", "murder_weapon", "facts", "evidence"} & set(case.public.model_dump())


def test_easy_cases_start_with_an_innocent_on_camera():
    for seed in range(5):
        case, _ = generate_case("easy", seed)
        shown = {parse(e.fact).args[0] for e in case.evidence
                 if e.kind == "cctv" and parse(e.fact).args[2] == case.truth.murder_time}
        assert shown and case.truth.killer not in shown


def test_times_are_told_on_a_twelve_hour_clock():
    assert [clock(t) for t in (1, 2, 10)] == ["6:00 PM", "6:30 PM", "10:30 PM"]


def test_everyone_comes_from_the_one_cast_and_the_victim_is_not_a_suspect():
    from app.reasoning.case_generator import content
    cast = {name for _, name, _ in content.PEOPLE}
    for seed in range(12):
        case, _ = generate_case("easy", seed)
        people = [case.public.victim, *case.public.suspects]
        assert {p.name for p in people} <= cast and len({p.id for p in people}) == len(people)
        assert case.public.victim.description in content.VICTIM_ROLES


def test_a_solver_stall_is_retried_and_a_lasting_one_is_reported(monkeypatch):
    from app.core.exceptions import ReasoningTimeout
    from app.reasoning.case_generator import generator
    real, calls = generator._attempt, []

    def stall(times):
        def attempt(*args):
            calls.append(1)
            if len(calls) <= times:
                raise ReasoningTimeout("busy")
            return real(*args)
        calls.clear()
        monkeypatch.setattr(generator, "_attempt", attempt)

    stall(1)
    assert generate_case("easy", 5)[0].public.suspects
    stall(99)
    with pytest.raises(ReasoningTimeout):
        generate_case("easy", 5)
