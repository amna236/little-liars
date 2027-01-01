"""A thorough scripted detective that plays through the HTTP API.

Used by the tests and by scripts/evaluate.py. It only uses player endpoints.
"""
import time
from collections import Counter


class Player:
    def __init__(self, client, difficulty="medium", seed=None):
        self.client, self.timings, self.responses = client, [], Counter()
        self.case_id = self.call("POST", "/api/cases/generate", {"difficulty": difficulty, "seed": seed})["case_id"]
        self.briefing = self.get("briefing")
        self.suspects = [s["id"] for s in self.briefing["suspects"]]

    def call(self, method, url, body=None):
        started = time.perf_counter()
        response = self.client.request(method, url, json=body)
        self.timings.append((url.split("/")[-1], time.perf_counter() - started))
        assert response.status_code < 300, f"{method} {url} -> {response.status_code} {response.text}"
        return response.json()

    def get(self, path):
        return self.call("GET", f"/api/cases/{self.case_id}/{path}")

    def post(self, path, **body):
        return self.call("POST", f"/api/cases/{self.case_id}/{path}", body)

    def interrogate_everyone(self):
        for s in self.suspects:
            for t in self.briefing["times"]:
                self.post("interrogate", suspect_id=s, question="location", time=t["time"])
            for r in self.briefing["rooms"]:
                self.post("interrogate", suspect_id=s, question="observation", room_id=r["id"])
            for w in self.briefing["weapons"]:
                self.post("interrogate", suspect_id=s, question="object", weapon_id=w["id"])
            for o in self.suspects:
                if o != s:
                    self.post("interrogate", suspect_id=s, question="suspect", about_id=o)
            self.post("interrogate", suspect_id=s, question="motive")

    def search_everywhere(self):
        return [e for r in self.briefing["rooms"] for e in self.post("evidence/search", room_id=r["id"])["found"]]

    def confront_all(self, limit=30):
        """Confront speakers with contradictions, physical ones first, until none is new."""
        used = set()
        for _ in range(limit):
            options = [(c, s) for c in self.get("contradictions")["contradictions"]
                       for s in self.speakers(c) if (c["id"], s) not in used]
            if not options:
                break
            c, s = options[0]
            used.add((c["id"], s))
            self.responses[self.post("confront", suspect_id=s, contradiction_id=c["id"])["response"]] += 1

    def speakers(self, contradiction):
        log = self.get("testimonies")["interactions"]
        wanted = set(contradiction["claim_ids"])
        return sorted({c["speaker_id"] for i in log for c in i["claims"] if c["id"] in wanted})

    def accuse_best(self):
        deductions = self.get("deductions")
        found = [e["fact"] for e in self.get("evidence")["evidence"]]
        best = deductions["best_explanation"][0]
        weapon = next(f["args"][0] for f in found if f["predicate"] == "murder_weapon")
        motive = next((f["args"][1] for f in found if f["predicate"] == "motive" and f["args"][0] == best),
                      self.briefing["motives"][0]["id"])
        return deductions, self.post("accuse", suspect_id=best, weapon_id=weapon, motive_id=motive)
