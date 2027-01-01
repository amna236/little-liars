import { CircleHelp, Clock3, MapPin, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { useGame } from "../lib/game";
import { useNotes, type Check, type SuspectNotes } from "../lib/notes";
import { link } from "../lib/route";
import { useStored } from "../lib/storage";
import { Loading } from "../ui/bits";
import { ROOMS, roomColor, thingIcon } from "../ui/marks";
import { Portrait } from "../ui/Portrait";

const STATE: Record<Check["state"], [LucideIcon, string]> = {
  points: [TriangleAlert, "Suspicious"], for: [ShieldCheck, "In their favour"], weak: [CircleHelp, "Unproven"], unknown: [CircleHelp, "Unknown"],
};
const STAMPS = ["Suspect", "Not sure", "Cleared"] as const;

/** Everything worth remembering on one page: when, where, with what, and three checks for each suspect. */
export function NotesView() {
  const { briefing: b, name, id } = useGame();
  const notes = useNotes();
  if (!notes) return <Loading what="Opening your notes" />;
  const { time, weapon, suspects } = notes;
  const full = suspects.filter((s) => s.score === 3);
  return (
    <div className="notes">
      <h1>Your notes</h1>
      <ul className="crime">
        <Known icon={Clock3} label="When" value={time ? b.times[time - 1].label : null} todo={<a href={link(id, "house", b.murder_room_id)}>Search the murder room</a>} />
        <Known icon={ROOMS[b.murder_room_id]?.[0] ?? MapPin} label="Where" value={name(b.murder_room_id)} color={roomColor(b.murder_room_id)} />
        <Known icon={weapon ? thingIcon(weapon) : CircleHelp} label="With what" value={weapon ? name(weapon) : null} todo={<a href={link(id, "house", b.murder_room_id)}>Search the murder room</a>} />
      </ul>
      <p className="formula"><strong>Motive</strong> + <strong>touched the weapon</strong> + <strong>no alibi</strong> = the killer.{full.length === 1 && <em> Only {name(full[0].id)} has all three.</em>}</p>
      <ul className="files">{suspects.map((s, i) => <File key={s.id} notes={s} index={i} />)}</ul>
    </div>
  );
}

const Known = ({ icon: Icon, label, value, todo, color }: { icon: LucideIcon; label: string; value: string | null; todo?: ReactNode; color?: string }) => (
  <li className={value ? "" : "is-missing"}><Icon size={34} color={value ? color ?? "var(--lamp)" : undefined} aria-hidden="true" /><div><small>{label}</small><strong>{value ?? todo}</strong></div></li>
);

function File({ notes: n, index }: { notes: SuspectNotes; index: number }) {
  const { id, name, color, info } = useGame();
  const [stamp, setStamp] = useStored<(typeof STAMPS)[number] | null>(`stamp:${id}:${n.id}`, null);
  const suspect = info.suspects.find((s) => s.id === n.id)!;
  return (
    <motion.li className={`file${n.score === 3 ? " is-hot" : ""}`} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: index * 0.07, type: "spring", stiffness: 260, damping: 26 }}>
      <header>
        <Portrait id={n.id} color={color(n.id)} composure={suspect.composure} size={76} />
        <div><h2>{name(n.id)}</h2><small>{suspect.confessed ? "Confessed" : suspect.description}</small></div>
        {stamp && <motion.b key={stamp} className={`stamp is-${stamp === "Suspect" ? "bad" : stamp === "Cleared" ? "good" : "unsure"}`} initial={{ scale: 2, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: -9 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>{stamp}</motion.b>}
      </header>
      <dl>
        <Row title="Motive" check={n.motive} />
        <Row title="Weapon" check={n.weapon} />
        <Row title="Alibi" check={n.alibi} />
      </dl>
      <div className="stamps" role="group" aria-label={`Your verdict on ${name(n.id)}`}>
        {STAMPS.map((s) => <button key={s} type="button" aria-pressed={stamp === s} onClick={() => setStamp(stamp === s ? null : s)}>{s}</button>)}
      </div>
      <a className="button button-plain" href={link(id, "question", n.id)}>{n.lies.length ? `Confront: ${n.lies.length} ${n.lies.length === 1 ? "lie" : "lies"} to explain` : "Question again"}</a>
    </motion.li>
  );
}

function Row({ title, check }: { title: string; check: Check }) {
  const [Icon, word] = STATE[check.state];
  return <div className={`check-row is-${check.state}`}><Icon size={20} aria-label={word} /><dt>{title}</dt><dd>{check.text}</dd></div>;
}
