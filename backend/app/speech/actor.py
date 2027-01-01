"""Turns a line into speech with Kokoro, a neural voice model that runs on this computer.

Runs in a process of its own (see studio.py), below normal priority, so speaking never slows the game down."""
import io
import os
import re
import sys
import wave
from pathlib import Path

MODEL, VOICES = "kokoro-v1.0.int8.onnx", "voices-v1.0.bin"
# Who speaks with which voice: a Kokoro voice, or an even blend of two, and a speed. Change them here, then
# run scripts.record_lines again.
CAST: dict[str, tuple[str, float]] = {
    "amna": ("af_heart", 1.0), "zoya": ("af_bella", 1.08), "ahlam": ("bf_emma", 0.98), "manahil": ("af_aoede", 0.95),
    "hasnain": ("am_michael", 0.97), "ahmad": ("am_puck", 1.03), "fatir": ("bm_george", 0.95),
    "abdul": ("am_fenrir", 0.98), "faraz": ("bm_fable", 1.04), "abbas": ("am_michael+bm_george", 0.96),
}
# How the names sound (IPA). Left alone, the model reads them as American words.
NAMES = {"Amna": "ˈɑːmnə", "Zoya": "zˈoʊjə", "Hasnain": "hʌsnˈeɪn", "Ahmad": "ˈʌhmʌd", "Ahlam": "ʌhlˈɑːm",
         "Manahil": "mənˈɑːhɪl", "Fatir": "fˈɑːtɪɹ", "Abdul Rafay": "ˈʌbdʊl ɹˈɑːfeɪ", "Faraz": "fəɹˈɑːz", "Abbas": "ʌbˈɑːs"}
_NAME = re.compile(rf"\b({'|'.join(NAMES)})\b")
_model = None


def start(folder: str) -> None:
    """Load the model once, when the process begins."""
    global _model
    if sys.platform == "win32":
        import ctypes
        kernel = ctypes.windll.kernel32
        kernel.GetCurrentProcess.restype = ctypes.c_void_p
        kernel.SetPriorityClass(ctypes.c_void_p(kernel.GetCurrentProcess()), 0x4000)  # below normal
    import onnxruntime as ort
    from kokoro_onnx import Kokoro
    options = ort.SessionOptions()
    options.intra_op_num_threads = min(6, max(1, (os.cpu_count() or 2) // 2))
    session = ort.InferenceSession(str(Path(folder) / MODEL), options, providers=["CPUExecutionProvider"])
    _model = Kokoro.from_session(session, str(Path(folder) / VOICES))
    speak("amna", "Hello.")


def ready() -> bool:
    return _model is not None


def speak(who: str, text: str) -> bytes:
    """One line as a WAV file."""
    import numpy as np
    voice, speed = CAST[who]
    lang = "en-gb" if voice.startswith("b") else "en-us"
    style = np.mean([_model.get_voice_style(v) for v in voice.split("+")], axis=0)
    text = re.sub(r"\b(\d+):(\d\d)\b", lambda m: m[1] if m[2] == "00" else f"{m[1]} {m[2]}", text)
    sounds = " ".join(NAMES.get(p) or _model.tokenizer.phonemize(p, lang) for p in _NAME.split(text) if p.strip())
    samples, rate = _model.create(re.sub(r"\s+([.,?!;:])", r"\1", sounds), voice=style, speed=speed, lang=lang, is_phonemes=True)
    peak = float(np.abs(samples).max()) or 1.0
    out = io.BytesIO()
    with wave.open(out, "wb") as f:
        f.setnchannels(1), f.setsampwidth(2), f.setframerate(rate)
        f.writeframes((samples / peak * 0.85 * 32767).astype("<i2").tobytes())
    return out.getvalue()
