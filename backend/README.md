# Little Liars - backend

A detective game where suspects have minds. Cases are generated and verified with Answer Set
Programming; suspects know only what they saw, plan their lies, and revise them when cornered.
No LLM and no scripted dialogue. To play, see the [project README](../README.md).

## Run (Windows PowerShell, from `backend/`, Python 3.11)

```powershell
py -3.11 -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
copy .env.example .env
.venv\Scripts\python -m uvicorn app.main:app --env-file .env
```

Swagger: http://127.0.0.1:8000/docs. If `../frontend/dist` exists, the game itself is served at `/`.

Set `LITTLE_LIARS_DEBUG=true` in `.env` to open the NPC mind and solution endpoints. Players must
never have this on. Exported saves are sealed with `data/save.key`; if that file is lost, old saves
cannot be opened.

## Test and measure

```powershell
.venv\Scripts\python -m pytest
.venv\Scripts\python -m scripts.evaluate      # 100 cases, 24 playthroughs, timings
.venv\Scripts\python -m scripts.make_docs     # refresh API examples and samples
```

Generate a case by hand:

```powershell
Invoke-RestMethod -Method Post http://127.0.0.1:8000/api/cases/generate -ContentType application/json -Body '{"difficulty":"easy"}'
```

## Documents

- [Completion report](docs/PHASE1_REPORT.md): architecture, KRR techniques, results, limits
- [API examples](docs/API_EXAMPLES.md): real requests and responses for every endpoint
- [Evaluation data](docs/evaluation.json)
- `samples/`: three solved cases (spoilers)
