"""Measure Little Liars: python -m scripts.evaluate [--cases 100] [--plays 24]

Correctness runs in parallel; timings are then taken serially on an idle machine.
"""
import argparse
import json
import os
import statistics as st
import time
import warnings
from collections import Counter
from concurrent.futures import ProcessPoolExecutor

os.environ.setdefault("LITTLE_LIARS_LOG_LEVEL", "WARNING")
warnings.filterwarnings("ignore")
from app.core.config import BACKEND_DIR, Settings                                     # noqa: E402
from app.core.exceptions import CaseGenerationError                                   # noqa: E402
from app.reasoning.case_generator.clues import essential_clues                        # noqa: E402
from app.reasoning.case_generator.generator import generate_case                      # noqa: E402
from app.reasoning.detective_assistant.theory import DetectiveTheory                  # noqa: E402

LEVELS = ("easy", "medium", "hard")


def check_case(job):
    level, seed = job
    try:
        case, minds = generate_case(level, seed)
    except CaseGenerationError:
        return {"generated": False}
    culprits = DetectiveTheory(case.public, essential_clues(case.evidence, minds)).culprits()
    return {"generated": True, "unique": culprits == [case.truth.killer], "level": level,
            "killer": case.public.suspect_ids.index(case.truth.killer), "time": case.truth.murder_time,
            "room": case.public.murder_room}


def play_case(job):
    from fastapi.testclient import TestClient

    from app.main import create_app
    with TestClient(create_app(Settings(debug=True, log_level="ERROR"))) as client:
        return _play(client, *job)


def _play(client, level, seed):
    from scripts.simulate import Player
    p = Player(client, level, seed)
    p.interrogate_everyone()
    p.search_everywhere()
    contradictions = p.get("contradictions")["contradictions"]
    base = f"/api/cases/{p.case_id}/debug"
    killer = client.get(f"{base}/solution").json()["truth"]["killer"]
    unique_before = p.get("deductions")["best_explanation"] == [killer]
    p.confront_all()
    confessed = client.get(f"{base}/npcs/{killer}").json()["confessed"]
    _, result = p.accuse_best()
    return {"solved": result["verdict"] == "solved" and result["proven_by_your_clues"],
            "solved_before_confronting": unique_before, "confessed": confessed,
            "contradictions": len(contradictions), "responses": dict(p.responses), "timings": p.timings}


def summary(values):
    values = sorted(values)
    return {"n": len(values), "mean_ms": round(1000 * st.mean(values)),
            "p95_ms": round(1000 * values[int(0.95 * (len(values) - 1))]), "max_ms": round(1000 * values[-1])}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", type=int, default=100)
    parser.add_argument("--plays", type=int, default=24)
    args = parser.parse_args()
    with ProcessPoolExecutor(min(8, max(1, (os.cpu_count() or 2) // 2))) as pool:
        cases = list(pool.map(check_case, [(LEVELS[i % 3], 1000 + i) for i in range(args.cases)]))
        plays = list(pool.map(play_case, [(LEVELS[i % 3], 5000 + i) for i in range(args.plays)]))
    made = [c for c in cases if c["generated"]]
    responses = Counter()
    for p in plays:
        responses.update(p["responses"])

    generation, requests = {}, {}
    for level in LEVELS:
        times = []
        for seed in range(9000, 9010):
            started = time.perf_counter()
            generate_case(level, seed)
            times.append(time.perf_counter() - started)
        generation[level] = summary(times)
    for seed, level in enumerate(LEVELS, 9100):
        for name, seconds in play_case((level, seed))["timings"]:
            if name != "generate" and len(name) < 20:
                requests.setdefault(name, []).append(seconds)
    report = {
        "generation": {"requested": len(cases), "generated": len(made), "unique": sum(c["unique"] for c in made)},
        "spread": {k: dict(sorted(Counter(c[k] for c in made).items())) for k in ("killer", "time", "room")},
        "playthroughs": {"played": len(plays), "solved_and_proven": sum(p["solved"] for p in plays),
                         "best_explanation_right_before_confronting": sum(p["solved_before_confronting"] for p in plays),
                         "killer_confessed": sum(p["confessed"] for p in plays),
                         "without_contradictions": sum(p["contradictions"] == 0 for p in plays),
                         "responses": dict(responses)},
        "generation_time": generation, "request_time": {k: summary(v) for k, v in sorted(requests.items())}}
    (BACKEND_DIR / "docs" / "evaluation.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
