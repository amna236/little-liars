"""Player-facing responses. Built field by field, so hidden state cannot slip in."""
from typing import Literal

from pydantic import BaseModel

from app.models.case import Entity


class FactView(BaseModel):
    predicate: str
    args: list[str | int]
    text: str


class ErrorBody(BaseModel):
    code: str
    message: str
    details: list[str] = []


class ErrorResponse(BaseModel):
    error: ErrorBody


class Progress(BaseModel):
    rooms_searched: list[str]
    evidence_found: int
    questions_asked: int
    confrontations: int
    active_contradictions: int


class SuspectView(Entity):
    composure: Literal["calm", "uneasy", "shaken"]
    confessed: bool


class CaseView(BaseModel):
    case_id: str
    difficulty: str
    status: Literal["open", "solved", "failed"]
    suspects: list[SuspectView]
    progress: Progress


class TimePoint(BaseModel):
    time: int
    label: str


class Briefing(BaseModel):
    case_id: str
    title: str
    summary: str
    victim: Entity
    suspects: list[Entity]
    rooms: list[Entity]
    doors: list[tuple[str, str]]
    times: list[TimePoint]
    murder_room_id: str
    murder_window: list[TimePoint]
    weapons: list[Entity]
    motives: list[Entity]
    house_rules: list[str]


class ClaimView(BaseModel):
    id: str
    speaker_id: str
    modality: Literal["assertion", "belief"]
    status: Literal["active", "withdrawn"]
    fact: FactView
    interaction_id: str


class InteractionView(BaseModel):
    id: str
    kind: Literal["question", "evidence", "confrontation"]
    suspect_id: str
    prompt: str
    answer: str
    tone: str
    claims: list[ClaimView]


class ContradictionView(BaseModel):
    id: str
    strength: Literal["physical", "testimony"]
    claim_ids: list[str]
    evidence_ids: list[str]
    suspect_ids: list[str]
    facts: list[FactView]
    explanation: str


class ContradictionReport(BaseModel):
    contradictory: bool
    contradictions: list[ContradictionView]


class InterrogationResult(BaseModel):
    interaction: InteractionView
    new_contradictions: list[ContradictionView]


class TestimonyLog(BaseModel):
    interactions: list[InteractionView]


class EvidenceView(BaseModel):
    id: str
    kind: str
    found_in: str
    fact: FactView
    text: str


class EvidenceList(BaseModel):
    evidence: list[EvidenceView]


class SearchResult(BaseModel):
    room_id: str
    found: list[EvidenceView]
    new_contradictions: list[ContradictionView]


class PresentResult(BaseModel):
    interaction: InteractionView
    contradictions: list[ContradictionView]


class ConfrontResult(BaseModel):
    response: Literal["admit", "repair", "deflect"]
    interaction: InteractionView
    withdrawn_claim_ids: list[str]
    composure: Literal["calm", "uneasy", "shaken"]
    confessed: bool
    new_contradictions: list[ContradictionView]


class TimelineEntry(BaseModel):
    room_id: str
    source: Literal["evidence", "claim"]
    source_id: str
    speaker_id: str | None
    status: Literal["active", "withdrawn"]


class TimelineSlot(TimePoint):
    state: Literal["unknown", "consistent", "conflicting"]
    entries: list[TimelineEntry]


class TimelineRow(BaseModel):
    person_id: str
    slots: list[TimelineSlot]


class Timeline(BaseModel):
    rows: list[TimelineRow]


class UnknownView(BaseModel):
    question: str
    options: list[FactView]


class ExplanationView(BaseModel):
    suspect_id: str
    possible: bool
    explained_clue_ids: list[str]
    assumptions: list[str]
    ruled_out_by: list[str]


class DeductionView(BaseModel):
    proven: list[FactView]
    ambiguous: list[UnknownView]
    explanations: list[ExplanationView]
    best_explanation: list[str]


class Solution(BaseModel):
    suspect_id: str
    weapon_id: str
    motive_id: str
    time: TimePoint
    room_id: str


class AccusationResult(BaseModel):
    verdict: Literal["solved", "failed"]
    culprit_correct: bool
    weapon_correct: bool
    motive_correct: bool
    proven_by_your_clues: bool
    explanation: list[str]
    solution: Solution


class SaveFile(BaseModel):
    format: Literal["little-liars-save"] = "little-liars-save"
    version: Literal[1] = 1
    case_id: str
    payload: str
