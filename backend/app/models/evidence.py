from typing import Literal

from pydantic import BaseModel

from app.models.fact import Fact

EvidenceKind = Literal["coroner", "forensics", "letter", "fingerprint", "cctv", "sensor"]


class Evidence(BaseModel):
    id: str
    kind: EvidenceKind
    fact: Fact
    room: str
    essential: bool = False      # needed for solvability, so it cannot be destroyed
    discovered: bool = False
    destroyed: bool = False
