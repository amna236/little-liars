import { useSyncExternalStore } from "react";
import { duck, getVolumes, playLine, speak } from "./sound";
import { to12h } from "./speech";
import type { Interaction } from "./types";

/** Suspects speak with natural voices made by the game's own server (backend/app/speech, where they are cast).
 *  Where those aren't installed, the voices built into this computer stand in. Online voices are left out: they
 *  would send every line to another company. */
const CAST: Record<string, { voice: "high" | "low"; pitch: number; rate: number }> = {
  amna: { voice: "high", pitch: 1.05, rate: 1 }, zoya: { voice: "high", pitch: 1.25, rate: 1.12 }, ahlam: { voice: "high", pitch: 0.9, rate: 0.96 }, manahil: { voice: "high", pitch: 1.15, rate: 0.93 },
  hasnain: { voice: "low", pitch: 0.75, rate: 0.95 }, ahmad: { voice: "low", pitch: 1.1, rate: 1.05 }, fatir: { voice: "low", pitch: 0.6, rate: 0.9 }, abdul: { voice: "low", pitch: 0.95, rate: 0.98 }, faraz: { voice: "low", pitch: 0.85, rate: 1.1 }, abbas: { voice: "low", pitch: 1.2, rate: 0.95 },
};
const HIGH = /zira|hazel|susan|heera|neerja|catherine|linda|jenny|aria|sonia|samantha|karen|moira|tessa|female/i;
const synth = typeof speechSynthesis === "undefined" ? null : speechSynthesis;
synth?.getVoices(); // Chrome loads the list only once asked.

function voiceFor(who: string): SpeechSynthesisVoice | undefined {
  const near = (v: SpeechSynthesisVoice) => ["en-IN", "en-GB", "en-US"].indexOf(v.lang.replace("_", "-")) >>> 0;
  const english = (synth?.getVoices() ?? []).filter((v) => v.localService && v.lang.startsWith("en")).sort((a, b) => near(a) - near(b));
  const kind = CAST[who]?.voice ?? "low";
  const fitting = english.filter((v) => HIGH.test(v.name) === (kind === "high"));
  const same = Object.keys(CAST).filter((x) => CAST[x].voice === kind);
  return fitting.length ? fitting[Math.max(0, same.indexOf(who)) % fitting.length] : english[0];
}

export const hasLowVoice = (who: string) => CAST[who]?.voice === "low";

export type Talk = { who: string; text: string } | null;
let talk: Talk = null;
const listeners = new Set<() => void>();
const set = (next: Talk) => { talk = next; duck(!!next); listeners.forEach((f) => f()); };
export const useTalk = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => talk);

let natural = false;
/** Loads the natural voices while the player is still reading, so the first answer doesn't wait. */
export async function warmUp() {
  for (let i = 0; i < 40 && !natural; i++) {
    const { status } = await fetch("/api/voice").then((r) => r.json()).catch(() => ({ status: "missing" })) as { status: string };
    if (status !== "loading") { natural = status === "ready"; return; }
    await new Promise((r) => setTimeout(r, 1500));
  }
}

let turn = 0;
let stop = new AbortController();
export function hush() { turn++; stop.abort(); synth?.cancel(); if (talk) set(null); }

/** One sentence at a time: each is fetched while the one before it is heard. Returns what couldn't be said. */
async function sayNaturally(who: string, text: string, signal: AbortSignal): Promise<string> {
  const lines = text.split(/(?<=[.?!])\s+/);
  const get = (i: number) => fetch(`/api/voice/line?${new URLSearchParams({ who, text: lines[i] })}`, { signal }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  let next = get(0);
  for (let i = 0; i < lines.length; i++) {
    const file = await next;
    if (signal.aborted) return "";
    if (!file) { natural = false; void warmUp(); return lines.slice(i).join(" "); }
    if (i + 1 < lines.length) next = get(i + 1);
    await playLine(file, signal);
    if (signal.aborted) return "";
    await new Promise((r) => setTimeout(r, 180));
  }
  return "";
}

/** Say something aloud, with the words on screen for as long as it takes. */
export function say(who: string, text: string) {
  hush();
  const mine = turn;
  const over = () => { if (mine === turn) set(null); };
  set({ who, text });
  const { voices } = getVolumes();
  if (natural && voices > 0) {
    stop = new AbortController();
    void sayNaturally(who, text, stop.signal).then((rest) => { if (mine !== turn) return; if (rest) sayPlainly(who, rest, over); else over(); });
  } else sayPlainly(who, text, over);
}

function sayPlainly(who: string, text: string, over: () => void) {
  const { voices } = getVolumes();
  const voice = voices > 0 ? voiceFor(who) : undefined;
  const reading = 1200 + text.length * 62;
  if (!synth || !voice) { if (voices > 0) speak(who, text.length / 9); setTimeout(over, reading); return; }
  const line = new SpeechSynthesisUtterance(text);
  Object.assign(line, { voice, lang: voice.lang, volume: voices, pitch: CAST[who]?.pitch ?? 1, rate: CAST[who]?.rate ?? 1, onend: over, onerror: over });
  synth.speak(line);
  setTimeout(over, reading * 2 + 4000); // in case the voice never reports back
}

const list = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** What they say: the question turned back on themselves, then the answer without repeating every hour in full. */
export function script({ prompt, answer, claims, kind }: Pick<Interaction, "prompt" | "answer" | "claims" | "kind">, who: string, name: (id: string) => string, times: { label: string }[]): string {
  const sentences = to12h(answer).split(/(?<=[.?!])\s+/);
  const facts = claims.map((c) => c.fact);
  const opening = sentences.slice(0, Math.max(0, sentences.length - facts.length)).join(" ");
  const own = sentences.slice(-facts.length || sentences.length);
  const asked = kind === "confrontation" ? "" : to12h(prompt).replace(/\b(were|did|do) you\b/i, (_, verb: string) => `${verb} I`.replace(/were/i, "was")).replace("tell me", "tell you").replace("want the victim dead", "want them dead");
  const rows = new Map<string, { room: string; time: number; people: string[]; count?: number }>();
  const lines: string[] = [];
  facts.forEach((f, i) => {
    const sighting = f.predicate === "at" || f.predicate === "headcount";
    if (!sighting || claims[i].modality === "belief") { lines.push(own[i].replace("I have heard, but can't prove:", "I can't prove it, but I have heard that")); return; }
    const [room, time] = f.predicate === "at" ? [f.args[1], f.args[2]] : [f.args[0], f.args[1]];
    const key = `${time}-${room}`;
    if (!rows.has(key)) rows.set(key, { room: String(room), time: Number(time), people: [] });
    if (f.predicate === "at") rows.get(key)!.people.push(String(f.args[0])); else rows.get(key)!.count = Number(f.args[2]);
  });
  const seen = [...rows.values()].sort((a, b) => a.time - b.time).map(({ room, time, people, count }) => {
    const others = people.filter((p) => p !== who).map(name);
    const place = `in the ${name(room).toLowerCase()}`;
    const when = `At ${times[time - 1]?.label.replace(":00", "")}`;
    if (!people.length) return `${when} there ${count === 1 ? "was one person" : count ? `were ${count} people` : "was nobody"} ${place}.`;
    if (!people.includes(who)) return `${when} ${list(others)} ${others.length > 1 ? "were" : "was"} ${place}.`;
    return `${when} I was ${place}${others.length ? ` with ${list(others)}` : count === 1 ? ", alone" : ""}.`;
  });
  const all = [...seen, ...lines];
  return [asked, opening, ...all.slice(0, 5), all.length > 5 ? "The rest is in your transcript." : ""].filter(Boolean).join(" ");
}
