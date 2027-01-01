import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { shortName, useCase, useGame } from "./game";
import { useNotes } from "./notes";
import { link, type View } from "./route";
import { play } from "./sound";
import { useStored } from "./storage";

/** What to press next. Views compare it with their own controls and make the match glow. */
export type Hint = { view: View; room?: string; who?: string; kind?: "location" | "observation"; value?: string | number; confront?: string };
export type Step = { key: string; title: string; why: string; done: boolean; progress?: string; action?: string; href?: string; hint?: Hint };
type Guide = { steps: Step[]; current: Step | null; hint: Hint | null; on: boolean; setOn: (on: boolean) => void };
const GuideContext = createContext<Guide>({ steps: [], current: null, hint: null, on: false, setOn: () => {} });
export const useGuide = () => useContext(GuideContext);

export function GuideProvider({ view, children }: { view: View; children: ReactNode }) {
  const { id, briefing: b, info, name, closed } = useGame();
  const notes = useNotes();
  const conflicts = useCase("contradictions").data ?? [];
  const claims = (useCase("testimonies").data ?? []).flatMap((i) => i.claims);
  const [on, setOn] = useStored("guide", true);
  const [read, setRead] = useStored(`read:${id}`, false);
  const [compared, setCompared] = useStored(`compared:${id}`, false);
  useEffect(() => { if (view !== "briefing" && !read) setRead(true); });

  const steps: Step[] = [];
  if (notes) {
    const searched = new Set(info.progress.rooms_searched);
    const others = b.rooms.filter((r) => r.id !== b.murder_room_id);
    const nextRoom = others.find((r) => !searched.has(r.id));
    const when = notes.time ?? b.murder_window[1].time;
    const at = b.times[when - 1].label;
    const unasked = b.suspects.filter((s) => !notes.asked(s.id, `Where were you at ${at}?`));
    const roomAsked = (who: string, room: string) => notes.asked(who, `Who did you see in the ${name(room).toLowerCase()}?`);
    const alone = notes.suspects.filter((s) => s.claimedRooms.length && !s.claimedRooms.some((r) => roomAsked(s.id, r)));
    const confessed = info.suspects.find((s) => s.confessed);
    const lie = conflicts.find((c) => c.facts.some((f) => f.predicate === "at" && f.args[2] === when)) ?? conflicts[0];
    const liar = lie && claims.find((c) => lie.claim_ids.includes(c.id))?.speaker_id;
    const add = (step: Omit<Step, "done"> & { done: boolean }) => steps.push({ ...step, done: step.done && steps.every((s) => s.done) });
    add({ key: "read", title: "Read the case file", why: "Meet the suspects, then go inside.", done: read, action: "Enter the house", href: link(id, "house", b.murder_room_id) });
    add({ key: "scene", title: `Search the ${name(b.murder_room_id).toLowerCase()}`, why: "The body tells you the exact time of death and the weapon.", done: searched.has(b.murder_room_id),
      action: "Go to the murder room", href: link(id, "house", b.murder_room_id), hint: { view: "house", room: b.murder_room_id } });
    add({ key: "rooms", title: "Search the other rooms", why: "Fingerprints, letters and cameras never lie.", done: !nextRoom, progress: `${others.length - others.filter((r) => !searched.has(r.id)).length} of ${others.length}`,
      action: nextRoom && `Go to the ${nextRoom.name.toLowerCase()}`, href: nextRoom && link(id, "house", nextRoom.id), hint: nextRoom && { view: "house", room: nextRoom.id } });
    add({ key: "alibi", title: `Ask everyone where they were at ${at}`, why: "That is when the murder happened. The killer has to invent an answer.", done: !unasked.length, progress: `${b.suspects.length - unasked.length} of ${b.suspects.length}`,
      action: unasked[0] && `Ask ${shortName(unasked[0].name)}`, href: unasked[0] && link(id, "question", unasked[0].id), hint: unasked[0] && { view: "question", who: unasked[0].id, kind: "location", value: when } });
    add({ key: "witness", title: "Ask who was with them", why: "Two people who saw each other can clear each other.", done: !alone.length, progress: `${b.suspects.length - alone.length} of ${b.suspects.length}`,
      action: alone[0] && `Ask ${shortName(name(alone[0].id))}`, href: alone[0] && link(id, "question", alone[0].id), hint: alone[0] && { view: "question", who: alone[0].id, kind: "observation", value: alone[0].claimedRooms[0] } });
    add({ key: "lies", title: "Confront the liars", why: "Red string means two things can't both be true. Innocent people lie too, so see how each one reacts.", done: !lie || !!confessed || info.progress.confrontations >= 5,
      progress: conflicts.length ? `${conflicts.length} left` : undefined, action: liar && `Confront ${shortName(name(liar))}`, href: liar && link(id, "question", liar), hint: liar && lie ? { view: "question", who: liar, confront: lie.id } : undefined });
    add({ key: "compare", title: "Compare the suspects", why: "The killer has a motive, touched the weapon and has no alibi. Who has all three?", done: compared, action: "Open your notes", href: link(id, "notes") });
    add({ key: "accuse", title: "Name the killer", why: "Look for the suspect with a motive, the weapon and no alibi. You get one accusation.", done: closed, action: "Make the accusation", href: link(id, "accuse") });
  }
  const current = steps.find((s) => !s.done) ?? null;
  useEffect(() => { if (current?.key === "compare" && view === "notes") setCompared(true); });
  const last = useRef(current?.key);
  useEffect(() => {
    if (last.current && current && current.key !== last.current && on) play("step");
    last.current = current?.key;
  }, [current?.key]);
  const hint = on && !closed ? current?.hint ?? null : null;
  return <GuideContext.Provider value={{ steps, current, hint, on, setOn }}>{children}</GuideContext.Provider>;
}
