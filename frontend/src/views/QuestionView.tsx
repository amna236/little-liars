import { FileSearch, MessageCircle, ShieldAlert, Volume2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { shortName, useAction, useCase, useGame } from "../lib/game";
import { link } from "../lib/route";
import { useGuide } from "../lib/guide";
import { useNotes } from "../lib/notes";
import { hush, say, script, useTalk } from "../lib/voice";
import { lead, to12h } from "../lib/speech";
import type { Contradiction, Interaction, Question } from "../lib/types";
import { Button, Chips, Empty, Problem } from "../ui/bits";
import { FactPic, Said } from "../ui/Fact";
import { Source } from "../ui/marks";
import { useOutcome } from "../ui/Outcome";
import { Portrait } from "../ui/Portrait";
import { Spotlight } from "../ui/Spotlight";

type Kind = Question["question"];
const KINDS: { id: Kind; label: string }[] = [
  { id: "location", label: "Where were you?" }, { id: "observation", label: "Who did you see?" }, { id: "object", label: "Did you see a weapon?" },
  { id: "suspect", label: "What about someone else?" }, { id: "motive", label: "Any reason to kill?" },
];
const MOOD = { calm: "Calm", uneasy: "Uneasy", shaken: "Shaken" };

export function QuestionView({ focus }: { focus: string | null }) {
  const { id, briefing: b, info, color, name } = useGame();
  const who = info.suspects.find((s) => s.id === focus) ?? info.suspects[0];
  const log = useCase("testimonies").data ?? [];
  const mine = log.filter((i) => i.suspect_id === who.id);
  const latest = mine.at(-1);
  const talk = useTalk();
  const talking = talk?.who === who.id ? talk : null;
  // Nobody goes on talking once you have turned to someone else.
  useEffect(() => hush, [who.id]);
  return (
    <div className="room">
      <nav className="lineup" aria-label="Suspects">
        {info.suspects.map((s) => (
          <a key={s.id} href={link(id, "question", s.id)} aria-current={s.id === who.id ? "true" : undefined}>
            <Portrait id={s.id} color={color(s.id)} composure={s.composure} size={52} />
            <span><strong>{shortName(s.name)}</strong><small>{s.confessed ? "Confessed" : MOOD[s.composure]}</small></span>
          </a>
        ))}
      </nav>
      <section className="chair" aria-labelledby="who">
        <Spotlight />
        <Portrait id={who.id} color={color(who.id)} composure={who.composure} size={168} talking={!!talking} />
        <div className="chair-text">
          <h1 id="who">{who.name}</h1>
          <p className="muted">{b.suspects.find((s) => s.id === who.id)?.description}. {who.confessed ? "Has confessed" : `Seems ${MOOD[who.composure].toLowerCase()}`}.</p>
          {talking && <p className="subtitle"><span className="bars" aria-hidden="true"><i /><i /><i /></span>{talking.text}</p>}
          <div aria-live="polite">{latest ? <Exchange key={latest.id} item={latest} fresh replay={() => say(who.id, script(latest, who.id, name, b.times))} /> : <p className="spoken">Well? Ask your questions.</p>}</div>
        </div>
      </section>
      <Desk key={who.id} who={who.id} first={shortName(who.name)} />
      <section className="transcript" aria-labelledby="log-title">
        <h2 id="log-title">Transcript</h2>
        {mine.length < 2 ? <Empty>Earlier answers from {shortName(who.name)} will be kept here.</Empty>
          : <ol>{mine.slice(0, -1).reverse().map((i) => <li key={i.id}><Exchange item={i} /></li>)}</ol>}
      </section>
    </div>
  );
}

function Exchange({ item, fresh = false, replay }: { item: Interaction; fresh?: boolean; replay?: () => void }) {
  const words = lead(item.answer, item.claims.length);
  const [sure, heard] = (["assertion", "belief"] as const).map((m) => item.claims.filter((c) => c.modality === m).map((c) => c.fact));
  return (
    <motion.div className={`exchange${fresh ? " is-fresh" : ""}`} initial={fresh ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <p className="asked">{to12h(item.prompt)}{replay && <button type="button" className="replay" aria-label="Hear the answer again" onClick={replay}><Volume2 size={18} aria-hidden="true" /></button>}</p>
      {words && <p className="spoken">{words}</p>}
      {sure.length > 0 && <Said facts={sure} />}
      {heard.length > 0 && <><p className="asked">Heard, but can't prove:</p><Said facts={heard} /></>}
      {item.claims.some((c) => c.status === "withdrawn") && <p className="taken-back">Some of this was later taken back.</p>}
    </motion.div>
  );
}

function Desk({ who, first }: { who: string; first: string }) {
  const { closed } = useGame();
  const conflicts = (useCase("contradictions").data ?? []);
  const claims = (useCase("testimonies").data ?? []).flatMap((i) => i.claims);
  const theirs = new Set(claims.filter((c) => c.speaker_id === who).map((c) => c.id));
  const against = conflicts.filter((c) => c.claim_ids.some((x) => theirs.has(x)));
  const [mode, setMode] = useState<"ask" | "show" | "confront">("ask");
  const { hint } = useGuide();
  const mineToDo = hint?.who === who ? hint : null;
  const wanted = mineToDo && (mineToDo.confront ? "confront" : "ask");
  if (closed) return <section className="desk"><Empty>The case is closed. You can still read what was said.</Empty></section>;
  const tabs = [{ id: "ask", label: "Ask", icon: MessageCircle }, { id: "show", label: "Show evidence", icon: FileSearch }, { id: "confront", label: `Confront${against.length ? ` (${against.length})` : ""}`, icon: ShieldAlert }] as const;
  return (
    <section className="desk" aria-label={`Question ${first}`}>
      <div className="modes" role="group" aria-label="What to do">
        {tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={wanted === id && mode !== id ? "is-hinted" : undefined} aria-pressed={mode === id} onClick={() => setMode(id)}><Icon size={18} aria-hidden="true" />{label}</button>)}
      </div>
      {mode === "ask" && <Ask who={who} />}
      {mode === "show" && <Show who={who} first={first} />}
      {mode === "confront" && <Confront who={who} first={first} against={against} />}
    </section>
  );
}

function Ask({ who }: { who: string }) {
  const { briefing: b, color, name } = useGame();
  const ask = useAction(api.ask, (r) => say(who, script(r.interaction, who, name, b.times)));
  const { hint } = useGuide();
  const notes = useNotes();
  const goal = hint?.who === who && hint.kind ? hint : null;
  const [kind, setKind] = useState<Kind>(goal?.kind ?? "location");
  // Open the right kind of question when the guide moves on.
  useEffect(() => { if (goal?.kind) setKind(goal.kind); }, [goal?.kind]);
  const send = (q: Question) => ask.mutate([who, q]);
  const picked = ask.variables?.[1];
  const busy = ask.isPending;
  const chosen = busy && picked && picked.question === kind ? Object.values(picked)[1] ?? null : null;
  return (
    <div className="ask" aria-busy={busy}>
      <Chips legend="Question" options={KINDS} value={kind} onChange={(k) => { setKind(k); if (k === "motive") send({ question: "motive" }); }} />
      {kind === "location" && <Chips legend="At what time?" hint={goal?.kind === "location" ? goal.value as number : undefined} done={(t) => !!notes?.asked(who, `Where were you at ${b.times[t - 1].label}?`)} value={chosen as number | null} options={b.times.map((t) => ({ id: t.time, label: t.label }))} onChange={(time) => send({ question: "location", time })} />}
      {kind === "observation" && <Chips legend="In which room?" hint={goal?.kind === "observation" ? goal.value as string : undefined} done={(x) => !!notes?.asked(who, `Who did you see in the ${name(x).toLowerCase()}?`)} value={chosen as string | null} options={b.rooms.map((r) => ({ id: r.id, label: r.name }))} onChange={(room_id) => send({ question: "observation", room_id })} />}
      {kind === "object" && <Chips legend="Which one?" done={(x) => !!notes?.asked(who, `Did you see the ${name(x).toLowerCase()}?`)} value={chosen as string | null} options={b.weapons.map((w) => ({ id: w.id, label: w.name }))} onChange={(weapon_id) => send({ question: "object", weapon_id })} />}
      {kind === "suspect" && <Chips legend="Who?" value={chosen as string | null} options={[...b.suspects.filter((s) => s.id !== who), b.victim].map((s) => ({ id: s.id, label: s.name, color: color(s.id) }))} onChange={(about_id) => send({ question: "suspect", about_id })} />}
      <Problem error={ask.error} />
    </div>
  );
}

function Show({ who, first }: { who: string; first: string }) {
  const { id } = useGame();
  const evidence = useCase("evidence").data ?? [];
  const { name, briefing } = useGame();
  const present = useAction(api.present, (r) => say(who, script(r.interaction, who, name, briefing.times)));
  if (!evidence.length) return <Empty><span>You have nothing to show yet. <a href={link(id, "house")}>Search the house</a> first.</span></Empty>;
  return (
    <div>
      <p className="muted">Once {first} has seen it, they know that you have it.</p>
      <ul className="exhibits">
        {evidence.map((e) => <li key={e.id}><button type="button" className="exhibit" disabled={present.isPending} onClick={() => present.mutate([who, e.id])}><Source kind={e.kind} /><FactPic fact={e.fact} /></button></li>)}
      </ul>
      <Problem error={present.error} />
    </div>
  );
}

function Confront({ who, first, against }: { who: string; first: string; against: Contradiction[] }) {
  const evidence = useCase("evidence").data ?? [];
  const { hint } = useGuide();
  const show = useOutcome();
  const [picked, setPicked] = useState<string[]>([]);
  const confront = useAction(api.confront, (r) => { setPicked([]); show(r); });
  const run = (what: { contradiction_id?: string; evidence_ids?: string[] }) => confront.mutate([who, what]);
  return (
    <div className="confront">
      {against.length === 0 ? <Empty>Nothing {first} has said is contradicted yet. Ask more, or search for evidence.</Empty> : (
        <ul className="against">
          {against.map((c) => (
            <li key={c.id}>
              <div>{c.facts.map((f) => <FactPic key={f.text} fact={f} />)}<small>{c.strength === "physical" ? "Backed by physical evidence" : "One statement against another"}</small></div>
              <Button look="danger" className={hint?.confront === c.id ? "is-hinted" : ""} busy={confront.isPending && confront.variables[1].contradiction_id === c.id} disabled={confront.isPending} onClick={() => run({ contradiction_id: c.id })}>Confront {first}</Button>
            </li>
          ))}
        </ul>
      )}
      {evidence.length > 0 && (
        <details>
          <summary>Press {first} with evidence instead</summary>
          <fieldset><legend className="sr">Evidence to use</legend>
            {evidence.map((e) => <label key={e.id} className="check"><input type="checkbox" checked={picked.includes(e.id)} onChange={() => setPicked(picked.includes(e.id) ? picked.filter((x) => x !== e.id) : [...picked, e.id])} /><FactPic fact={e.fact} /></label>)}
          </fieldset>
          <Button look="danger" disabled={!picked.length || confront.isPending} busy={confront.isPending && !!confront.variables[1].evidence_ids} onClick={() => run({ evidence_ids: picked })}>Confront {first} with this</Button>
        </details>
      )}
      <Problem error={confront.error} />
    </div>
  );
}
