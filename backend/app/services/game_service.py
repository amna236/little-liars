"""Create, save and restore investigations."""
import secrets
import uuid

from app.models.game_state import GameState
from app.reasoning.case_generator.generator import generate_case
from app.storage.game_store import GameStore
from app.storage.save_codec import seal, unseal


class GameService:
    def __init__(self, store: GameStore):
        self.store = store

    def create(self, difficulty: str, seed: int | None = None) -> GameState:
        case, minds = generate_case(difficulty, secrets.randbits(32) if seed is None else seed)
        state = GameState(id=uuid.uuid4().hex, case=case, minds=minds)
        self.store.add(state)
        return state

    def export(self, case_id: str) -> str:
        return seal(self.store.snapshot(case_id))

    def restore(self, payload: str, overwrite: bool) -> GameState:
        state = unseal(payload)
        self.store.add(state, overwrite)
        return state
