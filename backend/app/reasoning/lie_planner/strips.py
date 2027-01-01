"""A small STRIPS planner: uniform-cost search over sets of propositions."""
import heapq
from collections.abc import Iterator
from dataclasses import dataclass
from itertools import count


@dataclass(frozen=True)
class Action:
    name: str
    cost: int
    preconditions: frozenset[str]
    add: frozenset[str]
    delete: frozenset[str] = frozenset()

    def applicable(self, state: frozenset[str]) -> bool:
        return self.preconditions <= state

    def apply(self, state: frozenset[str]) -> frozenset[str]:
        return (state - self.delete) | self.add


def search(initial: frozenset[str], goals: frozenset[str], actions: list[Action],
           max_nodes: int = 3000, max_depth: int = 8) -> Iterator[list[Action]]:
    """Yield plans cheapest first. Stops at the node limit, so it always ends."""
    order = count()
    queue = [(0, next(order), initial, ())]
    closed: set[frozenset[str]] = set()
    while queue and len(closed) < max_nodes:
        cost, _, state, plan = heapq.heappop(queue)
        if state in closed:
            continue
        closed.add(state)
        if goals <= state:
            yield list(plan)
            continue
        if len(plan) >= max_depth:
            continue
        for action in actions:
            if action.applicable(state):
                after = action.apply(state)
                if after not in closed:
                    heapq.heappush(queue, (cost + action.cost, next(order), after, (*plan, action)))
