import { RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "../lib/api";
import { shortName, useAction, useCase, useGame } from "../lib/game";
import { link } from "../lib/route";
import { useStored } from "../lib/storage";
import type { Contradiction, FactView } from "../lib/types";
import { Button, Chips, Empty, Problem } from "../ui/bits";
import { FactPic } from "../ui/Fact";
import { Source, SOURCES } from "../ui/marks";
import { useOutcome } from "../ui/Outcome";

type Card = { id: string; text: string; from: string; color?: string; fact: FactView; kind?: string };
type Point = { x: MotionValue<number>; y: MotionValue<number> };

/** Cards that contradict each other sit side by side; the rest follow. Fills the width it is given. */
function layout(cards: Card[], strings: StringLine[], frame: number) {
  const small = frame < 560;
  const PAD = small ? 12 : 24;
  const columns = Math.max(2, Math.floor((frame - PAD) / ((small ? 140 : 180) + PAD)));
  const W = Math.floor((frame - PAD) / columns) - PAD;
  const H = small ? 176 : 140;
  const known = new Set(cards.map((c) => c.id));
  const groups = new Map<string, string[]>();
  for (const s of strings) groups.set(s.conflict, [...(groups.get(s.conflict) ?? []), s.a, s.b]);
  const home = new Map<string, [number, number]>();
  let n = 0;
  const place = (ids: string[]) => {
    const fresh = [...new Set(ids)].filter((x) => known.has(x) && !home.has(x));
    if (fresh.length <= columns && (n % columns) + fresh.length > columns) n += columns - (n % columns);
    for (const x of fresh) { home.set(x, [PAD + (n % columns) * (W + PAD), PAD + Math.floor(n / columns) * (H + PAD)]); n++; }
  };
  groups.forEach(place);
  cards.forEach((c) => place([c.id]));
  return { home, W, H, width: frame, height: Math.max(small ? 380 : 620, PAD + Math.ceil(n / columns) * (H + PAD)) };
}

export function BoardView() {
  const { id, briefing: b, name, color, closed } = useGame();
  const evidence = useCase("evidence").data ?? [];
  const conflicts = useCase("contradictions").data ?? [];
  const claims = (useCase("testimonies").data ?? []).flatMap((i) => i.claims).filter((c) => c.status === "active" && c.modality === "assertion");
  const [person, setPerson] = useState("");
  const [active, setActive] = useState<string | null>(null);
  const [moved, setMoved] = useStored<Record<string, [number, number]>>(`board:${id}`, {});
  const [version, setVersion] = useState(0);
  const points = useRef(new Map<string, Point>());

  // One card stands for each side of a conflict, even if several people said it.
  const { cards, strings } = useMemo(() => {
    const byId = new Map(claims.map((c) => [c.id, c]));
    const used = new Set<string>();
    const strings = conflicts.flatMap((c) => {
      const ends = c.facts.map((f) => c.evidence_ids.find((e) => evidence.find((x) => x.id === e)?.fact.text === f.text) ?? c.claim_ids.find((x) => byId.get(x)?.fact.text === f.text)).filter((x): x is string => !!x);
      ends.forEach((e) => used.add(e));
      return ends.slice(1).map((end, i) => ({ key: `${c.id}-${i}`, conflict: c.id, a: ends[i], b: end }));
    });
    const seen = new Set<string>();
    const shown = claims.filter((c) => !seen.has(c.id) && seen.add(c.id) && (used.has(c.id) || c.speaker_id === person));
    const cards: Card[] = [
      ...evidence.map((e) => ({ id: e.id, text: e.text, from: SOURCES[e.kind]?.[1] ?? "Evidence", fact: e.fact, kind: e.kind })),
      ...shown.map((c) => ({ id: c.id, text: c.fact.text, from: `${shortName(name(c.speaker_id))} said`, fact: c.fact, color: color(c.speaker_id) })),
    ];
    return { cards, strings };
  }, [claims, conflicts, evidence, person, name, color]);

  const [frame, setFrame] = useState(900);
  const observer = useRef<ResizeObserver>(undefined);
  const measure = useCallback((el: HTMLDivElement | null) => {
    observer.current?.disconnect();
    if (!el) return;
    observer.current = new ResizeObserver(() => setFrame(el.clientWidth));
    observer.current.observe(el);
  }, []);
  const { home, width, height, W, H } = layout(cards, strings, frame);
  const inside = ([x, y]: [number, number]): [number, number] => [Math.min(x, width - W), Math.min(y, height - H)];
  const lit = active ? new Set(strings.filter((s) => s.conflict === active).flatMap((s) => [s.a, s.b])) : null;

  if (!cards.length) return (
    <div className="board-empty"><h1>Evidence board</h1><Empty><span>The board is bare. <a href={link(id, "house")}>Search rooms</a> and <a href={link(id, "question")}>question suspects</a>. When two things can't both be true, red string will join them here.</span></Empty></div>
  );
  return (
    <div className="board-view">
      <header className="view-head">
        <h1>Evidence board</h1>
        <Chips legend="Also pin everything said by" options={[{ id: "", label: "Nobody" }, ...b.suspects.map((s) => ({ id: s.id, label: shortName(s.name), color: color(s.id) }))]} value={person} onChange={setPerson} />
        {Object.keys(moved).length > 0 && <Button icon={RotateCcw} onClick={() => { setMoved({}); setVersion(version + 1); }}>Tidy the board</Button>}
      </header>
      <div className="board-scroll" ref={measure} tabIndex={0} role="group" aria-label="Pinned cards. Drag a card, or focus it and use the arrow keys.">
        <div className="cork" style={{ width, height }} key={version}>
          <AnimatePresence>
            {cards.map((c, i) => <Pinned key={c.id} card={c} at={inside(moved[c.id] ?? home.get(c.id)!)} size={[W, H]} tilt={((i * 37) % 5) - 2} bounds={[width - W, height - H]} dim={!!lit && !lit.has(c.id)} points={points.current} onMove={(x, y) => setMoved({ ...moved, [c.id]: [x, y] })} />)}
          </AnimatePresence>
          <Strings strings={strings} active={active} points={points.current} width={width} height={height} card={W} stamp={cards.map((c) => c.id).join()} />
        </div>
      </div>
      <section className="conflict-list" aria-labelledby="conflicts-title">
        <h2 id="conflicts-title">{conflicts.length ? `${conflicts.length} ${conflicts.length === 1 ? "contradiction" : "contradictions"}` : "No contradictions"}</h2>
        {!conflicts.length && <Empty>Everything on the board can be true at once. Keep digging.</Empty>}
        <ul>{conflicts.map((c) => <Conflict key={c.id} conflict={c} active={active === c.id} onActive={() => setActive(active === c.id ? null : c.id)} speakers={[...new Set(claims.filter((x) => c.claim_ids.includes(x.id)).map((x) => x.speaker_id))]} closed={closed} />)}</ul>
      </section>
    </div>
  );
}

function Conflict({ conflict: c, active, onActive, speakers, closed }: { conflict: Contradiction; active: boolean; onActive: () => void; speakers: string[]; closed: boolean }) {
  const { name } = useGame();
  const confront = useAction(api.confront, useOutcome());
  return (
    <li className={active ? "is-active" : ""}>
      <button type="button" className="conflict-pick" aria-pressed={active} onClick={onActive}>
        {c.facts.map((f) => <FactPic key={f.text} fact={f} />)}
        <small>{c.strength === "physical" ? "Backed by physical evidence" : "One statement against another"}</small>
      </button>
      {active && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <p className="muted">These can't all be true. Ask {speakers.length > 1 ? "one of them" : "them"} to explain.</p>
          {!closed && <div className="row">{speakers.map((s) => <Button key={s} look="danger" busy={confront.isPending && confront.variables[0] === s} disabled={confront.isPending} onClick={() => confront.mutate([s, { contradiction_id: c.id }])}>Confront {shortName(name(s))}</Button>)}</div>}
          <Problem error={confront.error} />
        </motion.div>
      )}
    </li>
  );
}

/** Drag behaviour adapted from 21st.dev/@manuarora700/components/draggable-card: tilt while held,
 *  settle on release. Arrow keys added so dragging is never the only way. */
function Pinned({ card, at, size, tilt, bounds, dim, points, onMove }: { card: Card; at: [number, number]; size: [number, number]; tilt: number; bounds: [number, number]; dim: boolean; points: Map<string, Point>; onMove: (x: number, y: number) => void }) {
  const x = useMotionValue(at[0]);
  const y = useMotionValue(at[1]);
  points.set(card.id, { x, y });
  useEffect(() => { x.set(at[0]); y.set(at[1]); }, [at[0], at[1], x, y]);
  const nudge = (dx: number, dy: number) => onMove(Math.min(bounds[0], Math.max(0, x.get() + dx)), Math.min(bounds[1], Math.max(0, y.get() + dy)));
  const keys: Record<string, [number, number]> = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] };
  return (
    <motion.div className={`pinned${card.color ? "" : " is-evidence"}`} style={{ x, y, width: size[0], minHeight: size[1] }} tabIndex={0} role="group" aria-label={`${card.from}: ${card.text}`}
      drag dragMomentum={false} dragElastic={0.05} dragConstraints={{ left: 0, top: 0, right: bounds[0], bottom: bounds[1] }}
      onDragEnd={() => onMove(x.get(), y.get())}
      onKeyDown={(event) => { const step = keys[event.key]; if (step) { event.preventDefault(); nudge(...step); } }}
      initial={{ opacity: 0, scale: 1.25, rotate: tilt * 3 }} animate={{ opacity: dim ? 0.35 : 1, scale: 1, rotate: tilt }} exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
      whileDrag={{ scale: 1.05, rotate: 0, zIndex: 30 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}>
      <i className="pin" style={{ background: card.color ?? "var(--bone)" }} />
      {card.kind ? <Source kind={card.kind} /> : <small>{card.from}</small>}
      <FactPic fact={card.fact} />
    </motion.div>
  );
}

type StringLine = { key: string; conflict: string; a: string; b: string };
function Strings({ strings, active, points, width, height, card, stamp }: { strings: StringLine[]; active: string | null; points: Map<string, Point>; width: number; height: number; card: number; stamp: string }) {
  // Cards register their positions as they render, so draw one pass later.
  const [, redraw] = useState(0);
  useEffect(() => redraw((n) => n + 1), [stamp]);
  return (
    <svg className="strings" width={width} height={height} aria-hidden="true">
      {strings.map((s) => { const [a, b] = [points.get(s.a), points.get(s.b)]; return a && b && <Thread key={`${s.key}${s.a}${s.b}${card}`} a={a} b={b} card={card} dim={!!active && active !== s.conflict} />; })}
    </svg>
  );
}

function Thread({ a, b, card, dim }: { a: Point; b: Point; card: number; dim: boolean }) {
  const d = useTransform([a.x, a.y, b.x, b.y], ([ax, ay, bx, by]: number[]) => {
    const [x1, y1, x2, y2] = [ax + card / 2, ay + 12, bx + card / 2, by + 12];
    return `M${x1} ${y1} Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + (Math.abs(y1 - y2) < 40 ? 7 : 22)} ${x2} ${y2}`;
  });
  return <motion.path d={d} fill="none" stroke="#d63a30" strokeWidth={2.5} strokeLinecap="round" initial={{ pathLength: 0, opacity: 1 }} animate={{ pathLength: 1, opacity: dim ? 0.15 : 1 }} transition={{ pathLength: { duration: 0.7, delay: 0.25, ease: "easeOut" }, opacity: { duration: 0.2 } }} />;
}
