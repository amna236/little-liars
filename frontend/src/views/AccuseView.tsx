import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Gavel, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { api } from "../lib/api";
import { useAction, useGame } from "../lib/game";
import { useNotes } from "../lib/notes";
import { play } from "../lib/sound";
import { read } from "../lib/storage";
import type { Verdict } from "../lib/types";
import { Button, Chips, Loading, Problem } from "../ui/bits";
import { Portrait } from "../ui/Portrait";

export function AccuseView() {
  const { id, briefing: b, color, closed, name } = useGame();
  const client = useQueryClient();
  const verdict = useQuery({ queryKey: ["verdict", id], queryFn: () => api.verdict(id), enabled: closed, staleTime: Infinity });
  const accuse = useAction(api.accuse, (v) => { client.setQueryData(["verdict", id], v); play(v.verdict === "solved" ? "won" : "lost"); });
  const notes = useNotes();
  const [who, setWho] = useState<string | null>(null);
  const [weapon, setWeapon] = useState<string | null>(null);
  const [motive, setMotive] = useState<string | null>(null);
  if (closed) return verdict.data ? <Result verdict={verdict.data} /> : verdict.error ? <Problem error={verdict.error} /> : <Loading what="Reading the verdict" />;
  const mine = who ? notes?.suspects.find((s) => s.id === who) : null;
  const ready = who && weapon && motive;
  return (
    <div className="accuse">
      <h1>Name the killer</h1>
      <p>You can do this once. Right or wrong, it closes the case and reveals what happened.</p>
      <fieldset className="culprits">
        <legend>Who did it?</legend>
        {b.suspects.map((s) => (
          <label key={s.id}><input type="radio" name="who" checked={who === s.id} onChange={() => setWho(s.id)} /><Portrait id={s.id} color={color(s.id)} size={92} /><strong>{s.name}</strong></label>
        ))}
      </fieldset>
      <Chips legend="With what?" options={b.weapons.map((w) => ({ id: w.id, label: w.name }))} value={weapon} onChange={setWeapon} />
      <Chips legend="Why?" options={b.motives.map((m) => ({ id: m.id, label: m.name }))} value={motive} onChange={setMotive} />
      {mine && <p className="muted">From your notes: motive, {mine.motive.text.toLowerCase()}. Alibi, {mine.alibi.text.toLowerCase()}.{notes?.weapon && ` The murder weapon was the ${name(notes.weapon).toLowerCase()}.`}</p>}
      {ready && <p className="charge">You accuse {name(who)} of killing {b.victim.name} with the {name(weapon).toLowerCase()}. Motive: {name(motive).toLowerCase()}.</p>}
      <Button look="danger" icon={Gavel} disabled={!ready} busy={accuse.isPending} onClick={() => accuse.mutate([who!, weapon!, motive!])}>Make the accusation</Button>
      <Problem error={accuse.error} />
    </div>
  );
}

function Result({ verdict: v }: { verdict: Verdict }) {
  const { id, name, color, info } = useGame();
  const won = v.verdict === "solved";
  const consults = read(`consults:${id}`, 0);
  const lines: [boolean, string][] = [
    [v.culprit_correct, `The killer was ${name(v.solution.suspect_id)}`], [v.weapon_correct, `The weapon was the ${name(v.solution.weapon_id).toLowerCase()}`],
    [v.motive_correct, `The motive was ${name(v.solution.motive_id).toLowerCase()}`], [v.proven_by_your_clues, v.proven_by_your_clues ? "Your clues proved it" : "Your clues did not prove your accusation"]];
  const p = info.progress;
  return (
    <div className={`result ${won ? "is-won" : "is-lost"}`}>
      <motion.div className="result-face" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}><Portrait id={v.solution.suspect_id} color={color(v.solution.suspect_id)} composure={won ? "shaken" : "calm"} size={200} /></motion.div>
      <div>
        <h1>{won ? "Case closed" : "The wrong person is in handcuffs"}</h1>
        <p className="dossier-lead">{v.explanation[0]}</p>
        <ul className="marks">{lines.map(([ok, text], i) => (
          <motion.li key={text} className={ok ? "is-right" : "is-wrong"} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.2 }}>{ok ? <Check size={20} aria-hidden="true" /> : <X size={20} aria-hidden="true" />}<span>{text}<span className="sr">{ok ? " (right)" : " (missed)"}</span></span></motion.li>
        ))}</ul>
        <h2>How it could be proved</h2>
        <ul className="plain">{v.explanation.slice(1).map((l) => <li key={l}>{l}</li>)}</ul>
        <p className="muted">{p.questions_asked} questions, {p.confrontations} confrontations, {p.rooms_searched.length} rooms searched. {consults ? `Asked the assistant ${consults} ${consults === 1 ? "time" : "times"}.` : "Solved without asking the assistant."}</p>
        <a className="button button-main" href="#/">Start another case</a>
      </div>
    </div>
  );
}
