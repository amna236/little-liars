"""Resolve conflicts by entrenchment: the least trusted fact gives way."""
from app.models.case import PublicWorld
from app.models.fact import Fact
from app.reasoning.contradiction_engine.engine import StatementTheory


def resolve(public: PublicWorld, weighted: dict[Fact, int]) -> tuple[dict[Fact, int], list[Fact]]:
    """Return (a consistent subset, the facts that were given up)."""
    theory = StatementTheory(public, weighted)
    kept, dropped = dict(weighted), []
    while (conflict := theory.minimal_conflict(kept)) is not None:
        weakest = min(conflict, key=lambda f: (kept[f], f))
        dropped.append(weakest)
        del kept[weakest]
    return kept, dropped
