# Little Liars

A detective game whose suspects reason. Answer Set Programming writes each case and proves it has one
culprit. Suspects know only what they saw, plan their lies, and change them when you catch them out.

![The opening film: someone steps out of the dark in the ballroom](docs/images/film.jpg)

| The evidence board shows which statements clash | Inside the killer's mind: truth, story and planned lie |
|---|---|
| ![Evidence board](docs/images/board.jpg) | ![Mind panel](docs/images/mind.jpg) |

No language model writes the dialogue. Every answer comes from logical facts.

| Technique | What it does here |
|---|---|
| Answer Set Programming (Clingo) | Writes each case and checks that the clues allow one culprit |
| Epistemic reasoning | Separates what a suspect saw from what they only assume |
| STRIPS planning | Finds the cheapest lie that fits what others could have seen |
| Minimal unsatisfiable cores | Picks out the smallest set of statements that can't all be true |
| Belief revision (AGM-inspired) | Decides what a cornered suspect takes back |
| Abduction | Ranks suspects by how well their guilt explains the clues |

In our evaluation, 100 of 100 generated cases had one culprit, and all 24 scripted playthroughs were solved.
The cases are fiction.

## Play (Windows)

You need Python 3.11 and Node.js 20.19 or newer. Double-click `play.bat`. The first run installs
everything and builds the interface; after that the game opens at http://127.0.0.1:8000.

Cases live in memory, so stopping the server loses them. **Save** downloads the open case as a file;
**Load a save** on the start screen carries on from it. The file is sealed with the key in
`backend/data/save.key`, so only a copy of the game with the same key can open it.

Each new case opens with a short film of the murder. The killer is hooded and
the weapon wrapped in cloth: the browser is told neither.
**Skip** or Esc jumps to the case file.

New players: follow the **Guide** bar under the top menu. It gives one step at a time and makes the next
button glow. **Notes** keeps each suspect's motive, weapon and alibi side by side.

Suspects answer aloud, repeating what you asked. The voices come from
[Kokoro](https://github.com/thewh1teagle/kokoro-onnx), a neural voice model that runs on your own computer, so
nothing is sent online. `play.bat` downloads it once (120 MB). Without it, the voices built into Windows stand in.
`backend/app/speech/actor.py` sets each person's voice and how the names are pronounced.

| Level | Suspects | Times in the evening | Innocent liars |
|---|---|---|---|
| Easy | 4 | 6 | 1 |
| Medium | 4 | 8 | 2 |
| Hard | 5 | 10 | 3 |

## Demonstrate the suspects' minds

Set `LITTLE_LIARS_DEBUG=true` in `backend/.env` and restart. **Minds** in the top bar then shows each
suspect's knowledge, beliefs and lie plan. It gives away the killer, so leave it off for real play.

## Develop

| Task | Folder | Command |
|---|---|---|
| Interface with live reload (server running too) | `frontend` | `npm run dev` |
| Rebuild the interface after changing it | `frontend` | `npm run build` |
| Backend tests | `backend` | `.venv\Scripts\python -m pytest` |
| Play full cases in Chrome and take screenshots (Git Bash) | `frontend` | `bash e2e/run.sh` |
| Check that every sound plays | `frontend` | `node e2e/sounds.mjs` |
| Check that every suspect speaks (game running) | `frontend` | `node e2e/voices.mjs` |
| Measure frames per second (game running) | `frontend` | `node e2e/speed.mjs http://127.0.0.1:8000` |
| Record the lines suspects say most, so answers start at once | `backend` | `.venv\Scripts\python -m scripts.record_lines` |
| Measure correctness and speed | `backend` | `.venv\Scripts\python -m scripts.evaluate` |

## What is where

- `backend/asp/`: the logic programs
- `backend/app/reasoning/`: case generator, minds, lie planner, contradictions, belief revision, assistant
- `backend/samples/`: three solved cases with explanations (spoilers)
- `backend/docs/`: architecture, API examples, evaluation data
- `frontend/src/`: React interface; `scene/` holds the 3D house

The recorded sounds are public domain; `frontend/public/sounds/README.md` credits them.

Two interface parts were adapted from 21st.dev: the
[spotlight](https://21st.dev/@ibelick/components/spotlight) and the
[draggable card](https://21st.dev/@manuarora700/components/draggable-card).
