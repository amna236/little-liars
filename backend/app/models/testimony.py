from typing import Literal

from pydantic import BaseModel

from app.models.fact import Fact


class Claim(BaseModel):
    """One structured statement by one suspect."""
    id: str
    speaker: str
    fact: Fact
    # Beliefs are flagged as opinion and are never used as logical premises.
    modality: Literal["assertion", "belief"] = "assertion"
    status: Literal["active", "withdrawn"] = "active"
    interaction_id: str


class Interaction(BaseModel):
    id: str
    kind: Literal["question", "evidence", "confrontation"]
    suspect_id: str
    prompt: str
    answer: str
    tone: str
    claim_ids: list[str] = []
