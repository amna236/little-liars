import { useSyncExternalStore } from "react";
import { read, write } from "./storage";
import { startMusic } from "./music";

/** Things that happen in the house are recordings (public/sounds); cues and music are synthesised. Nothing plays
 *  before the first click. */
export type Volumes = { music: number; effects: number; voices: number };
let context: AudioContext | null = null;
let effects: GainNode;
let music: GainNode;
let voices: GainNode;
export let noise: AudioBuffer;
let volumes: Volumes = { music: 0.7, effects: 0.8, voices: 1, ...read<Partial<Volumes>>("volumes", {}) };
export const getVolumes = () => volumes;
/** The music steps back while somebody talks. */
export function duck(talking: boolean) { if (context) music.gain.setTargetAtTime(volumes.music * (talking ? 0.3 : 1), context.currentTime, 0.15); }
const listeners = new Set<() => void>();

function engine(): AudioContext | null {
  if (!(volumes.music || volumes.effects || volumes.voices) || !(navigator.userActivation?.hasBeenActive ?? true) || typeof AudioContext === "undefined") return null;
  if (!context) {
    const c = context = new AudioContext();
    const master = new GainNode(c, { gain: 0.6 });
    master.connect(new DynamicsCompressorNode(c)).connect(c.destination);
    effects = new GainNode(c, { gain: volumes.effects });
    music = new GainNode(c, { gain: volumes.music });
    voices = new GainNode(c, { gain: volumes.voices * 1.4 });
    effects.connect(master); music.connect(master); voices.connect(master);
    noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    startMusic(c, music, () => volumes.music > 0);
    void loadRecordings(c);
  }
  if (context.state === "suspended" && !document.hidden) void context.resume();
  return context;
}

export type Tone = { out?: AudioNode; f: number; to?: number; at?: number; for?: number; gain?: number; type?: OscillatorType };
export function tone(c: AudioContext, { out = effects, f, to = f, at = 0, for: length = 0.2, gain = 0.15, type = "sine" }: Tone) {
  const t = c.currentTime + at;
  const osc = new OscillatorNode(c, { type, frequency: f });
  const amp = new GainNode(c, { gain: 0 });
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + Math.min(0.02, length / 4));
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(amp).connect(out);
  osc.start(t); osc.stop(t + length);
}
export function hiss(c: AudioContext, { out = effects, at = 0, for: length = 0.15, gain = 0.2, f = 2000, q = 1, type = "bandpass" }: { out?: AudioNode; at?: number; for?: number; gain?: number; f?: number; q?: number; type?: BiquadFilterType }) {
  const t = c.currentTime + at;
  const source = new AudioBufferSourceNode(c, { buffer: noise });
  const amp = new GainNode(c, { gain: 0 });
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(gain, t + length * 0.2);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length);
  source.connect(new BiquadFilterNode(c, { type, frequency: f, Q: q })).connect(amp).connect(out);
  source.start(t, Math.random() * 2, length + 0.05);
}

const SOUNDS = {
  click: (c) => hiss(c, { for: 0.035, gain: 0.12, f: 3200, q: 3 }),
  page: (c) => { hiss(c, { for: 0.2, gain: 0.1, f: 4200 }); hiss(c, { at: 0.08, for: 0.16, gain: 0.07, f: 6000 }); },
  // Drawers and floorboards while a room is turned over.
  search: (c) => { [0, 0.22, 0.4].forEach((at, i) => hiss(c, { at, for: 0.2, gain: 0.16, f: 900 + i * 500 })); tone(c, { f: 210, to: 330, at: 0.15, for: 0.35, gain: 0.03, type: "sawtooth" }); },
  // A discovery, on notes that should not sit together.
  find: (c) => { [587, 831, 1245].forEach((f, i) => tone(c, { f, at: 0.35 + i * 0.12, for: 1.1, gain: 0.08, type: "triangle" })); tone(c, { f: 73, to: 55, at: 0.35, for: 1.2, gain: 0.25 }); },
  nothing: (c) => tone(c, { f: 220, to: 165, at: 0.35, for: 0.35, gain: 0.08, type: "triangle" }),
  tick: (c) => { tone(c, { f: 1800, for: 0.03, gain: 0.05, type: "square" }); tone(c, { f: 1300, at: 0.12, for: 0.03, gain: 0.04, type: "square" }); },
  steps: (c) => { for (let i = 0; i < 6; i++) { tone(c, { f: 110, to: 60, at: i * 0.2, for: 0.07, gain: 0.12 }); hiss(c, { at: i * 0.2, for: 0.04, gain: 0.05, f: 700 }); } },
  // Contradiction: two notes that refuse to agree.
  clash: (c) => {
    [622, 659, 698, 740, 932].forEach((f, i) => tone(c, { f, to: f * 1.12, at: i * 0.015, for: 1.3, gain: 0.05, type: "sawtooth" }));
    [0, 0.42].forEach((at) => tone(c, { f: 75, to: 34, at, for: 0.8, gain: 0.45 }));
    hiss(c, { for: 0.5, gain: 0.12, f: 3000 });
  },
  slam: (c) => { tone(c, { f: 130, to: 34, for: 0.7, gain: 0.55 }); hiss(c, { for: 0.16, gain: 0.4, f: 420 }); hiss(c, { at: 0.12, for: 0.9, gain: 0.08, f: 260 }); },
  fall: (c) => SOUNDS.slam(c),
  shaken: (c) => { [0, 0.35, 0.95, 1.3].forEach((at) => tone(c, { f: 62, to: 44, at, for: 0.2, gain: 0.4 })); },
  confession: (c) => { tone(c, { f: 60, to: 30, for: 2, gain: 0.5 }); [147, 156, 208, 294, 311].forEach((f, i) => tone(c, { f, at: 0.25 + i * 0.22, for: 3.2 - i * 0.22, gain: 0.06, type: "sawtooth" })); },
  // The storm passes: the only major chord in the game.
  won: (c) => [147, 220, 294, 370, 440, 587].forEach((f, i) => tone(c, { f, at: i * 0.2, for: 2.8 - i * 0.2, gain: 0.09, type: "triangle" })),
  lost: (c) => { tone(c, { f: 90, to: 28, for: 2.2, gain: 0.55 }); [880, 932, 988, 1047].forEach((f) => tone(c, { f, to: f * 0.45, for: 2.2, gain: 0.05, type: "sawtooth" })); },
  thunder: (c) => { [0, 0.25, 0.7, 1.3].forEach((at, i) => hiss(c, { at, for: 1.8, gain: 3.2 - i * 0.5, f: 150 - i * 18, q: 0.4, type: "lowpass" })); hiss(c, { for: 0.25, gain: 0.12, f: 1500, q: 0.5 }); },
  // The opening murder.
  creak: (c) => { tone(c, { f: 190, to: 520, for: 1.6, gain: 0.05, type: "sawtooth" }); tone(c, { f: 197, to: 490, at: 0.1, for: 1.5, gain: 0.04, type: "square" }); },
  tread: (c) => { tone(c, { f: 95, to: 45, for: 0.16, gain: 0.4 }); hiss(c, { at: 0.03, for: 0.1, gain: 0.08, f: 500 }); },
  rise: (c) => [311, 330, 349, 370].forEach((f) => tone(c, { f, to: f * 3.6, for: 1.1, gain: 0.06, type: "sawtooth" })),
  stab: (c) => { hiss(c, { for: 0.22, gain: 0.5, f: 5200, q: 2 }); [1245, 1319, 1397].forEach((f) => tone(c, { f, to: f * 0.8, for: 0.5, gain: 0.09, type: "sawtooth" })); tone(c, { f: 110, to: 36, at: 0.05, for: 0.6, gain: 0.6 }); },
  scream: (c) => { for (let i = 0; i < 9; i++) { const f = 760 + 420 * Math.sin((i / 8) * Math.PI * 0.8) + (i % 2) * 70; tone(c, { f, to: f * 1.06, at: i * 0.1, for: 0.17, gain: 0.17, type: "sawtooth" }); tone(c, { f: f * 1.5, at: i * 0.1, for: 0.16, gain: 0.07, type: "square" }); hiss(c, { at: i * 0.1, for: 0.16, gain: 0.22, f: f * 2.4, q: 3 }); } },
  step: (c) => [587, 880].forEach((f, i) => tone(c, { f, at: i * 0.1, for: 0.3, gain: 0.07 })),
} satisfies Record<string, (c: AudioContext) => void>;

/** One take is picked at random, so no two footsteps are alike. `beats` repeats it, in seconds from now. */
const RECORDED: Partial<Record<keyof typeof SOUNDS, { takes: string[]; gain: number; beats?: number[]; also?: true }>> = {
  thunder: { takes: ["thunder-1", "thunder-2"], gain: 0.75 }, creak: { takes: ["creak"], gain: 0.22 }, scream: { takes: ["scream"], gain: 0.5 },
  tread: { takes: ["tread-1", "tread-2", "tread-3"], gain: 0.6 }, steps: { takes: ["tread-1", "tread-2", "tread-3"], gain: 0.16, beats: [0, 0.32, 0.64, 0.96, 1.28] },
  slam: { takes: ["slam"], gain: 0.7 }, fall: { takes: ["fall"], gain: 0.8 }, stab: { takes: ["blow"], gain: 0.8, also: true },
};
const takes = new Map<string, AudioBuffer>();
async function loadRecordings(c: AudioContext) {
  await Promise.all([...new Set(Object.values(RECORDED).flatMap((r) => r.takes))].filter((t) => !takes.has(t)).map(async (t) => {
    const file = await fetch(`/sounds/${t}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    if (file) takes.set(t, await c.decodeAudioData(file));
  })).catch(() => { /* the synthesised versions stand in */ });
}

/** `rate` below 1 makes a recording deeper. */
export function play(name: keyof typeof SOUNDS, rate = 1) {
  const c = engine();
  if (!c || !volumes.effects) return;
  const real = RECORDED[name];
  if (!real || !real.takes.every((t) => takes.has(t)) || real.also) SOUNDS[name](c);
  if (!real) return;
  for (const at of real.beats ?? [0]) {
    const buffer = takes.get(real.takes[Math.floor(Math.random() * real.takes.length)]);
    if (!buffer) return;
    const source = new AudioBufferSourceNode(c, { buffer, playbackRate: rate * (0.97 + Math.random() * 0.06) });
    source.connect(new GainNode(c, { gain: real.gain })).connect(effects);
    source.start(c.currentTime + at);
  }
}

/** Plays one recorded line, and settles when it has been heard. */
export async function playLine(file: ArrayBuffer, stop: AbortSignal): Promise<void> {
  const c = engine();
  if (!c) return;
  const buffer = await c.decodeAudioData(file);
  if (stop.aborted) return;
  await new Promise<void>((over) => {
    const source = new AudioBufferSourceNode(c, { buffer });
    source.onended = () => over();
    stop.addEventListener("abort", () => { source.stop(); over(); }, { once: true });
    source.connect(voices); source.start();
  });
}

/** A murmur in each suspect's own pitch while their answer appears. */
export function speak(who: string, syllables: number) {
  const c = engine();
  if (!c) return;
  const pitch = 120 + ([...who].reduce((n, x) => n + x.charCodeAt(0), 0) % 9) * 16;
  for (let i = 0; i < Math.min(syllables, 12); i++) {
    const f = pitch * (0.9 + Math.random() * 0.3);
    tone(c, { f, to: f * 0.92, at: i * 0.085, for: 0.075, gain: 0.05, type: "square" });
  }
}

export const setVolumes = (next: Volumes) => {
  volumes = next;
  write("volumes", next);
  if (!next.music && !next.effects && !next.voices) { void context?.close(); context = null; }
  else if (engine()) { effects.gain.setTargetAtTime(next.effects, context!.currentTime, 0.05); music.gain.setTargetAtTime(next.music, context!.currentTime, 0.1); voices.gain.setTargetAtTime(next.voices * 1.4, context!.currentTime, 0.05); }
  listeners.forEach((f) => f());
};
export const useVolumes = () => [useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => volumes), setVolumes] as const;

/** Buttons click, and the first click or key of a visit brings in the music. A hidden tab falls silent. */
export function listenForClicks() {
  document.addEventListener("click", (e) => {
    engine();
    const target = (e.target as Element).closest?.("button, a, summary, label");
    if (target) play(target.matches(".rail a, .tool") ? "page" : "click");
  });
  document.addEventListener("keydown", () => void engine());
  document.addEventListener("visibilitychange", () => void (document.hidden ? context?.suspend() : context?.resume()));
  window.addEventListener("lightning", () => setTimeout(() => context && play("thunder"), 500));
}
