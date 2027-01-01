import { hiss, noise, tone } from "./sound";

/** Suspense music, composed as it plays. Tension (0 to 1) follows the investigation: it quickens the
 *  heartbeat, brings in the strings and thickens the wrong notes. */
let tension = 0.35;
export const setTension = (t: number) => { tension = t; };

const D2 = 73.42;
const note = (semitones: number, base = D2) => base * 2 ** (semitones / 12);
/** Where the bass sits, four bars each: home, a step too high, down, and a tritone away. */
const ROOTS = [0, 1, -4, 6];
/** The strings, in sixteenths: minor seconds and tritones around the root. */
const STRINGS = [0, 0, 1, 0, 6, 0, 1, 3, 0, 0, 1, 0, 7, 6, 3, 1];
/** A music box that has lost its place. */
const BOX = [12, null, 15, null, 18, null, 15, 13, null, null, 19, 18, null, 12, null, null];

function hall(c: AudioContext) {
  const buffer = c.createBuffer(2, c.sampleRate * 3.5, c.sampleRate);
  for (const channel of [0, 1]) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  }
  return new ConvolverNode(c, { buffer });
}

export function startMusic(c: AudioContext, bus: AudioNode, playing: () => boolean) {
  const out = new GainNode(c, { gain: 0 });
  out.gain.linearRampToValueAtTime(1, c.currentTime + 3);
  const far = new GainNode(c, { gain: 0.6 });
  out.connect(bus); far.connect(hall(c)).connect(out);

  // Rain on the roof, always there.
  const rain = new AudioBufferSourceNode(c, { buffer: noise, loop: true });
  rain.connect(new BiquadFilterNode(c, { type: "lowpass", frequency: 900 })).connect(new GainNode(c, { gain: 0.04 })).connect(out);
  rain.start();

  // The drone: slightly out of tune with itself, opening and closing like breath.
  const filter = new BiquadFilterNode(c, { type: "lowpass", frequency: 260, Q: 3 });
  filter.connect(new GainNode(c, { gain: 0.11 })).connect(out);
  const breath = new OscillatorNode(c, { frequency: 0.07 });
  breath.connect(new GainNode(c, { gain: 130 })).connect(filter.frequency);
  breath.start();
  const drone = [[0, 0], [0, 14], [12, -9]].map(([semi, detune]) => {
    const osc = new OscillatorNode(c, { type: "sawtooth", frequency: note(semi), detune });
    osc.connect(filter); osc.start();
    return { osc, semi };
  });

  // High strings, trembling, that rise out of nothing and stop.
  const swell = new GainNode(c, { gain: 0 });
  const shiver = new GainNode(c, { gain: 0.6 });
  const tremble = new OscillatorNode(c, { frequency: 7.5 });
  tremble.connect(new GainNode(c, { gain: 0.4 })).connect(shiver.gain);
  tremble.start();
  shiver.connect(new BiquadFilterNode(c, { type: "bandpass", frequency: 1300, Q: 0.8 })).connect(swell);
  swell.connect(out); swell.connect(far);
  for (const semi of [36, 37, 39, 42]) { const osc = new OscillatorNode(c, { type: "sawtooth", frequency: note(semi), detune: semi % 2 ? 11 : -7 }); osc.connect(shiver); osc.start(); }

  const scares = [
    // A floorboard, a whisper, and three knocks.
    (at: number) => tone(c, { out: far, f: 180, to: 420, at, for: 1.5, gain: 0.05, type: "sawtooth" }),
    (at: number) => { for (let i = 0; i < 7; i++) hiss(c, { out: far, at: at + i * 0.17 + Math.random() * 0.06, for: 0.16, gain: 0.2, f: 1800 + Math.random() * 2600, q: 4 }); },
    (at: number) => { for (let i = 0; i < 3; i++) { tone(c, { out: far, f: 150, to: 70, at: at + i * 0.38, for: 0.14, gain: 0.5 }); hiss(c, { out: far, at: at + i * 0.38, for: 0.05, gain: 0.3, f: 700 }); } },
  ];

  let step = 0;
  let next = c.currentTime + 0.3;
  const timer = setInterval(() => {
    if (c.state === "closed") return clearInterval(timer);
    if (c.state !== "running") return;
    if (!playing()) { next = c.currentTime + 0.1; return; }
    while (next < c.currentTime + 0.4) {
      const at = Math.max(0, next - c.currentTime);
      const [beat, bar] = [step % 16, Math.floor(step / 16)];
      const root = ROOTS[Math.floor(bar / 4) % ROOTS.length];
      if (step % 64 === 0) drone.forEach(({ osc, semi }) => osc.frequency.setTargetAtTime(note(root + semi), next, 0.8));
      // Heartbeat, twice as often once things get close.
      if (beat === 0 || (tension > 0.6 && beat === 8)) for (const [late, gain] of [[0, 0.5], [0.24, 0.32]]) tone(c, { out, f: 82, to: 42, at: at + late, for: 0.24, gain: gain * (0.45 + tension * 0.55) });
      // The clock in the hall.
      if (step % 4 === 0) hiss(c, { out: far, at, for: 0.03, gain: 0.12, f: step % 8 ? 3400 : 4600, q: 6 });
      if (tension > 0.4) tone(c, { out, f: note(12 + root + STRINGS[beat]), at, for: 0.13, gain: (beat % 4 ? 0.028 : 0.05) * (0.4 + tension), type: "sawtooth" });
      const box = BOX[beat];
      if (box !== null && bar % 4 < 2 && step % 2 === 0) { tone(c, { out: far, f: note(box + 12 + root), at, for: 1.4, gain: 0.07 }); tone(c, { out: far, f: note(box + 24 + root) * 1.005, at, for: 0.7, gain: 0.025 }); }
      // Every eighth bar the strings climb, stop dead, and something hits the floor.
      if (step % 128 === 80) {
        const rise = (48 * 60) / tempo() / 4;
        swell.gain.cancelScheduledValues(next);
        swell.gain.setValueAtTime(0.0001, next);
        swell.gain.exponentialRampToValueAtTime(0.05 + tension * 0.07, next + rise);
        swell.gain.linearRampToValueAtTime(0, next + rise + 0.05);
      }
      if (step && step % 128 === 0) { tone(c, { out, f: 78, to: 30, at, for: 1.8, gain: 0.5 }); hiss(c, { out: far, at, for: 0.5, gain: 0.3, f: 220 }); }
      if (step % 128 === 40) scares[Math.floor(Math.random() * scares.length)](at);
      step++;
      next += 60 / tempo() / 4;
    }
  }, 100);
}
const tempo = () => 62 + tension * 48;
