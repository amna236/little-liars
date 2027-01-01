"""The case: what is public, and the hidden ground truth. Kept in separate models."""
from pydantic import BaseModel

from app.models.evidence import Evidence
from app.models.fact import Fact, fact


class Entity(BaseModel):
    id: str
    name: str
    description: str = ""


class PublicWorld(BaseModel):
    """Everything the detective knows on arrival. Detective-side reasoning
    accepts this model and never the ground truth."""
    suspects: list[Entity]
    victim: Entity
    rooms: list[Entity]
    doors: list[tuple[str, str]]
    times: int
    murder_room: str
    window: list[int]
    weapons: list[Entity]
    motives: list[Entity]

    @property
    def suspect_ids(self) -> list[str]:
        return [s.id for s in self.suspects]

    def neighbours(self, room: str) -> set[str]:
        return {room} | {b for a, b in self.doors if a == room} | {
            a for a, b in self.doors if b == room}

    def names(self) -> dict[str, str]:
        groups = (self.suspects, [self.victim], self.rooms, self.weapons, self.motives)
        return {e.id: e.name for group in groups for e in group}

    def asp(self) -> str:
        facts = [fact("suspect", s.id) for s in self.suspects]
        facts += [fact("victim", self.victim.id), fact("murder_room", self.murder_room)]
        facts += [fact("room", r.id) for r in self.rooms]
        facts += [fact("door", a, b) for a, b in self.doors]
        facts += [fact("weapon", w.id) for w in self.weapons]
        facts += [fact("window", t) for t in self.window]
        return f"time(1..{self.times}). " + " ".join(f + "." for f in facts)


class GroundTruth(BaseModel):
    killer: str
    murder_time: int
    murder_weapon: str
    killer_motive: str
    facts: list[Fact]


class Case(BaseModel):
    seed: int
    difficulty: str
    public: PublicWorld
    truth: GroundTruth
    evidence: list[Evidence]
