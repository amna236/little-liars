import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, ApiError } from "../lib/api";
import { shortName, useGame } from "../lib/game";
import type { NpcDebug, Weighted } from "../lib/types";
import { Button, Chips, Loading, Problem } from "../ui/bits";
import { Portrait } from "../ui/Portrait";

const TRUST = ["Assumed", "Own claim", "Heard from a witness", "Physical evidence"];

export function MindView() {
  const { briefing: b, color } = useGame();
  const [who, setWho] = useState(b.suspects[0].id);
  const [seen, setSeen] = useState(false);
  if (!seen) return (
    <div className="sealed">
      <h1>Look inside their minds</h1>
      <p>This shows what each suspect really knows, what they are hiding, and the lie they have planned. It gives away the killer. It is meant for demonstrations.</p>
      <Button look="danger" onClick={() => setSeen(true)}>Show me anyway</Button>
    </div>
  );
  return (
    <div className="mind">
      <h1>Mind panel</h1>
      <Chips legend="Whose mind?" options={b.suspects.map((s) => ({ id: s.id, label: shortName(s.name), color: color(s.id) }))} value={who} onChange={setWho} />
      <Mind who={who} />
    </div>
  );
}

function Mind({ who }: { who: string }) {
  const { id, briefing: b, name, color, info } = useGame();
  const { data: m, error } = useQuery({ queryKey: ["case", id, "mind", who], queryFn: () => api.mind(id, who) });
  if (error instanceof ApiError && error.code === "debug_disabled") return <p className="problem">The mind panel is turned off on the server. Set LITTLE_LIARS_DEBUG=true in backend/.env, restart the server, and come back.</p>;
  if (error) return <Problem error={error} />;
  if (!m) return <Loading what="Reading their mind" />;
  const suspect = info.suspects.find((s) => s.id === who)!;
  return (
    <div className="mind-grid">
      <section className="mind-card mind-who">
        <Portrait id={who} color={color(who)} composure={suspect.composure} size={110} />
        <div>
          <h2>{name(who)}</h2>
          <p>{m.is_killer ? "The killer." : "Innocent."} {m.confessed && "Has confessed."}</p>
          {m.secret && <p>Secret: {m.secret.kind} at {b.times[m.secret.time - 1].label}. {m.secret.revealed ? "Now revealed." : m.secret.strategy === "lie" ? "Lies about it." : "Refuses to talk about it."}</p>}
          <p id="pressure">Pressure {m.pressure} of {m.threshold}</p>
          <div className="meter" role="meter" aria-labelledby="pressure" aria-valuemin={0} aria-valuemax={m.threshold} aria-valuenow={Math.min(m.pressure, m.threshold)}><i style={{ width: `${Math.min(100, (100 * m.pressure) / m.threshold)}%`, background: "var(--string)" }} /></div>
        </div>
      </section>
      <section className="mind-card mind-wide">
        <h2>Truth and story</h2>
        <div className="table-scroll" tabIndex={0} role="group" aria-label="Truth and story by time">
          <table>
            <thead><tr><th scope="col">Time</th>{b.times.map((t) => <th key={t.time} scope="col">{t.label}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">Really in</th>{b.times.map((t) => <td key={t.time}>{name(m.true_route[t.time])}</td>)}</tr>
              <tr><th scope="row">Says</th>{b.times.map((t) => { const said = m.story[t.time]; return <td key={t.time} className={said !== m.true_route[t.time] ? "is-lie" : ""}>{said ? name(said) : "Won't say"}</td>; })}</tr>
            </tbody>
          </table>
        </div>
      </section>
      <section className="mind-card mind-wide">
        <h2>Current plan</h2>
        {m.plan.length ? <ol className="plan">{m.plan.map((a, i) => <PlanStep key={i} step={a} />)}</ol> : <p className="muted">No lie is planned.</p>}
      </section>
      <section className="mind-card"><h2>What they think you know</h2><Facts items={m.detective_model} none="They think you have nothing yet." /></section>
      <section className="mind-card"><h2>Beliefs</h2><Facts items={m.beliefs} none="No beliefs beyond what they know." /></section>
      <section className="mind-card">
        <h2>Knowledge</h2>
        <details><summary>{m.knowledge.length} things they saw or did</summary><ul className="plain">{m.knowledge.map((f) => <li key={f.text}>{f.text}</li>)}</ul></details>
        <h2>Reactions so far</h2>
        {m.revision_log.length ? <ol className="plain">{m.revision_log.map((l, i) => <li key={i}>{l}</li>)}</ol> : <p className="muted">Nobody has confronted them.</p>}
      </section>
    </div>
  );
}

const Facts = ({ items, none }: { items: Weighted[]; none: string }) => items.length
  ? <ul className="plain">{[...items].sort((a, b) => b.entrenchment - a.entrenchment).map((w) => <li key={w.fact.text}>{w.fact.text} <small>{TRUST[w.entrenchment]}</small></li>)}</ul>
  : <p className="muted">{none}</p>;

const PlanStep = ({ step }: { step: NpcDebug["plan"][number] }) => (
  <li><code>{step.name}</code><dl><dt>Needs</dt><dd>{step.preconditions.join(", ") || "nothing"}</dd><dt>Gives</dt><dd>{step.add.join(", ")}</dd>{step.delete.length > 0 && <><dt>Uses up</dt><dd>{step.delete.join(", ")}</dd></>}<dt>Cost</dt><dd>{step.cost}</dd></dl></li>
);
