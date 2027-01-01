"""In-memory store. Investigations are isolated and writes are all-or-nothing."""
import logging
import threading
from collections import OrderedDict
from collections.abc import Iterator
from contextlib import contextmanager

from app.core.exceptions import ConflictError, NotFoundError
from app.models.game_state import GameState

log = logging.getLogger("little_liars.store")


class GameStore:
    def __init__(self, max_cases: int = 500):
        self._max = max_cases
        self._games: OrderedDict[str, GameState] = OrderedDict()
        self._locks: dict[str, threading.Lock] = {}
        self._guard = threading.Lock()

    def add(self, state: GameState, overwrite: bool = False) -> None:
        with self._guard:
            lock = self._locks.setdefault(state.id, threading.Lock())
        # Wait for an edit in progress, or it would write its older draft on top.
        with lock, self._guard:
            if state.id in self._games and not overwrite:
                raise ConflictError("This case is already loaded. Set overwrite to replace it.")
            self._games[state.id] = state
            self._locks[state.id] = lock
            while len(self._games) > self._max:
                old, _ = self._games.popitem(last=False)
                self._locks.pop(old, None)
                log.warning("evicted least recently used case=%s", old)

    def snapshot(self, case_id: str) -> GameState:
        """The current state. Treat as read-only: writers replace it, never mutate it."""
        with self._guard:
            if case_id not in self._games:
                raise NotFoundError("Case not found.")
            self._games.move_to_end(case_id)
            return self._games[case_id]

    @contextmanager
    def edit(self, case_id: str) -> Iterator[GameState]:
        """Work on a private copy; it is stored only if no error is raised."""
        self.snapshot(case_id)
        with self._guard:
            lock = self._locks[case_id]
        with lock:
            draft = self.snapshot(case_id).model_copy(deep=True)
            yield draft
            with self._guard:
                if case_id in self._games:
                    self._games[case_id] = draft
