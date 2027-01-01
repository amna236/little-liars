"""Facts are canonical ASP terms, e.g. ``at(ali,library,7)``.

One spelling is used by Clingo, the planner, the minds and the saved JSON.
"""
from functools import lru_cache
from typing import NamedTuple

Fact = str


class Parsed(NamedTuple):
    pred: str
    args: tuple[str | int, ...]


def fact(pred: str, *args: str | int) -> Fact:
    return f"{pred}({','.join(map(str, args))})"


@lru_cache(maxsize=50_000)
def parse(term: Fact) -> Parsed:
    pred, _, rest = term.partition("(")
    args = rest[:-1].split(",")
    return Parsed(pred, tuple(int(a) if a.isdigit() else a for a in args))


_TIME_INDEX = {"at": 2, "has": 2, "weapon_at": 2, "headcount": 1}


def time_of(term: Fact) -> int | None:
    """The time point a fact is about, if it has one."""
    pred, args = parse(term)
    return args[_TIME_INDEX[pred]] if pred in _TIME_INDEX else None
