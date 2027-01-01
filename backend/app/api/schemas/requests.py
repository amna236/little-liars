"""Request bodies."""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

Id = Annotated[str, Field(min_length=1, max_length=40)]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


class GenerateRequest(Request):
    difficulty: Literal["easy", "medium", "hard"] = "medium"
    seed: int | None = Field(None, ge=0, lt=2**63, description="Same seed, same case.")


class InterrogateRequest(Request):
    """Fill the field that belongs to `question`; leave the others out."""
    suspect_id: Id
    question: Literal["location", "observation", "object", "suspect", "motive", "evidence"]
    time: int | None = Field(None, description="location: time point, from 1")
    room_id: Id | None = Field(None, description="observation: room")
    weapon_id: Id | None = Field(None, description="object: weapon")
    about_id: Id | None = Field(None, description="suspect: another suspect or the victim")
    evidence_id: Id | None = Field(None, description="evidence: something you have found")

    @model_validator(mode="after")
    def _one_detail(self):
        needed = {"location": "time", "observation": "room_id", "object": "weapon_id",
                  "suspect": "about_id", "evidence": "evidence_id"}.get(self.question)
        given = {f for f in ("time", "room_id", "weapon_id", "about_id", "evidence_id")
                 if getattr(self, f) is not None}
        if given != ({needed} if needed else set()):
            raise ValueError(f"a '{self.question}' question takes exactly: {needed or 'no details'}")
        return self


class SearchRequest(Request):
    room_id: Id


class PresentRequest(Request):
    suspect_id: Id


class ConfrontRequest(Request):
    suspect_id: Id
    contradiction_id: Id | None = None
    evidence_ids: list[Id] = Field([], max_length=20)
    claim_ids: list[Id] = Field([], max_length=20)

    @model_validator(mode="after")
    def _something(self):
        if not (self.contradiction_id or self.evidence_ids or self.claim_ids):
            raise ValueError("give a contradiction_id, evidence_ids or claim_ids")
        return self


class AccuseRequest(Request):
    suspect_id: Id
    weapon_id: Id
    motive_id: Id


class ImportRequest(Request):
    format: Literal["little-liars-save"]
    version: Literal[1]
    payload: str = Field(max_length=5_000_000)
    overwrite: bool = False
