"""Developer-only responses. These contain hidden information."""
from pydantic import BaseModel

from app.api.schemas.public import FactView
from app.models.case import GroundTruth
from app.models.evidence import Evidence
from app.models.suspect import PlannedAction, Secret


class WeightedFact(BaseModel):
    fact: FactView
    entrenchment: int


class NpcDebug(BaseModel):
    suspect_id: str
    is_killer: bool
    pressure: int
    threshold: int
    confessed: bool
    knowledge: list[FactView]
    beliefs: list[WeightedFact]
    detective_model: list[WeightedFact]
    secret: Secret | None
    true_route: dict[int, str]
    story: dict[int, str]
    hidden_times: list[int]
    plan: list[PlannedAction]
    revision_log: list[str]


class SolutionDebug(BaseModel):
    seed: int
    truth: GroundTruth
    evidence: list[Evidence]
