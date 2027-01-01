from app.reasoning.detective_assistant.assistant import deduce
from app.reasoning.detective_assistant.theory import Clue, DetectiveTheory


def test_nothing_known_means_everyone_is_possible(world):
    d = deduce(world, [])
    assert all(r.possible for r in d.ranking) and len(d.best) == 3
    assert not any(f.startswith("killer(") for f in d.proven)


def test_proven_versus_ambiguous(world):
    d = deduce(world, [Clue("E1", "murder_time(4)"), Clue("E2", "at(ivy,rd,3)")])
    assert "murder_time(4)" in d.proven and "at(ivy,rd,3)" in d.proven
    # From rd at 3, ivy cannot be in rf at 4, so she is excluded.
    ivy = next(r for r in d.ranking if r.suspect_id == "ivy")
    assert not ivy.possible and set(ivy.ruled_out_by) == {"E1", "E2"}
    options = next(u.options for u in d.ambiguous if u.question == "killer")
    assert options == ["killer(kim)", "killer(leo)"]


def test_best_explanation_needs_fewest_assumptions(world):
    d = deduce(world, [Clue("E1", "murder_weapon(knife)"), Clue("E2", "handled(kim,knife)"),
                       Clue("E3", "motive(kim,greed)")])
    assert d.best == ["kim"]
    best = d.ranking[0]
    assert {"E2", "E3"} <= set(best.explained) and best.assumptions == []


def test_testimony_is_trusted_only_once_the_speaker_is_cleared(world):
    claim = Clue("C1", "at(kim,ra,1)", "ivy")
    assert "at(kim,ra,1)" not in DetectiveTheory(world, [claim]).consequences()[0]
    cleared = [claim, Clue("E1", "murder_time(4)"), Clue("E2", "at(ivy,ra,4)")]
    assert "at(kim,ra,1)" in DetectiveTheory(world, cleared).consequences()[0]


def test_trust_is_retracted_when_evidence_arrives(world):
    """Non-monotonic: adding evidence removes the default trust in a claim."""
    cleared = [Clue("E1", "murder_time(4)"), Clue("E2", "at(ivy,ra,4)")]
    claim = Clue("C1", "at(ivy,rb,2)", "ivy")
    camera = Clue("E3", "at(ivy,ra,2)")
    assert DetectiveTheory(world, [*cleared, claim]).culprits() == ["kim", "leo"]
    proven, _ = DetectiveTheory(world, [*cleared, claim, camera]).consequences()
    assert "at(ivy,ra,2)" in proven and "at(ivy,rb,2)" not in proven


def test_assistant_only_accepts_public_input():
    import inspect
    assert list(inspect.signature(deduce).parameters) == ["public", "clues"]
