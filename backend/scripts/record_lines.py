"""Record ahead of time what suspects say most, so their answers begin at once. Run from backend/:

    python -m scripts.record_lines

Skips what is already recorded. Every line must match what frontend/src/lib/voice.ts asks for, word for word."""
from app.reasoning.case_generator.content import MOTIVES, PEOPLE, ROOMS, WEAPONS
from app.speech import actor
from app.speech.studio import Studio
from app.utils.narration import REACTIONS, clock


def lines(who: str) -> list[str]:
    return [
        *(f"Where was I at {clock(t)}?" for t in range(1, 11)),
        *(f"Who did I see in the {name.lower()}?" for _, name in ROOMS),
        *(f"Did I see the {name.lower()}?" for _, name in WEAPONS),
        *(f"What do I know about {name}?" for i, name, _ in PEOPLE if i != who),
        "Did I have a reason to want them dead?", "What can I tell you about this evidence?",
        "I was never there.", "I had no motive.", *(f"I had a motive: {name.lower()}." for _, name in MOTIVES),
        *(part.strip() for r in REACTIONS.values() for part in r.replace(". ", ".|").split("|")),
        "The rest is in your transcript.",
    ]


def main() -> None:
    studio = Studio()
    studio.recorded.mkdir(parents=True, exist_ok=True)
    wanted = {studio.recorded / studio.file_name(who, text): (who, text) for who in actor.CAST for text in lines(who)}
    for old in set(studio.recorded.glob("*.wav")) - set(wanted):
        old.unlink()
    todo = {f: line for f, line in wanted.items() if not f.exists()}
    print(f"{len(todo)} of {len(wanted)} lines to record")
    if todo:
        actor.start(str(studio.folder))
    for n, (f, (who, text)) in enumerate(todo.items(), 1):
        f.with_suffix(".part").write_bytes(actor.speak(who, text))
        f.with_suffix(".part").replace(f)
        if n % 50 == 0:
            print(n, flush=True)
    print("done")


if __name__ == "__main__":
    main()
