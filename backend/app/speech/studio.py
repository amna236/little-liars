"""Hands out spoken lines: recorded ones at once, new ones from the voice process, one at a time."""
import asyncio
import hashlib
import importlib.util
import logging
import threading
from concurrent.futures import Future, ProcessPoolExecutor
from concurrent.futures.process import BrokenProcessPool
from pathlib import Path

from app.core.config import BACKEND_DIR
from app.speech import actor

log = logging.getLogger("little_liars.speech")
FOLDER = BACKEND_DIR / "data" / "voice"
KEEP = 1000  # lines made during play that stay on disk, newest first


class Studio:
    def __init__(self, folder: Path = FOLDER, on: bool = True) -> None:
        self.on = on
        self.folder = folder
        self.recorded, self.made = folder / "recorded", folder / "made"
        self._pool: ProcessPoolExecutor | None = None
        self._loaded: Future | None = None
        self._guard = threading.Lock()
        self._turn = asyncio.Lock()

    def installed(self) -> bool:
        return (self.on and all((self.folder / f).is_file() for f in (actor.MODEL, actor.VOICES))
                and importlib.util.find_spec("kokoro_onnx") is not None)

    def warm_up(self) -> str:
        """"ready", "loading" or "missing". The first call begins loading the model."""
        if not self.installed():
            return "missing"
        with self._guard:
            if self._pool is None:
                self._pool = ProcessPoolExecutor(1, initializer=actor.start, initargs=(str(self.folder),))
                self._loaded = self._pool.submit(actor.ready)
            loaded = self._loaded
        if not loaded.done():
            return "loading"
        if loaded.exception():
            log.error("the voice model did not load: %r", loaded.exception())
            return "missing"
        return "ready"

    def on_disk(self, who: str, text: str) -> bytes | None:
        for folder in (self.recorded, self.made):
            try:
                return (folder / self.file_name(who, text)).read_bytes()
            except FileNotFoundError:
                pass
        return None

    @staticmethod
    def file_name(who: str, text: str) -> str:
        return f"{who}-{hashlib.sha256(repr((actor.CAST[who], text)).encode()).hexdigest()[:20]}.wav"

    async def line(self, who: str, text: str, gone) -> bytes | None:
        """None when the voice is unavailable or nobody is listening any more (`gone`)."""
        if sound := self.on_disk(who, text):
            return sound
        if self.warm_up() == "missing":
            return None
        async with self._turn:
            if await gone():
                return None
            try:
                sound = await asyncio.wrap_future(self._pool.submit(actor.speak, who, text))
            except BrokenProcessPool:
                log.error("the voice process stopped; it starts again with the next line")
                with self._guard:
                    self._pool = None
                return None
        self._keep(who, text, sound)
        return sound

    def _keep(self, who: str, text: str, sound: bytes) -> None:
        try:
            self.made.mkdir(parents=True, exist_ok=True)
            (self.made / self.file_name(who, text)).write_bytes(sound)
            for old in sorted(self.made.glob("*.wav"), key=lambda f: f.stat().st_mtime, reverse=True)[KEEP:]:
                old.unlink()
        except OSError as e:
            log.warning("a spoken line was not kept: %s", e)

    def close(self) -> None:
        if self._pool:
            self._pool.shutdown(wait=False, cancel_futures=True)
