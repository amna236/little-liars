import { Ban, Clock3, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useGame } from "../lib/game";
import type { FactView } from "../lib/types";
import { Face, RoomChip, Thing } from "./marks";

const When = ({ time }: { time: number }) => <span className="when"><Clock3 size={15} aria-hidden="true" />{useGame().briefing.times[time - 1]?.label}</span>;
const Count = ({ n }: { n: number }) => <span className="thing">{n ? <Users size={17} aria-hidden="true" /> : <Ban size={17} aria-hidden="true" />}{n ? `${n} ${n === 1 ? "person" : "people"}` : "Nobody"}</span>;

/** One fact as a picture: faces, room colours and icons in place of a sentence. */
export function FactPic({ fact: { predicate, args, text } }: { fact: FactView }) {
  const [a, b, c] = args as [string, string, number];
  const parts: Record<string, () => ReactNode> = {
    at: () => <><Face id={a} /><RoomChip id={b} /><When time={c} /></>,
    headcount: () => <><Count n={Number(c)} /><RoomChip id={a} /><When time={Number(b)} /></>,
    has: () => <><Face id={a} /><span>had the</span><Thing id={b} /><When time={c} /></>,
    weapon_at: () => <><Thing id={a} /><span>was in the</span><RoomChip id={b} /><When time={c} /></>,
    handled: () => <><Face id={a} /><span>touched the</span><Thing id={b} /></>,
    unseen: () => <><Face id={a} /><span>never saw the</span><Thing id={b} /></>,
    motive: () => <><Face id={a} /><span>motive:</span><Thing id={b} /></>,
    no_motive: () => <><Face id={a} /><span>had no motive</span></>,
    murder_time: () => <><span>Murder at</span><When time={Number(a)} /></>,
    murder_weapon: () => <><span>Killed with the</span><Thing id={a} /></>,
    killer: () => <><Face id={a} /><strong>is the killer</strong></>,
  };
  return <span className={`fact is-${predicate}`}>{parts[predicate]?.() ?? text}</span>;
}

/** What somebody said, tidied: everyone seen in the same room at the same time becomes one row. */
export function Said({ facts }: { facts: FactView[] }) {
  const together = new Map<string, { room: string; time: number; people: string[]; count?: number }>();
  const others: FactView[] = [];
  for (const f of facts) {
    const [room, time] = f.predicate === "at" ? [f.args[1], f.args[2]] : f.predicate === "headcount" ? [f.args[0], f.args[1]] : [];
    if (room === undefined) { others.push(f); continue; }
    const key = `${time}-${room}`;
    const row = together.get(key) ?? { room: String(room), time: Number(time), people: [] };
    if (f.predicate === "at") row.people.push(String(f.args[0])); else row.count = Number(f.args[2]);
    together.set(key, row);
  }
  return (
    <ul className="said">
      {[...together.values()].sort((x, y) => x.time - y.time).map((r) => (
        <li key={`${r.time}-${r.room}`}>
          <When time={r.time} /><RoomChip id={r.room} />
          {r.people.map((p) => <Face key={p} id={p} />)}
          {r.count !== undefined && (r.count === r.people.length ? r.count === 1 && <span className="muted">alone</span> : <Count n={r.count} />)}
        </li>
      ))}
      {others.map((f) => <li key={f.text}><FactPic fact={f} /></li>)}
    </ul>
  );
}
