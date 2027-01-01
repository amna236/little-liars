# Little Liars - Phase 1 completion report

## A. Architecture

```
app/api/          routes, request and response schemas, presenter (the only exit for player data)
app/services/     game actions: questions, evidence, confrontation, accusation, deductions
app/storage/      in-memory store with one lock per case; sealed JSON saves
app/reasoning/
  solver.py               the only place Clingo runs: timeouts, consequences, minimal cores
  case_generator/         world generation, evidence choice, uniqueness check
  npc_minds/              knowledge and beliefs; answers to questions
  lie_planner/            STRIPS search, action domain, story strategy, theory of mind
  contradiction_engine/   minimal conflicts; priority-based resolution
  belief_revision/        contraction, expansion, admit / repair / deflect
  detective_assistant/    the detective's theory, proven and ambiguous facts, abduction
app/models/       facts, case, minds, claims, game state
asp/              the logic programs
```

How the layers interact:

1. The generator asks Clingo for a world, derives every mind, and lets each liar plan a first story.
2. It picks evidence, then runs a separate program that sees only discoverable clues. The case is
   kept only if exactly one suspect can be guilty.
3. Answers become claims. Claims and evidence go to the contradiction engine.
4. A confrontation runs belief revision, which calls the planner for a replacement story.
5. The assistant reasons over the same clues the player has. Its functions take only public data.

Changes to the requested structure: `asp/` is split further so that rules are shared, not copied, and
`presenter.py` was added to keep hidden state away from routes.

## B. KRR techniques

| Technique | Implementation | Extent |
|---|---|---|
| Answer Set Programming | Generation, uniqueness, consistency, deduction, abduction, observation (`asp/*.lp`) | Full |
| First-order logic | Rules with variables over a finite domain, grounded by Clingo | The ASP fragment, not a general FOL prover |
| Epistemic reasoning | `knows` / `believes` from observation; the killer models what the detective knows and what witnesses can say | Indexed predicates and one level of nesting; no modal logic |
| STRIPS planning | Uniform-cost search with preconditions, add and delete effects, costs, node and depth limits | Full; checked against Clingo before a story is accepted |
| Belief revision | Contraction by entrenchment (physical > eyewitness > own claim), expansion, replanning | AGM-inspired. Direct knowledge is never given up, so the AGM success postulate does not always hold |
| Abduction | Per suspect: maximise explained clues, then minimise assumptions | Full, by optimisation |
| Temporal reasoning | Time-indexed facts, door-by-door movement, inertia for beliefs | Discrete time only |
| Unsat cores | Clingo assumptions, shrunk with QuickXplain to a minimal set | Each reported conflict is minimal |
| Non-monotonic reasoning | Testimony is trusted by default; trust is withdrawn when evidence conflicts | Full |

### Why every case is solvable

The uniqueness check uses essential evidence plus what innocents will truthfully say. The killer's
statements and each innocent's secret moment are left out. Any further clue can only remove
suspects, and the real world always satisfies the rules, so lies cannot make a case unsolvable.

### Corrections made to the proposal

- One lie no longer makes the whole knowledge base inconsistent: claims are defaults.
- Clingo's cores are not minimal, so they are shrunk.
- The killer can destroy only undiscovered, non-essential evidence.
- Confession follows a fixed pressure threshold or the lack of any consistent story, never chance.

### Behaviour worth knowing

- **What the killer knows about you.** Suspects learn that you hold a piece of evidence only when you
  show it or ask about it. Holding evidence back and then confronting them is a real tactic.
- **Pressure.** Physical evidence adds 2 and testimony 1. Repeating a lie that still stands adds 1;
  repeating a point answered truthfully adds nothing.

## C. Results

- Automated tests: 174 run, 174 passed, 0 failed (about 40 s).
- Cases: 100 requested, 100 generated, 100 with exactly one discoverable culprit.
- Scripted playthroughs over the API: 24 of 24 solved with proof; the killer confessed in 23.

| Case generation (10 each) | Mean | Slowest |
|---|---|---|
| Easy | 162 ms | 309 ms |
| Medium | 335 ms | 936 ms |
| Hard | 623 ms | 1108 ms |

| Request | Mean | Slowest |
|---|---|---|
| Interrogate | 29 ms | 334 ms |
| Search | 188 ms | 689 ms |
| Confront | 227 ms | 918 ms |
| Deductions | 136 ms | 194 ms |

Measured one request at a time on the development laptop, running on battery.

### Known limitations

- **The assistant is strong.** A player who asks every question and searches every room is told the
  right culprit without confronting anyone (24 of 24 runs). Limiting questions or hiding the
  assistant on harder levels would raise the challenge.
- The board lists direct contradictions first. A larger one that overlaps a listed contradiction is
  held back until the simpler one is resolved, so the list is deliberately not every conflict.
- Games live in memory and are lost on restart unless exported. Run a single server process.
- There are no user accounts: anyone who has a case id can play that case.
- The five-person playtest from the proposal has not been done; it needs real players.
- A separate code review found five defects; all were fixed and have regression tests. The automated
  security and simplification reviews were not run. Security-sensitive parts were checked by hand.

## D. API

Real requests and responses for each endpoint: [API_EXAMPLES.md](API_EXAMPLES.md). Live schema: `/docs`.

| Method and path | Purpose |
|---|---|
| POST `/api/cases/generate` | New case (`difficulty`, optional `seed`) |
| POST `/api/cases/import` | Restore a save (added) |
| GET `/api/voice`, `/api/voice/line` | Suspects' voices: ready or not, and one spoken line (added) |
| GET `/api/cases/{id}` | Suspects, status, progress |
| GET `/api/cases/{id}/briefing` | Opening information |
| GET `/api/cases/{id}/export` | Sealed save (added) |
| POST `/api/cases/{id}/interrogate` | One structured question |
| GET `/api/cases/{id}/testimonies` | All exchanges |
| GET `/api/cases/{id}/evidence` | Evidence found |
| POST `/api/cases/{id}/evidence/search` | Search a room (added) |
| POST `/api/cases/{id}/evidence/{eid}/present` | Show evidence to a suspect |
| GET `/api/cases/{id}/contradictions` | Minimal conflicts |
| POST `/api/cases/{id}/confront` | Trigger belief revision |
| GET `/api/cases/{id}/timeline` | Claimed and proven whereabouts |
| GET `/api/cases/{id}/deductions` | Proven, ambiguous, best explanation |
| POST `/api/cases/{id}/accuse` | One final accusation |
| GET `/api/cases/{id}/accusation` | The verdict again, once the case is closed; 404 before that |
| GET `/api/cases/{id}/debug/npcs/{sid}` | A suspect's mind (debug only) |
| GET `/api/cases/{id}/debug/solution` | Ground truth (debug only, added) |

## E. Running it

See the [README](../README.md).

## F. Frontend contract

- Every fact has `predicate`, `args` and ready-to-show `text`.
- Ids are stable within a case: `C..` claims, `E..` evidence, `I..` interactions, `X..` contradictions.
- For red strings: a contradiction's `claim_ids` and `evidence_ids` are the cards to connect.
- `new_contradictions` in a reply tells the board what to animate.
- `composure` (`calm`, `uneasy`, `shaken`) is the public hint of pressure.
- Errors always look like `{"error": {"code", "message", "details"}}`.
- Allowed browser origins are set with `LITTLE_LIARS_CORS_ORIGINS` (default `http://localhost:5173`).
