"""Turn structured facts into readable English. Presentation only: no reasoning."""
from collections.abc import Iterable

from app.models.case import PublicWorld
from app.models.evidence import Evidence
from app.models.fact import Fact, parse
from app.reasoning.npc_minds.responder import Answer, Question

START_MINUTES, STEP_MINUTES = 18 * 60, 30
SOURCES = {"coroner": "Coroner's report", "forensics": "Forensic match", "letter": "Letter",
           "fingerprint": "Fingerprint", "cctv": "Camera still", "sensor": "Motion sensor log"}
QUESTIONS = {"location": "Where were you at {time}?", "observation": "Who did you see in the {room}?",
             "object": "Did you see the {weapon}?", "suspect": "What do you know about {about}?",
             "motive": "Did you have a reason to want the victim dead?",
             "evidence": "What can you tell me about this evidence?"}
REACTIONS = {
    "evasive": "I would rather not talk about that.", "uncertain": "I can't help you with that.",
    "deflect": "I stand by what I said. Look somewhere else.",
    "repair": "All right, I misspoke. Let me correct that.",
    "admit": "Enough. I'll tell you the truth."}


def clock(t: int) -> str:
    hours, minutes = divmod(START_MINUTES + (t - 1) * STEP_MINUTES, 60)
    return f"{(hours - 1) % 12 + 1}:{minutes:02d} {'PM' if hours % 24 >= 12 else 'AM'}"


class Narrator:
    def __init__(self, public: PublicWorld):
        self.names = public.names()

    def fact(self, f: Fact, speaker: str | None = None) -> str:
        """One sentence; first person where `speaker` is the subject."""
        pred, a = parse(f)
        name = lambda x: self.names.get(x, str(x))                                     # noqa: E731
        low = lambda x: name(x).lower()                                                # noqa: E731
        own = a[0] == speaker
        who = "I" if own else name(a[0])
        was = "I was" if own else f"{who} was"
        match pred:
            case "at":
                return f"{was} in the {low(a[1])} at {clock(a[2])}."
            case "headcount":
                people = "nobody" if a[2] == 0 else "1 person" if a[2] == 1 else f"{a[2]} people"
                return f"There {'were' if a[2] > 1 else 'was'} {people} in the {low(a[0])} at {clock(a[1])}."
            case "has":
                return f"{who} had the {low(a[1])} at {clock(a[2])}."
            case "weapon_at":
                return f"The {low(a[0])} was lying in the {low(a[1])} at {clock(a[2])}."
            case "handled":
                return f"{who} handled the {low(a[1])}."
            case "unseen":
                return f"{who} never saw the {low(a[1])}."
            case "motive":
                return f"{who} had a motive: {low(a[1])}."
            case "no_motive":
                return f"{who} had no motive."
            case "murder_time":
                return f"The murder happened at {clock(a[0])}."
            case "murder_weapon":
                return f"The {low(a[0])} is the murder weapon."
            case "killer":
                return "I did it." if own else f"{who} is the killer."
        return f

    def question(self, q: Question) -> str:
        label = lambda x: self.names.get(x, "").lower()                                # noqa: E731
        return QUESTIONS[q.kind].format(time=clock(q.time or 1), room=label(q.room_id),
                                        weapon=label(q.weapon_id), about=self.names.get(q.about_id, ""))

    def answer(self, a: Answer, speaker: str) -> str:
        lines = [self.fact(f, speaker) for f in a.assertions]
        lines += [f"I have heard, but can't prove: {self.fact(f, speaker)}" for f in a.opinions]
        if not lines:
            return REACTIONS.get(a.tone, "I was never there.") if a.tone != "direct" else "I was never there."
        return " ".join(lines)

    def reaction(self, response: str, new_claims: Iterable[Fact], speaker: str) -> str:
        return " ".join([REACTIONS[response], *(self.fact(f, speaker) for f in new_claims)])

    def evidence(self, e: Evidence) -> str:
        return f"{SOURCES[e.kind]}: {self.fact(e.fact)}"
