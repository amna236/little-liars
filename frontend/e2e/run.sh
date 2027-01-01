#!/usr/bin/env bash
# Build once, then play every case at the same time, each group against its own private backend.
# Play only some: ONLY="play" bash e2e/run.sh   (play, phone, intro, easy, medium, hard)
cd "$(dirname "$0")/.." && npx vite build --logLevel warn "$@" || exit 1
servers=(); trap 'kill "${servers[@]}" 2>/dev/null' EXIT
group() {
  local port=$1 who=$2
  (cd ../backend && LITTLE_LIARS_DEBUG=true LITTLE_LIARS_VOICES=false LITTLE_LIARS_LOG_LEVEL=WARNING exec .venv/Scripts/python.exe -m uvicorn app.main:app --port "$port" --log-level warning) &
  servers+=($!)
  runs+=("$port $who")
}
runs=(); port=8765
for who in ${ONLY:-play phone,easy medium,hard intro}; do group $port $who; port=$((port + 1)); done
tests=()
for run in "${runs[@]}"; do
  read -r p who <<<"$run"
  (for _ in $(seq 80); do curl -sf "http://127.0.0.1:$p/api/health" >/dev/null && break; sleep .25; done; exec node e2e/play.mjs "http://127.0.0.1:$p" "$who") &
  tests+=($!)
done
failed=0; for t in "${tests[@]}"; do wait "$t" || failed=1; done
exit $failed
