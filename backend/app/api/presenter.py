"""Translate internal state into public views. The one exit for player data."""
from collections.abc import Iterable

from app.api.schemas import public as view
from app.models.evidence import Evidence
from app.models.fact import Fact, parse
from app.models.game_state import Accusation, GameState
from app.models.suspect import Mind
from app.models.testimony import Claim, Interaction
from app.reasoning.detective_assistant.assistant import Deductions
from app.services import board
from app.utils.narration import Narrator, clock

HOUSE_RULES = [
    "Exactly one suspect is the killer, and they were alone with the victim at the murder.",
    "Nobody entered the murder room again until the body was found.",
    "Between two time points a person can stay put or go through one door.",
    "Physical evidence is always true.",
    "An innocent suspect may lie about their own whereabouts at one time point, to protect a "
    "secret. They never lie about anyone else.",
    "The killer may lie about anything.",
]


def composure(mind: Mind) -> str:
    share = mind.pressure / mind.threshold
    return "calm" if share == 0 else "uneasy" if share < 0.6 else "shaken"


class Presenter:
    def __init__(self, state: GameState):
        self.state, self.world = state, state.case.public
        self.tell = Narrator(self.world)
        self._claims = {c.id: c for c in state.claims}

    def fact(self, f: Fact) -> view.FactView:
        pred, args = parse(f)
        return view.FactView(predicate=pred, args=list(args), text=self.tell.fact(f))

    def case(self) -> view.CaseView:
        s = self.state
        suspects = [view.SuspectView(**e.model_dump(), composure=composure(s.minds[e.id]),
                                     confessed=s.minds[e.id].confessed) for e in self.world.suspects]
        progress = view.Progress(
            rooms_searched=s.searched_rooms, evidence_found=len(s.discovered()),
            questions_asked=sum(i.kind != "confrontation" for i in s.interactions),
            confrontations=sum(i.kind == "confrontation" for i in s.interactions),
            active_contradictions=len(s.conflicts))
        return view.CaseView(case_id=s.id, difficulty=s.case.difficulty, status=s.status,
                             suspects=suspects, progress=progress)

    @staticmethod
    def time(t: int) -> view.TimePoint:
        return view.TimePoint(time=t, label=clock(t))

    def briefing(self) -> view.Briefing:
        w = self.world
        room = self.tell.names[w.murder_room]
        window = [self.time(t) for t in w.window]
        return view.Briefing(
            case_id=self.state.id, title=f"Murder in the {room}",
            summary=f"{w.victim.name} was found dead in the {room.lower()}. The murder took place between "
                    f"{window[0].label} and {window[-1].label}. {len(w.suspects)} people were in the house.",
            victim=w.victim, suspects=w.suspects, rooms=w.rooms, doors=w.doors,
            times=[self.time(t) for t in range(1, w.times + 1)], murder_room_id=w.murder_room,
            murder_window=window, weapons=w.weapons,
            motives=w.motives, house_rules=HOUSE_RULES)

    def claim(self, c: Claim) -> view.ClaimView:
        return view.ClaimView(id=c.id, speaker_id=c.speaker, modality=c.modality, status=c.status,
                              fact=self.fact(c.fact), interaction_id=c.interaction_id)

    def interaction(self, i: Interaction) -> view.InteractionView:
        return view.InteractionView(id=i.id, kind=i.kind, suspect_id=i.suspect_id, prompt=i.prompt,
                                    answer=i.answer, tone=i.tone,
                                    claims=[self.claim(self._claims[c]) for c in i.claim_ids])

    def evidence(self, e: Evidence) -> view.EvidenceView:
        return view.EvidenceView(id=e.id, kind=e.kind, found_in=e.room, fact=self.fact(e.fact),
                                 text=self.tell.evidence(e))

    def contradiction(self, conflict: list[Fact]) -> view.ContradictionView:
        facts = set(conflict)
        claims = [c for c in self.state.assertions() if c.fact in facts]
        proof = [e for e in self.state.discovered() if e.fact in facts]
        names, lines = self.tell.names, []
        for f in conflict:
            sources = [names[c.speaker] for c in claims if c.fact == f] + [
                f"evidence {e.id}" for e in proof if e.fact == f]
            lines.append(f"{self.tell.fact(f)} (from {', '.join(sources)})")
        people = {c.speaker for c in claims} | {
            a for f in conflict for a in parse(f).args if a in self.state.minds}
        return view.ContradictionView(
            id=board.conflict_id(conflict), strength="physical" if proof else "testimony",
            claim_ids=[c.id for c in claims], evidence_ids=[e.id for e in proof],
            suspect_ids=sorted(people), facts=[self.fact(f) for f in conflict],
            explanation="These statements cannot all be true: " + " ".join(lines))

    def contradictions(self, conflicts: Iterable[list[Fact]] | None = None) -> list[view.ContradictionView]:
        found = [self.contradiction(c) for c in (self.state.conflicts if conflicts is None else conflicts)]
        return sorted(found, key=lambda c: (c.strength != "physical", len(c.facts), c.id))

    def contradictions_with(self, speaker: str) -> list[view.ContradictionView]:
        said = {c.fact for c in self.state.assertions(speaker)}
        return self.contradictions([c for c in self.state.conflicts if said & set(c)])

    def timeline(self) -> view.Timeline:
        cells: dict[tuple[str, int], list[view.TimelineEntry]] = {}

        def add(f: Fact, **source) -> None:
            pred, args = parse(f)
            if pred == "at":
                cells.setdefault((args[0], args[2]), []).append(
                    view.TimelineEntry(room_id=args[1], **source))

        for e in self.state.discovered():
            add(e.fact, source="evidence", source_id=e.id, speaker_id=None, status="active")
        for c in self.state.claims:
            if c.modality == "assertion":
                add(c.fact, source="claim", source_id=c.id, speaker_id=c.speaker, status=c.status)

        def slot(person: str, t: int) -> view.TimelineSlot:
            entries = cells.get((person, t), [])
            rooms = {e.room_id for e in entries if e.status == "active"}
            state = "unknown" if not rooms else "consistent" if len(rooms) == 1 else "conflicting"
            return view.TimelineSlot(time=t, label=clock(t), state=state, entries=entries)

        people = [*self.world.suspect_ids, self.world.victim.id]
        return view.Timeline(rows=[view.TimelineRow(person_id=p, slots=[
            slot(p, t) for t in range(1, self.world.times + 1)]) for p in people])

    def deductions(self, d: Deductions) -> view.DeductionView:
        return view.DeductionView(
            proven=[self.fact(f) for f in d.proven],
            ambiguous=[view.UnknownView(question=self._topic(u.options[0]), options=[
                self.fact(f) for f in u.options]) for u in d.ambiguous],
            explanations=[view.ExplanationView(
                suspect_id=r.suspect_id, possible=r.possible, explained_clue_ids=r.explained,
                assumptions=[self._assumption(a) for a in r.assumptions],
                ruled_out_by=r.ruled_out_by) for r in d.ranking],
            best_explanation=d.best)

    def _topic(self, f: Fact) -> str:
        pred, a = parse(f)
        names = self.tell.names
        return {"at": lambda: f"Where was {names[a[0]]} at {clock(a[2])}?",
                "handled": lambda: f"Who handled the {names[a[1]].lower()}?",
                "killer": lambda: "Who is the killer?",
                "murder_time": lambda: "When did the murder happen?",
                "murder_weapon": lambda: "What was the murder weapon?"}[pred]()

    def _assumption(self, term: str) -> str:
        pred, a = parse(term)
        names = self.tell.names
        if pred == "motive":
            return f"{names[a[0]]} had a motive nobody has mentioned."
        if pred == "handling":
            return f"{names[a[0]]} got hold of the {names[a[1]].lower()} unnoticed."
        if pred == "lying":
            return f"{names[a[0]]} is innocent but lied about where they were at {clock(a[1])}."
        lie = board.clues(self.state)[a[0]]
        return f"{names[lie.speaker]} lied when they said: {self.tell.fact(lie.fact)}"

    def accusation(self, a: Accusation) -> view.AccusationResult:
        truth = self.state.case.truth
        return view.AccusationResult(
            verdict=self.state.status, culprit_correct=a.culprit_correct,
            weapon_correct=a.weapon_correct, motive_correct=a.motive_correct,
            proven_by_your_clues=a.proven, explanation=a.explanation,
            solution=view.Solution(suspect_id=truth.killer, weapon_id=truth.murder_weapon,
                                   motive_id=truth.killer_motive, time=self.time(truth.murder_time),
                                   room_id=self.world.murder_room))
