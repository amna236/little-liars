import asyncio

import pytest

from app.reasoning.case_generator.content import PEOPLE
from app.speech import actor
from app.speech.studio import Studio


class FakePool:
    def __init__(self):
        self.spoken = []

    def submit(self, _, who, text):
        from concurrent.futures import Future
        self.spoken.append((who, text))
        f = Future()
        f.set_result(b"RIFF" + text.encode())
        return f


@pytest.fixture
def studio(tmp_path, monkeypatch):
    s = Studio(tmp_path)
    s._pool = FakePool()
    monkeypatch.setattr(s, "warm_up", lambda: "ready")
    return s


async def listening():
    return False


async def left():
    return True


def test_everyone_has_a_voice_of_their_own_and_a_pronounced_name():
    assert set(actor.CAST) == {i for i, _, _ in PEOPLE}
    assert len({voice for voice, _ in actor.CAST.values()}) == len(PEOPLE)
    assert all(any(name.startswith(n) for n in actor.NAMES) for _, name, _ in PEOPLE)


def test_a_line_is_made_once_and_kept(studio):
    first = asyncio.run(studio.line("amna", "I was never there.", listening))
    assert first == asyncio.run(studio.line("amna", "I was never there.", listening))
    assert studio._pool.spoken == [("amna", "I was never there.")]


def test_nothing_is_made_for_someone_who_left(studio):
    assert asyncio.run(studio.line("amna", "Hello.", left)) is None and not studio._pool.spoken


def test_without_the_model_the_game_is_told_so(client, tmp_path):
    client.app.state.studio = Studio(tmp_path)
    assert client.get("/api/voice").json() == {"status": "missing"}
    r = client.get("/api/voice/line", params={"who": "amna", "text": "Hello."})
    assert r.status_code == 503 and r.json()["error"]["code"] == "voice_unavailable"


@pytest.mark.parametrize("params", [{"who": "../x", "text": "Hi"}, {"who": "amna", "text": ""}, {"who": "amna", "text": "a" * 301}])
def test_bad_requests_are_refused(client, params):
    assert client.get("/api/voice/line", params=params).status_code == 422


def test_the_voices_can_be_turned_off():
    assert Studio(on=False).warm_up() == "missing"
