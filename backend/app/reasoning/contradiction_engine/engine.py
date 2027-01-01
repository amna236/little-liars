"""Consistency of plain statements: who said it does not matter here."""
import logging
import time
from collections.abc import Iterable

from app.models.case import PublicWorld
from app.models.fact import Fact, parse, time_of
from app.reasoning.solver import Program, switch

log = logging.getLogger("little_liars.contradictions")
FILES = ("world_rules.lp", "fact_semantics.lp", "consistency_rules.lp")
MAX_CONFLICTS = 40          # per neighbourhood
DIRECT = 3                  # conflicts this small are always listed
MAX_FRUITLESS_SEEDS = 12


class StatementTheory:
    """A set of facts that can be switched on and off by assumption."""

    def __init__(self, public: PublicWorld, facts: Iterable[Fact]):
        self.facts = sorted(set(facts))
        self._index = {f: i for i, f in enumerate(self.facts)}
        text = " ".join(f"statement({i},{f})." for f, i in self._index.items())
        self._program = Program(FILES, public.asp() + "\n" + text)

    def _on(self, facts: Iterable[Fact]):
        return [switch(self._index[f]) for f in facts]

    def consistent(self, facts: Iterable[Fact]) -> bool:
        return self._program.core(self._on(facts)) is None

    def minimal_conflict(self, facts: Iterable[Fact]) -> list[Fact] | None:
        core = self._program.minimal_core(self._on(facts))
        return None if core is None else sorted(self.facts[s.arguments[0].number] for s, _ in core)

    def possible(self, facts: Iterable[Fact]) -> set[Fact]:
        """Locations at(P,R,T) that remain possible if `facts` hold."""
        return self._program.consequences("brave", self._on(facts)) or set()


def is_consistent(public: PublicWorld, facts: Iterable[Fact]) -> bool:
    facts = set(facts)
    return StatementTheory(public, facts).consistent(facts)


def possible_locations(public: PublicWorld, person: str, facts: Iterable[Fact]) -> set[tuple[int, str]]:
    """(time, room) pairs `person` could still claim without contradicting `facts`."""
    facts = set(facts)
    found = map(parse, StatementTheory(public, facts).possible(facts))
    return {(p.args[2], p.args[1]) for p in found if p.args[0] == person}


def find_conflicts(public: PublicWorld, facts: Iterable[Fact]) -> list[list[Fact]]:
    """The minimal conflicts worth showing, most direct first.

    One lie can clash with the truth in dozens of ways. The search therefore
    looks at one time point, then one person's movements, then whatever is left.
    A large conflict that overlaps a listed one is left out: it usually follows
    from the same lie, and reappears if it outlives the simpler conflict.
    """
    facts = set(facts)
    theory = StatementTheory(public, facts)
    if theory.consistent(facts):
        return []
    started = time.perf_counter()
    found: list[list[Fact]] = []
    for group in _neighbourhoods(facts):
        found += [c for c in _enumerate(theory, group) if c not in found]
    listed: list[list[Fact]] = []
    for conflict in sorted(found, key=lambda c: (len(c), c)):
        if len(conflict) <= DIRECT or not {f for c in listed for f in c} & set(conflict):
            listed.append(conflict)
    # Conflicts that span several people and times, apart from everything listed.
    rest = facts - {f for c in listed for f in c}
    while (conflict := theory.minimal_conflict(rest)) is not None:
        listed.append(conflict)
        rest -= set(conflict)
    log.info("conflict scan facts=%d conflicts=%d ms=%.0f", len(facts), len(listed),
             1000 * (time.perf_counter() - started))
    return listed


def _neighbourhoods(facts: set[Fact]) -> list[set[Fact]]:
    """Small groups of facts in which direct conflicts live."""
    timeless = {f for f in facts if time_of(f) is None}
    times = sorted({time_of(f) for f in facts} - {None})
    places = [f for f in facts if parse(f).pred == "at"]
    people = sorted({parse(f).args[0] for f in places})
    return ([timeless] + [timeless | {f for f in facts if time_of(f) == t} for t in times]
            + [{f for f in places if parse(f).args[0] == p} for p in people])


def _enumerate(theory: StatementTheory, facts: set[Fact]) -> list[list[Fact]]:
    """Enumerate the minimal conflicts within `facts`, MARCO style.

    A map solver proposes the largest unexplored subset. If it is satisfiable
    every subset of it is ruled out; if not, it is shrunk to a minimal conflict
    and every superset is ruled out. Bounded, so it always ends quickly.
    """
    conflicts: list[list[Fact]] = []
    satisfiable: list[set[Fact]] = []
    fruitless = 0
    while len(conflicts) < MAX_CONFLICTS and fruitless < MAX_FRUITLESS_SEEDS:
        seed = _next_seed(sorted(facts), conflicts, satisfiable)
        if seed is None:
            break
        conflict = theory.minimal_conflict(seed)
        if conflict is None:
            satisfiable.append(seed)
            fruitless += 1
        else:
            conflicts.append(conflict)
            fruitless = 0
    return conflicts


def _next_seed(facts: list[Fact], conflicts: list[list[Fact]],
               satisfiable: list[set[Fact]]) -> set[Fact] | None:
    # Only facts that take part in a conflict can be left out of a largest seed.
    contested = sorted({f for c in conflicts for f in c})
    if not contested:
        return None if satisfiable else set(facts)
    index = {f: i for i, f in enumerate(contested)}
    rules = [f"{{ out(0..{len(contested) - 1}) }}. #minimize {{ 1,I : out(I) }}. #show out/1."]
    rules += [":- " + ", ".join(f"not out({index[f]})" for f in c) + "." for c in conflicts]
    rules += [":- " + ", ".join(f"out({index[f]})" for f in contested if f not in s) + "."
              if any(f not in s for f in contested) else ":- ." for s in satisfiable]
    model = Program((), " ".join(rules)).first_model(optimise=True)
    if model is None:
        return None
    left_out = {contested[int(o[4:-1])] for o in model}
    return set(facts) - left_out


