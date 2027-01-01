"""Private mental state of one suspect."""
from typing import Literal

from pydantic import BaseModel

from app.models.fact import Fact

# Epistemic entrenchment, highest first.
PHYSICAL, EYEWITNESS, OWN, ASSUMPTION = 3, 2, 1, 0


class Secret(BaseModel):
    kind: str
    fact: Fact
    time: int
    strategy: Literal["lie", "evade"]
    revealed: bool = False


class PlannedAction(BaseModel):
    name: str
    cost: int
    preconditions: list[str]
    add: list[str]
    delete: list[str]


class Mind(BaseModel):
    suspect_id: str
    is_killer: bool
    knowledge: list[Fact]
    beliefs: dict[Fact, int]                # fact -> entrenchment
    secret: Secret | None = None
    # Theory of mind: what this suspect thinks the detective can already prove.
    detective_model: dict[Fact, int] = {}
    # The story told to the detective. A missing time point is refused.
    story: dict[int, str]
    hidden_times: list[int] = []
    weapon_story: Literal["open", "deny", "disclose"] = "open"
    motive_story: Literal["open", "deny"] = "open"
    blame: Fact | None = None
    alibi_witness: Fact | None = None
    plan: list[PlannedAction] = []
    pressure: int = 0
    threshold: int = 3
    confessed: bool = False
    confronted: list[Fact] = []
    log: list[str] = []

    def route(self) -> dict[int, str]:
        from app.models.fact import parse
        return {p.args[2]: p.args[1] for p in map(parse, self.knowledge)
                if p.pred == "at" and p.args[0] == self.suspect_id}
