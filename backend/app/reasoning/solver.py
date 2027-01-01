"""The only place Clingo is executed. Every call is bounded by a timeout."""
import logging
from collections.abc import Callable, Iterable, Sequence
from functools import lru_cache

import clingo

from app.core.config import ASP_DIR, get_settings
from app.core.exceptions import ReasoningTimeout

log = logging.getLogger("little_liars.solver")
Assumption = tuple[clingo.Symbol, bool]


@lru_cache
def _source(name: str) -> str:
    return (ASP_DIR / name).read_text(encoding="utf-8")


class Program:
    """A grounded ASP program that can be queried repeatedly under assumptions."""

    def __init__(self, files: Iterable[str], text: str = "", options: Sequence[str] = ()):
        self._ctl = clingo.Control(["--warn=none", *options], message_limit=0)
        for name in files:
            self._ctl.add("base", [], _source(name))
        self._ctl.add("base", [], text)
        self._ctl.ground([("base", [])])

    def _solve(self, assumptions: Sequence[Assumption], on_model: Callable | None = None,
               models: int = 1, enum_mode: str = "auto") -> list[int] | None:
        """Return None if satisfiable, otherwise the raw core as literals."""
        self._ctl.configuration.solve.models = models
        self._ctl.configuration.solve.enum_mode = enum_mode
        with self._ctl.solve(assumptions=list(assumptions), on_model=on_model,
                             async_=True) as handle:
            if not handle.wait(get_settings().solver_timeout):
                handle.cancel()
                log.error("solver timeout")
                raise ReasoningTimeout("The reasoner took too long on this question.")
            return None if handle.get().satisfiable else list(handle.core())

    def first_model(self, assumptions: Sequence[Assumption] = (),
                    optimise: bool = False) -> set[str] | None:
        """One model; with `optimise`, a proven optimal one."""
        found: list[set[str]] = []
        self._solve(assumptions, lambda m: found.append({str(s) for s in m.symbols(shown=True)}),
                    models=0 if optimise else 1)
        return found[-1] if found else None

    def consequences(self, mode: str, assumptions: Sequence[Assumption] = ()) -> set[str] | None:
        """mode 'cautious': true in every model. 'brave': true in at least one."""
        last: list[set[str]] = []

        def keep(model: clingo.Model) -> None:
            last[:] = [{str(s) for s in model.symbols(shown=True)}]

        self._solve(assumptions, keep, models=0, enum_mode=mode)
        return last[0] if last else None

    def core(self, assumptions: Sequence[Assumption]) -> list[Assumption] | None:
        """None if satisfiable, else a (not necessarily minimal) subset of assumptions."""
        raw = self._solve(assumptions)
        if raw is None:
            return None
        literals = set(raw)
        atoms = self._ctl.symbolic_atoms
        return [a for a in assumptions
                if (atom := atoms[a[0]]) is not None and atom.literal in literals]

    def minimal_core(self, wanted: Sequence[Assumption],
                     fixed: Sequence[Assumption] = ()) -> list[Assumption] | None:
        """Shrink a core of `wanted` to a minimal one (QuickXplain).

        Clingo's own cores are often far from minimal. Divide and conquer needs
        about k*log(n) solver calls for k members out of n, where testing each
        member in turn needs n. `fixed` assumptions always hold and are not reported.
        """
        fixed = list(fixed)
        core = self.core([*wanted, *fixed])
        if core is None:
            return None
        members = [a for a in core if a not in fixed]
        if not members or self.core(fixed) is not None:
            return []
        return self._quick_xplain(fixed, False, members)

    def _quick_xplain(self, background: list[Assumption], grew: bool,
                      members: list[Assumption]) -> list[Assumption]:
        if grew and self.core(background) is not None:
            return []
        if len(members) == 1:
            return members
        half = len(members) // 2
        first, second = members[:half], members[half:]
        needed = self._quick_xplain(background + first, True, second)
        return self._quick_xplain(background + needed, bool(needed), first) + needed


def switch(index: int) -> Assumption:
    return clingo.Function("active", [clingo.Number(index)]), True
