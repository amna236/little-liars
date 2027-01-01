import { Lightbulb } from "lucide-react";
import { useCase, useGame } from "../lib/game";
import { useStored } from "../lib/storage";
import type { FactView } from "../lib/types";
import { Button, Empty, Loading, Problem } from "../ui/bits";
import { FactPic } from "../ui/Fact";
import { Portrait } from "../ui/Portrait";

const KEY = new Set(["killer", "murder_time", "murder_weapon", "handled"]);

/** Spoils as little as possible: theories stay sealed until the player asks for them. */
export function AssistantView() {
  const { id, info } = useGame();
  const [stamp, setStamp] = useStored(`consult:${id}`, "");
  const [count, setCount] = useStored(`consults:${id}`, 0);
  const p = info.progress;
  const now = `${p.questions_asked}-${p.confrontations}-${p.rooms_searched.length}`;
  const open = stamp === now || info.status !== "open";
  return (
    <div className="assistant">
      <h1>The assistant</h1>
      {open ? <Report /> : (
        <div className="sealed">
          <Lightbulb size={30} aria-hidden="true" />
          <p>Your assistant works only from what you have found, and can tell you what is proven, what is still open, and who the clues point to. On a well-worked case that can give the answer away.</p>
          <Button look="main" onClick={() => { setStamp(now); setCount(count + 1); }}>{count ? "Ask again with the new clues" : "Ask for their view"}</Button>
          <p className="muted">{count ? `Asked ${count} ${count === 1 ? "time" : "times"} so far. ` : ""}Your verdict will say how often you asked.</p>
        </div>
      )}
    </div>
  );
}

function Report() {
  const { name, color, briefing } = useGame();
  const { data: d, error } = useCase("deductions");
  const evidence = useCase("evidence").data ?? [];
  const claims = (useCase("testimonies").data ?? []).flatMap((i) => i.claims);
  if (error) return <Problem error={error} />;
  if (!d) return <Loading what="Working through every possibility" />;
  const clue = (x: string) => evidence.find((e) => e.id === x)?.text ?? (() => { const c = claims.find((k) => k.id === x); return c ? `${name(c.speaker_id)} said: ${c.fact.text}` : x; })();
  const key = d.proven.filter((f) => KEY.has(f.predicate));
  const whereabouts = d.proven.filter((f) => f.predicate === "at");
  const total = Math.max(1, ...d.explanations.map((x) => x.explained_clue_ids.length));
  const open = d.ambiguous.filter((u) => !u.question.startsWith("Where was"));
  return (
    <div className="report">
      <section>
        <h2>{d.best_explanation.length === 1 ? `The clues point to ${name(d.best_explanation[0])}` : "No single best suspect yet"}</h2>
        <ul className="theories">
          {d.explanations.map((x) => (
            <li key={x.suspect_id} className={x.possible ? "" : "is-out"}>
              <Portrait id={x.suspect_id} color={color(x.suspect_id)} size={56} />
              <div>
                <h3>{name(x.suspect_id)}</h3>
                {x.possible ? (
                  <>
                    <div className="meter" aria-hidden="true"><i style={{ width: `${(100 * x.explained_clue_ids.length) / total}%`, background: color(x.suspect_id) }} /></div>
                    <p>If guilty, explains {x.explained_clue_ids.length} clues.{x.assumptions.length ? ` You would have to assume ${x.assumptions.length} ${x.assumptions.length === 1 ? "thing" : "things"}:` : " Nothing has to be assumed."}</p>
                    <ul className="plain">{x.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
                  </>
                ) : (
                  <><p>Ruled out by:</p><ul className="plain">{x.ruled_out_by.map((c) => <li key={c}>{clue(c)}</li>)}</ul></>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2>Proven</h2>
        {key.length ? <ul className="plain">{key.map((f) => <li key={f.text}><FactPic fact={f} /></li>)}</ul> : <Empty>Nothing about the crime itself is certain yet.</Empty>}
        {whereabouts.length > 0 && <details><summary>{whereabouts.length} certain whereabouts</summary>{[...briefing.suspects, briefing.victim].map((s) => <Whereabouts key={s.id} who={s.name} facts={whereabouts.filter((f) => f.args[0] === s.id)} />)}</details>}
        <h2>Still open</h2>
        {open.length ? <dl className="open">{open.map((u) => <div key={u.question}><dt>{u.question}</dt><dd>{u.options.map((o) => o.text).join(" ")}</dd></div>)}</dl> : <Empty>No open questions about the crime.</Empty>}
      </section>
    </div>
  );
}

const Whereabouts = ({ who, facts }: { who: string; facts: FactView[] }) => (facts.length ? <><h3>{who}</h3><ul className="plain">{[...facts].sort((a, b) => Number(a.args[2]) - Number(b.args[2])).map((f) => <li key={f.text}>{f.text}</li>)}</ul></> : null);
