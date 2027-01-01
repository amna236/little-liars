"""Detective assistant, with repeated questions answered from a small cache."""
import threading
from collections import OrderedDict

from app.models.game_state import GameState
from app.reasoning.detective_assistant.assistant import Deductions, deduce
from app.services import board


class DeductionService:
    def __init__(self, size: int = 128):
        self._size = size
        self._cache: OrderedDict[tuple, Deductions] = OrderedDict()
        self._guard = threading.Lock()

    def deductions(self, state: GameState) -> Deductions:
        clues = board.clues(state)
        key = (state.id, tuple(clues))
        with self._guard:
            if key in self._cache:
                self._cache.move_to_end(key)
                return self._cache[key]
        result = deduce(state.case.public, clues)
        with self._guard:
            self._cache[key] = result
            while len(self._cache) > self._size:
                self._cache.popitem(last=False)
        return result
