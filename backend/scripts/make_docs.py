"""Write docs/API_EXAMPLES.md and samples/ from real responses: python -m scripts.make_docs"""
import json
import warnings

warnings.filterwarnings("ignore")
from fastapi.testclient import TestClient                                             # noqa: E402

from app.api.presenter import Presenter                                               # noqa: E402
from app.core.config import BACKEND_DIR, Settings                                     # noqa: E402
from app.main import create_app                                                       # noqa: E402
from app.models.game_state import GameState                                           # noqa: E402
from app.reasoning.case_generator.clues import essential_clues                        # noqa: E402
from app.reasoning.case_generator.generator import generate_case                      # noqa: E402
from app.reasoning.detective_assistant.theory import DetectiveTheory                  # noqa: E402
from app.utils.narration import Narrator                                              # noqa: E402
from scripts.simulate import Player                                                   # noqa: E402


def trim(node, limit=2):
    """Shorten long lists so the examples stay readable."""
    if isinstance(node, dict):
        return {k: trim(v, limit) for k, v in node.items()}
    if isinstance(node, list):
        short = [trim(v, limit) for v in node[:limit]]
        return short + [f"... {len(node) - limit} more"] if len(node) > limit else short
    return node[:60] + "..." if isinstance(node, str) and len(node) > 300 else node


def api_examples(client):
    out = ["# API examples", "", "Real responses from seed 9102 (hard). Long lists are cut; `... n more` is not part "
           "of the API.", "Regenerate with `python -m scripts.make_docs`.", ""]

    def show(title, method, path, body=None):
        r = client.request(method, path, json=body)
        out.extend([f"## {title}", "", f"`{method} {path.replace(p.case_id, '{case_id}')}` -> {r.status_code}", ""])
        if body is not None:
            out.extend(["Request", "```json", json.dumps(trim(body), indent=2), "```", "Response"])
        out.extend(["```json", json.dumps(trim(r.json()), indent=2), "```", ""])
        return r.json()

    p = Player(client, "hard", 9102)
    base, first = f"/api/cases/{p.case_id}", p.suspects[0]
    show("Generate a case", "POST", "/api/cases/generate", {"difficulty": "hard", "seed": 9102})
    show("Case and suspect profiles", "GET", base)
    show("Briefing", "GET", f"{base}/briefing")
    show("Interrogate", "POST", f"{base}/interrogate", {"suspect_id": first, "question": "location", "time": 3})
    p.interrogate_everyone()
    room = next(r["id"] for r in p.briefing["rooms"] if r["id"] == p.briefing["murder_room_id"])
    show("Search a room", "POST", f"{base}/evidence/search", {"room_id": room})
    p.search_everywhere()
    evidence = show("Evidence", "GET", f"{base}/evidence")["evidence"]
    show("Present evidence", "POST", f"{base}/evidence/{evidence[0]['id']}/present", {"suspect_id": first})
    show("Testimonies", "GET", f"{base}/testimonies")
    c = show("Contradictions", "GET", f"{base}/contradictions")["contradictions"][0]
    speaker = p.speakers(c)[0]
    show("Confront", "POST", f"{base}/confront", {"suspect_id": speaker, "contradiction_id": c["id"]})
    show("Timeline", "GET", f"{base}/timeline")
    best = show("Deductions", "GET", f"{base}/deductions")["best_explanation"][0]
    show("NPC debug (needs LITTLE_LIARS_DEBUG=true)", "GET", f"{base}/debug/npcs/{best}")
    save = show("Export", "GET", f"{base}/export")
    show("Import", "POST", "/api/cases/import", {**{k: save[k] for k in ("format", "version", "payload")},
                                                 "overwrite": True})
    show("Error", "POST", f"{base}/interrogate", {"suspect_id": first, "question": "location"})
    facts = [e["fact"] for e in evidence]
    weapon = next(f["args"][0] for f in facts if f["predicate"] == "murder_weapon")
    motive = next(f["args"][1] for f in facts if f["predicate"] == "motive" and f["args"][0] == best)
    show("Accuse", "POST", f"{base}/accuse", {"suspect_id": best, "weapon_id": weapon, "motive_id": motive})
    (BACKEND_DIR / "docs" / "API_EXAMPLES.md").write_text("\n".join(out), encoding="utf-8")


def samples():
    for level, seed in (("easy", 1), ("medium", 2), ("hard", 3)):
        case, minds = generate_case(level, seed)
        theory, tell = DetectiveTheory(case.public, essential_clues(case.evidence, minds)), Narrator(case.public)
        state = GameState(id="sample", case=case, minds=minds)
        killer = minds[case.truth.killer]
        data = {"SPOILER": "Contains the full solution.", "difficulty": level, "seed": seed,
                "briefing": Presenter(state).briefing().model_dump(), "truth": case.truth.model_dump(),
                "evidence": [e.model_dump() for e in case.evidence],
                "killer_first_plan": [a.name for a in killer.plan],
                "why_everyone_else_is_innocent": {s: [
                    f"{'evidence ' + c.id if c.speaker is None else c.speaker}: {tell.fact(c.fact)}"
                    for c in theory.why_not(s)] for s in case.public.suspect_ids if s != case.truth.killer}}
        (BACKEND_DIR / "samples" / f"{level}_case.json").write_text(json.dumps(data, indent=2), encoding="utf-8")


if __name__ == "__main__":
    with TestClient(create_app(Settings(debug=True, log_level="ERROR"))) as test_client:
        api_examples(test_client)
    samples()
