"""Complete internal state of one investigation. Never returned by player endpoints."""
from typing import Literal

from pydantic import BaseModel

from app.models.case import Case
from app.models.evidence import Evidence
from app.models.fact import Fact
from app.models.suspect import Mind
from app.models.testimony import Claim, Interaction


class Accusation(BaseModel):
    suspect_id: str
    weapon_id: str
    motive_id: str
    culprit_correct: bool
    weapon_correct: bool
    motive_correct: bool
    proven: bool
    explanation: list[str]


class GameState(BaseModel):
    id: str
    case: Case
    minds: dict[str, Mind]
    claims: list[Claim] = []
    interactions: list[Interaction] = []
    searched_rooms: list[str] = []
    conflicts: list[list[Fact]] = []         # minimal conflicts among known facts
    status: Literal["open", "solved", "failed"] = "open"
    accusation: Accusation | None = None

    def discovered(self) -> list[Evidence]:
        return [e for e in self.case.evidence if e.discovered]

    def assertions(self, speaker: str | None = None) -> list[Claim]:
        """Active claims usable as premises, optionally for one speaker."""
        return [c for c in self.claims if c.status == "active" and c.modality == "assertion"
                and (speaker is None or c.speaker == speaker)]
