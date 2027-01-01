"""Proven facts, ambiguous facts and the best explanation (abduction)."""
from collections import defaultdict
from collections.abc import Iterable

from pydantic import BaseModel

from app.models.case import PublicWorld
from app.models.fact import Fact, parse
from app.reasoning.detective_assistant.theory import Clue, DetectiveTheory

MAX_OPTIONS = 3     # an unknown with more possibilities than this is not worth listing


class Ranking(BaseModel):
    suspect_id: str
    possible: bool
    explained: list[str] = []
    assumptions: list[str] = []
    ruled_out_by: list[str] = []


class Unknown(BaseModel):
    """One open question and the answers that are still possible."""
    question: str
    options: list[Fact]


class Deductions(BaseModel):
    proven: list[Fact]
    ambiguous: list[Unknown]
    ranking: list[Ranking]
    best: list[str]            # more than one when tied


def deduce(public: PublicWorld, clues: Iterable[Clue]) -> Deductions:
    clues = list(clues)
    theory = DetectiveTheory(public, clues)
    proven, open_facts = theory.consequences()
    abductive = DetectiveTheory(public, clues, abductive=True)
    ranking = []
    for suspect in public.suspect_ids:
        found = abductive.explain(suspect)
        if found:
            ranking.append(Ranking(suspect_id=suspect, possible=True, explained=found.explained,
                                   assumptions=found.assumptions))
        else:
            reasons = theory.why_not(suspect) or []
            ranking.append(Ranking(suspect_id=suspect, possible=False,
                                   ruled_out_by=[c.id for c in reasons]))
    ranking.sort(key=_score)
    best = [r.suspect_id for r in ranking if r.possible and _score(r) == _score(ranking[0])]
    return Deductions(proven=sorted(proven), ambiguous=_group(open_facts), ranking=ranking, best=best)


def _score(r: Ranking) -> tuple:
    return not r.possible, -len(r.explained), len(r.assumptions)


def _group(facts: Iterable[Fact]) -> list[Unknown]:
    groups: dict[str, list[Fact]] = defaultdict(list)
    for f in sorted(facts):
        pred, args = parse(f)
        groups[f"at:{args[0]}:{args[2]}" if pred == "at" else
               f"handled:{args[1]}" if pred == "handled" else pred].append(f)
    return [Unknown(question=q, options=o) for q, o in groups.items()
            if not q.startswith("at:") or len(o) <= MAX_OPTIONS]
