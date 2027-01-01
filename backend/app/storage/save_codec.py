"""Sealed JSON saves. A save holds the solution, so its content is encrypted and
authenticated: players can keep it but can neither read nor alter it."""
import os
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import BACKEND_DIR, get_settings
from app.core.exceptions import InvalidActionError
from app.models.game_state import GameState

KEY_FILE = BACKEND_DIR / "data" / "save.key"


@lru_cache
def _cipher() -> Fernet:
    key = get_settings().save_key
    if not key:
        KEY_FILE.parent.mkdir(exist_ok=True)
        try:
            with open(KEY_FILE, "x", encoding="ascii") as f:
                f.write(Fernet.generate_key().decode())
            os.chmod(KEY_FILE, 0o600)
        except FileExistsError:
            pass
        key = KEY_FILE.read_text(encoding="ascii").strip()
    return Fernet(key)


def seal(state: GameState) -> str:
    return _cipher().encrypt(state.model_dump_json().encode()).decode()


def unseal(payload: str) -> GameState:
    try:
        return GameState.model_validate_json(_cipher().decrypt(payload.encode()))
    except (InvalidToken, ValueError):
        raise InvalidActionError("This save is damaged or was made by another server.") from None
