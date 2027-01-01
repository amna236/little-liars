import json
import threading

import pytest

from scripts.simulate import Player

HIDDEN_KEYS = {"essential", "destroyed", "discovered", "is_killer", "pressure", "threshold", "knowledge",
               "beliefs", "detective_model", "secret", "story", "plan", "truth", "seed", "hidden_times", "reason"}


def keys(node):
    if isinstance(node, dict):
        return set(node) | {k for v in node.values() for k in keys(v)}
    return {k for v in node for k in keys(v)} if isinstance(node, list) else set()


@pytest.mark.parametrize("difficulty,seed", [("easy", 1), ("medium", 4), ("hard", 6)])
def test_complete_investigation(client, difficulty, seed):
    p = Player(client, difficulty, seed)
    assert len(p.suspects) == (5 if difficulty == "hard" else 4)
    p.interrogate_everyone()
    assert p.search_everywhere()
    report = p.get("contradictions")
    assert report["contradictory"]
    for c in report["contradictions"]:
        assert c["claim_ids"] and len(c["facts"]) >= 2 and c["explanation"]
        assert (c["strength"] == "physical") == bool(c["evidence_ids"])
    p.confront_all()
    assert p.responses
    killer = client.get(f"/api/cases/{p.case_id}/debug/solution").json()["truth"]["killer"]
    deductions, result = p.accuse_best()
    assert deductions["best_explanation"] == [killer]
    assert result["verdict"] == "solved" and result["proven_by_your_clues"]
    assert result["culprit_correct"] and result["weapon_correct"] and result["motive_correct"]
    late = client.post(f"/api/cases/{p.case_id}/evidence/search", json={"room_id": p.briefing["rooms"][0]["id"]})
    assert late.status_code == 409


def test_revision_is_visible_in_the_mind_and_on_the_board(client):
    p = Player(client, "hard", 6)
    p.interrogate_everyone()
    p.search_everywhere()
    c = p.get("contradictions")["contradictions"][0]
    suspect = p.speakers(c)[0]
    before = client.get(f"/api/cases/{p.case_id}/debug/npcs/{suspect}").json()
    result = p.post("confront", suspect_id=suspect, contradiction_id=c["id"])
    after = client.get(f"/api/cases/{p.case_id}/debug/npcs/{suspect}").json()
    assert after["pressure"] > before["pressure"] and len(after["revision_log"]) == 1
    if result["withdrawn_claim_ids"]:
        assert c["id"] not in [x["id"] for x in p.get("contradictions")["contradictions"]]


def test_player_responses_never_carry_hidden_information(player_client, client):
    """Compare everything a player sees with the ground truth of the same seed."""
    p = Player(player_client, "medium", 21)
    twin = Player(client, "medium", 21)
    truth = client.get(f"/api/cases/{twin.case_id}/debug/solution").json()
    seen = [p.briefing]
    for path in ("", "briefing", "evidence", "testimonies", "contradictions", "timeline", "deductions"):
        seen.append(p.get(path) if path else p.call("GET", f"/api/cases/{p.case_id}"))
    seen.append(p.post("interrogate", suspect_id=truth["truth"]["killer"], question="motive"))
    assert not HIDDEN_KEYS & {k for s in seen for k in keys(s)}
    assert seen[3] == {"evidence": []}
    assert not any("murder_weapon_id" in keys(s) for s in seen)
    # Open possibilities ("X is the killer") are fine; stating one as fact is not.
    assert not {"killer", "murder_time", "murder_weapon"} & {f["predicate"] for f in seen[7]["proven"]}
    text = json.dumps(seen[:7])
    assert not any(f"{s['name']} is the killer" in text for s in p.briefing["suspects"])
    assert "murder happened at" not in text and "is the murder weapon" not in text
    save = p.get("export")
    assert truth["truth"]["killer"] not in save["payload"] and set(save) == {"format", "version", "case_id", "payload"}


def test_deductions_do_not_depend_on_hidden_truth(client):
    p = Player(client, "easy", 3)
    d = p.get("deductions")
    assert sorted(d["best_explanation"]) == sorted(p.suspects)


def test_undiscovered_evidence_looks_nonexistent(player_client):
    p = Player(player_client, "easy", 1)
    url = f"/api/cases/{p.case_id}/evidence/{{}}/present"
    real, fake = (player_client.post(url.format(e), json={"suspect_id": p.suspects[0]}) for e in ("E01", "E99"))
    assert real.status_code == fake.status_code == 404 and real.json() == fake.json()


def test_debug_is_off_by_default(player_client):
    p = Player(player_client, "easy", 1)
    for path in (f"npcs/{p.suspects[0]}", "solution"):
        r = player_client.get(f"/api/cases/{p.case_id}/debug/{path}")
        assert r.status_code == 403 and r.json()["error"]["code"] == "debug_disabled"


@pytest.mark.parametrize("path,body,status", [
    ("interrogate", {"suspect_id": "nobody", "question": "motive"}, 422),
    ("interrogate", {"suspect_id": "$0", "question": "location"}, 422),
    ("interrogate", {"suspect_id": "$0", "question": "location", "time": 99}, 422),
    ("interrogate", {"suspect_id": "$0", "question": "suspect", "about_id": "$0"}, 422),
    ("interrogate", {"suspect_id": "$0", "question": "motive", "room_id": "library"}, 422),
    ("interrogate", {"suspect_id": "$0", "question": "object", "weapon_id": "x). killer(a"}, 422),
    ("evidence/search", {"room_id": "nowhere"}, 422),
    ("confront", {"suspect_id": "$0"}, 422),
    ("confront", {"suspect_id": "$0", "contradiction_id": "Xnope"}, 404),
    ("confront", {"suspect_id": "$0", "claim_ids": ["C999"]}, 404),
    ("accuse", {"suspect_id": "$0", "weapon_id": "spoon", "motive_id": "money"}, 422)])
def test_bad_requests_get_consistent_errors(player_client, path, body, status):
    p = Player(player_client, "easy", 1)
    body = {k: p.suspects[0] if v == "$0" else v for k, v in body.items()}
    r = player_client.post(f"/api/cases/{p.case_id}/{path}", json=body)
    assert r.status_code == status and set(r.json()["error"]) == {"code", "message", "details"}
    assert player_client.get("/api/cases/missing").status_code == 404


def test_no_result_before_an_accusation(player_client):
    p = Player(player_client, "easy", 1)
    assert player_client.get(f"/api/cases/{p.case_id}/accusation").status_code == 404


def test_wrong_accusation_closes_the_case(client):
    p = Player(client, "easy", 1)
    truth = client.get(f"/api/cases/{p.case_id}/debug/solution").json()["truth"]
    wrong = next(s for s in p.suspects if s != truth["killer"])
    r = p.post("accuse", suspect_id=wrong, weapon_id=truth["murder_weapon"], motive_id=truth["killer_motive"])
    assert r["verdict"] == "failed" and not r["proven_by_your_clues"]
    assert p.get("accusation") == r
    assert r["solution"]["suspect_id"] == truth["killer"]


def test_export_import_round_trip(client):
    p = Player(client, "medium", 4)
    p.interrogate_everyone()
    save, before = p.get("export"), p.get("testimonies")
    body = {k: save[k] for k in ("format", "version", "payload")}
    assert client.post("/api/cases/import", json=body).status_code == 409
    p.search_everywhere()
    assert client.post("/api/cases/import", json={**body, "overwrite": True}).status_code == 201
    assert p.get("testimonies") == before and p.get("evidence") == {"evidence": []}
    broken = {**body, "payload": body["payload"][:-9] + "AAAAAAAA=", "overwrite": True}
    assert client.post("/api/cases/import", json=broken).status_code == 422


def test_simultaneous_investigations_stay_isolated(client):
    """Eight games in parallel give the same answers as the same games alone."""
    def transcript(p):
        return [(i["prompt"], i["answer"]) for i in p.get("testimonies")["interactions"]]

    games, errors = {}, []

    def play(i, seed):
        try:
            p = Player(client, "easy", seed)
            for s in p.suspects:
                for t in range(1, 5):
                    p.post("interrogate", suspect_id=s, question="location", time=t)
            games[i] = (seed, p.case_id, transcript(p))
        except Exception as e:                                          # noqa: BLE001
            errors.append(e)

    threads = [threading.Thread(target=play, args=(i, i % 4)) for i in range(8)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert not errors and len({g[1] for g in games.values()}) == 8
    for i in range(4):
        assert games[i][2] == games[i + 4][2] and len(games[i][2]) == 16


def test_parallel_questions_in_one_case_are_not_lost(client):
    p = Player(client, "easy", 2)
    threads = [threading.Thread(target=p.post, args=("interrogate",), kwargs={
        "suspect_id": s, "question": "location", "time": t}) for s in p.suspects for t in range(1, 6)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    log = p.get("testimonies")["interactions"]
    assert len(log) == len({i["id"] for i in log}) == 20


def test_failed_action_changes_nothing(client):
    p = Player(client, "easy", 2)
    before = p.call("GET", f"/api/cases/{p.case_id}")
    client.post(f"/api/cases/{p.case_id}/confront", json={"suspect_id": p.suspects[0], "contradiction_id": "X0"})
    assert p.call("GET", f"/api/cases/{p.case_id}") == before


def test_openapi_lists_every_required_endpoint(client):
    paths = client.get("/openapi.json").json()["paths"]
    base = "/api/cases/{case_id}"
    for path in ("", "/briefing", "/interrogate", "/testimonies", "/evidence", "/evidence/{evidence_id}/present",
                 "/contradictions", "/confront", "/timeline", "/deductions", "/accuse", "/debug/npcs/{suspect_id}"):
        assert base + path in paths
    assert "/api/cases/generate" in paths and client.get("/docs").status_code == 200


def test_import_waits_for_an_edit_in_progress(client):
    p = Player(client, "easy", 2)
    store = client.app.state.games.store
    saved = store.snapshot(p.case_id).model_copy(deep=True)
    with store.edit(p.case_id) as draft:
        importer = threading.Thread(target=store.add, args=(saved, True))
        importer.start()
        draft.searched_rooms.append("library")
    importer.join()
    assert store.snapshot(p.case_id) is saved


@pytest.mark.parametrize("seed", range(300, 306))
def test_no_reply_repeats_a_withdrawn_lie(client, seed):
    p = Player(client, ("easy", "medium", "hard")[seed % 3], seed)
    p.interrogate_everyone()
    p.search_everywhere()
    p.confront_all()
    for i in p.get("testimonies")["interactions"]:
        if i["kind"] == "confrontation":
            now = {c["fact"]["text"] for c in i["claims"]}
            gone = {c["fact"]["text"] for j in p.get("testimonies")["interactions"] if j["id"] < i["id"]
                    and j["suspect_id"] == i["suspect_id"] for c in j["claims"] if c["status"] == "withdrawn"}
            assert not now & gone
