"""Runtime settings, read once from environment variables."""
import os
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
ASP_DIR = BACKEND_DIR / "asp"
FRONTEND_BUILD = BACKEND_DIR.parent / "frontend" / "dist"


def _flag(name: str) -> bool:
    return os.getenv(name, "").strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    debug: bool = field(default_factory=lambda: _flag("LITTLE_LIARS_DEBUG"))
    voices: bool = field(default_factory=lambda: os.getenv("LITTLE_LIARS_VOICES", "true").strip().lower() != "false")
    save_key: str = field(default_factory=lambda: os.getenv("LITTLE_LIARS_SAVE_KEY", ""))
    solver_timeout: float = field(
        default_factory=lambda: float(os.getenv("LITTLE_LIARS_SOLVER_TIMEOUT", "10")))
    max_cases: int = field(default_factory=lambda: int(os.getenv("LITTLE_LIARS_MAX_CASES", "500")))
    cors_origins: tuple[str, ...] = field(default_factory=lambda: tuple(
        o.strip() for o in os.getenv("LITTLE_LIARS_CORS_ORIGINS", "http://localhost:5173").split(",")
        if o.strip()))
    log_level: str = field(default_factory=lambda: os.getenv("LITTLE_LIARS_LOG_LEVEL", "INFO"))


@lru_cache
def get_settings() -> Settings:
    return Settings()
