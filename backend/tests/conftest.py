import copy
from functools import lru_cache

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from app.models.case import Entity, PublicWorld
from app.models.suspect import Mind
from app.reasoning.case_generator.generator import generate_case

SAMPLES = [("easy", 1), ("easy", 7), ("medium", 2), ("medium", 8), ("hard", 3), ("hard", 9)]


@lru_cache
def _case(difficulty, seed):
    return generate_case(difficulty, seed)


def load(difficulty, seed):
    return copy.deepcopy(_case(difficulty, seed))


@pytest.fixture(params=SAMPLES, ids=lambda p: f"{p[0]}-{p[1]}")
def generated(request):
    return load(*request.param)


@pytest.fixture
def client():
    with TestClient(create_app(Settings(debug=True, log_level="WARNING"))) as c:
        yield c


@pytest.fixture
def player_client():
    with TestClient(create_app(Settings(debug=False, log_level="WARNING"))) as c:
        yield c


def entity(i):
    return Entity(id=i, name=i.title())


@pytest.fixture
def world():
    """A corridor a-b-c-d-e-f; the victim died in f."""
    rooms = list("abcdef")
    return PublicWorld(
        suspects=[entity(s) for s in ("kim", "ivy", "leo")], victim=entity("vic"),
        rooms=[Entity(id=f"r{r}", name=f"Room {r}") for r in rooms],
        doors=[(f"r{x}", f"r{y}") for x, y in zip(rooms, rooms[1:])], times=6, murder_room="rf",
        window=[3, 4, 5], weapons=[entity("knife"), entity("rope")],
        motives=[entity("greed"), entity("envy")])


def route_facts(who, rooms):
    return [f"at({who},{r},{t})" for t, r in enumerate(rooms, 1)]


@pytest.fixture
def killer():
    """Kim killed vic in rf at time 4, unseen, and carried the knife from time 3."""
    route = ["rd", "rd", "re", "rf", "re", "rd"]
    knowledge = route_facts("kim", route) + [
        "at(vic,rf,4)", "has(kim,knife,3)", "has(kim,knife,4)", "handled(kim,knife)",
        "motive(kim,greed)", "killer(kim)", "murder_time(4)", "murder_weapon(knife)"]
    return Mind(suspect_id="kim", is_killer=True, knowledge=knowledge,
                beliefs={"at(ivy,rd,4)": 0, "motive(leo,envy)": 0},
                story=dict(enumerate(route, 1)), threshold=5)
