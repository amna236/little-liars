import { Pause, Play, Search } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { shortName, useAction, useCase, useGame } from "../lib/game";
import { useGuide } from "../lib/guide";
import { go, link } from "../lib/route";
import { play } from "../lib/sound";
import { useStored } from "../lib/storage";
import { House, type Figure } from "../scene/House";
import { floorPlan, houseWidth } from "../scene/layout";
import { Stage } from "../scene/Stage";
import { Button, Problem } from "../ui/bits";
import { FactPic } from "../ui/Fact";
import { Face, ROOMS, roomColor, RoomChip, Source } from "../ui/marks";

export default function HouseView({ focus }: { focus: string | null }) {
  const { id, briefing: b, info, name, color, closed } = useGame();
  const rows = useCase("timeline").data?.rows;
  const evidence = useCase("evidence").data ?? [];
  const still = useReducedMotion() ?? false;
  const [time, setTime] = useStored(`time:${id}`, b.murder_window[0].time);
  const [playing, setPlaying] = useState(false);
  const { hint } = useGuide();
  const selected = b.rooms.some((r) => r.id === focus) ? focus! : b.murder_room_id;
  const setSelected = (r: string) => go(link(id, "house", r));
  const search = useAction(api.search, (r) => play(r.found.length ? "find" : "nothing"));
  const plan = useMemo(() => floorPlan(b), [b]);
  const searched = new Set(info.progress.rooms_searched);

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => (time < b.times.length ? setTime(time + 1) : setPlaying(false)), 2100);
    return () => clearTimeout(timer);
  });

  const figures = useMemo<Figure[]>(() => (rows ?? []).flatMap((row) => {
    const slot = row.slots[time - 1];
    const rooms = [...new Set(slot.entries.filter((e) => e.status === "active").map((e) => e.room_id))];
    return rooms.map((room, i) => ({
      key: `${row.person_id}-${i}`, person: row.person_id, label: shortName(name(row.person_id)), color: color(row.person_id), room, ghost: rooms.length > 1,
    }));
  }), [rows, time, name, color]);
  // Footsteps and the clock, when the hour changes and people move.
  const shown = useRef(time);
  useEffect(() => {
    if (shown.current === time) return;
    shown.current = time;
    play("tick");
    if (figures.length && !still) play("steps");
  }, [time, figures.length, still]);
  const missing = b.suspects.filter((s) => !figures.some((f) => f.person === s.id));
  const torn = [...new Set(figures.filter((f) => f.ghost).map((f) => f.person))];
  const here = figures.filter((f) => f.room === selected);
  const found = evidence.filter((e) => e.found_in === selected);
  const room = b.rooms.find((r) => r.id === selected)!;
  const exits = b.doors.flatMap(([x, y]) => (x === selected ? [y] : y === selected ? [x] : []));
  const label = b.times[time - 1].label;
  const inWindow = b.murder_window.some((t) => t.time === time);

  return (
    <div className="house">
      <h1 className="sr">The house at {label}</h1>
      <div className="house-stage">
        <Stage storm={!still} width={houseWidth(plan)} label={`Model of the house at ${label}. The room list beside it has the same information.`}>
          <House rooms={b.rooms.map((r) => ({ id: r.id, name: r.name, color: roomColor(r.id), lit: searched.has(r.id), murder: r.id === b.murder_room_id }))}
            doors={b.doors} plan={plan} figures={figures} selected={selected} onSelect={setSelected} onPerson={(p) => p !== b.victim.id && go(link(id, "question", p))} still={still} />
        </Stage>
        <div className="scrubber">
          <Button icon={playing ? Pause : Play} onClick={() => { if (!playing && time === b.times.length) setTime(1); setPlaying(!playing); }}>{playing ? "Pause" : "Play the evening"}</Button>
          <label>
            <span><strong>{label}</strong>{inWindow && <em> Could be the murder</em>}</span>
            <input type="range" min={1} max={b.times.length} value={time} aria-valuetext={label} onChange={(e) => { setPlaying(false); setTime(Number(e.target.value)); }} />
          </label>
        </div>
      </div>
      <aside className="house-side">
        <div className="room-tabs" role="group" aria-label="Rooms">
          {b.rooms.map((r) => (
            <button key={r.id} type="button" className={hint?.room === r.id && r.id !== selected ? "is-hinted" : undefined} aria-pressed={r.id === selected} onClick={() => setSelected(r.id)}>
              <TabIcon id={r.id} />{r.name}<small>{searched.has(r.id) ? "Searched" : r.id === b.murder_room_id ? "Murder room" : "Not searched"}</small>
            </button>
          ))}
        </div>
        <section aria-live="polite">
          <h2>{room.name}</h2>
          <div className="here"><span className="muted">Doors to</span>{exits.map((x) => <RoomChip key={x} id={x} />)}</div>
          <div className="here"><span>Here at {label}:</span>{here.length ? here.map((f) => <Face key={f.key} id={f.person} />) : <span className="muted">nobody you know of</span>}</div>
          {!searched.has(selected) && !closed && <Button look="main" icon={Search} className={hint?.room === selected ? "is-hinted" : ""} busy={search.isPending} onClick={() => { play("search"); search.mutate([selected]); }}>Search the {room.name.toLowerCase()}</Button>}
          <Problem error={search.error} />
          <AnimatePresence initial={false}>
            {found.map((e, i) => (
              <motion.div key={e.id} className="find" initial={{ opacity: 0, y: -14, rotate: -3 }} animate={{ opacity: 1, y: 0, rotate: i % 2 ? 0.6 : -0.6 }} transition={{ delay: i * 0.15, type: "spring", stiffness: 260, damping: 22 }}><Source kind={e.kind} /><FactPic fact={e.fact} /></motion.div>
            ))}
          </AnimatePresence>
          {searched.has(selected) && !found.length && <p className="muted">You searched here and found nothing.</p>}
        </section>
        {torn.length > 0 && <p className="torn">{torn.map(name).join(" and ")} {torn.length > 1 ? "are each" : "is"} placed in two rooms at {label}. Someone is lying. <a href={link(id, "board")}>See the board</a></p>}
        {missing.length > 0 && <p className="muted">Whereabouts unknown at {label}: {missing.map((s) => s.name).join(", ")}. <a href={link(id, "question", missing[0].id)}>Ask {shortName(missing[0].name)}</a></p>}
      </aside>
    </div>
  );
}

function TabIcon({ id }: { id: string }) { const Icon = ROOMS[id]?.[0]; return Icon ? <Icon size={18} color={roomColor(id)} aria-hidden="true" /> : null; }
