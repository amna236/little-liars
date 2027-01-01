"""The detective's theory of the crime, built only from public facts and clues."""
from collections.abc import Iterable
from typing import NamedTuple

import clingo

from app.models.case import PublicWorld
from app.models.fact import Fact
from app.reasoning.solver import Program, switch

FILES = ("world_rules.lp", "murder_rules.lp", "fact_semantics.lp", "uniqueness_check.lp")


class Clue(NamedTuple):
    id: str
    fact: Fact
    speaker: str | None = None      # None for physical evidence


class Hypothesis(NamedTuple):
    explained: list[str]            # clue ids
    assumptions: list[str]


class DetectiveTheory:
    def __init__(self, public: PublicWorld, clues: Iterable[Clue], abductive: bool = False):
        self.public = public
        self.clues = list(clues)
        lines = [f"evidence({i},{c.fact})." if c.speaker is None
                 else f"claim({i},{c.speaker},{c.fact})." for i, c in enumerate(self.clues)]
        files = (*FILES, "abduction.lp") if abductive else FILES
        # Core-guided optimisation suits "explain nearly everything" problems.
        options = ("--opt-strategy=usc",) if abductive else ()
        self._program = Program(files, public.asp() + "\n" + "\n".join(lines), options)
        self._all = [switch(i) for i in range(len(self.clues))]

    @staticmethod
    def _guilty(suspect: str):
        return clingo.Function("killer", [clingo.Function(suspect)]), True

    def culprits(self) -> list[str]:
        """Every suspect who is the killer in at least one model of the clues."""
        return [s for s in self.public.suspect_ids
                if self._program.core([self._guilty(s), *self._all]) is None]

    def why_not(self, suspect: str) -> list[Clue] | None:
        """A minimal set of clues that rules `suspect` out, or None if possible."""
        core = self._program.minimal_core(self._all, [self._guilty(suspect)])
        return None if core is None else [self.clues[s.arguments[0].number] for s, _ in core]

    def consequences(self) -> tuple[set[Fact], set[Fact]]:
        """(true in every model, true in some but not all)."""
        proven = self._program.consequences("cautious", self._all) or set()
        possible = self._program.consequences("brave", self._all) or set()
        return proven, possible - proven

    def explain(self, suspect: str) -> Hypothesis | None:
        """Best explanation under the hypothesis that `suspect` did it."""
        model = self._program.first_model([self._guilty(suspect)], optimise=True)
        if model is None:
            return None
        explained = sorted(self.clues[int(a[10:-1])].id for a in model if a.startswith("explained("))
        return Hypothesis(explained, sorted(a[8:-1] for a in model if a.startswith("assumed(")))
