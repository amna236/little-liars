// Plays every sound in a real browser and checks that it makes a signal, and that it isn't clipped.
import { chromium } from "playwright-core";
import { createServer } from "vite";
const server = await createServer({ server: { port: 5199 }, logLevel: "error" });
await server.listen();
const browser = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
const page = await browser.newPage();
await page.addInitScript(() => {
  localStorage.setItem("little-liars:volumes", JSON.stringify({ music: 0, effects: 0.8, voices: 1 }));
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) { const tap = this.context.createAnalyser(); tap.fftSize = 2048; connect.call(this, tap); (window.taps ??= []).push(tap); }
    return connect.call(this, to, ...rest);
  };
});
const recordings = new Set();
page.on("response", (r) => { if (/\/sounds\/.*mp3/.test(r.url()) && r.ok() && r.headers()["content-type"]?.startsWith("audio")) recordings.add(r.url()); });
await page.goto("http://localhost:5199/");
await page.mouse.click(5, 5);
const names = ["click", "page", "search", "find", "nothing", "tick", "steps", "clash", "slam", "shaken", "confession", "won", "lost", "step", "thunder", "creak", "tread", "rise", "stab", "fall", "scream", "speak"];
const peaks = await page.evaluate(async (names) => {
  const { play, speak } = await import("/src/lib/sound.ts");
  const out = {};
  // The first sound opens the audio device, which can take a second: measure once its clock is running.
  play("click");
  const limit = performance.now() + 10000;
  while (!(window.taps?.[0]?.context.currentTime > 0.5) && performance.now() < limit) await new Promise((r) => setTimeout(r, 50));
  await new Promise((r) => setTimeout(r, 1500)); // the recordings load after the first sound
  for (const n of names) {
    n === "speak" ? speak("ali", 6) : play(n);
    let peak = 0; const data = new Float32Array(2048); const end = performance.now() + 700;
    while (performance.now() < end) { for (const t of window.taps ?? []) { t.getFloatTimeDomainData(data); for (const v of data) peak = Math.max(peak, Math.abs(v)); } await new Promise((r) => setTimeout(r, 15)); }
    out[n] = +peak.toFixed(3); await new Promise((r) => setTimeout(r, 1100));
  }
  return out;
}, names);
console.log(peaks);
// The music, calm and then tense, through a whole build-up and its crash.
const music = await page.evaluate(async () => {
  const { setVolumes } = await import("/src/lib/sound.ts");
  const { setTension } = await import("/src/lib/music.ts");
  const out = {};
  setVolumes({ music: 0.7, effects: 0, voices: 0 });
  await new Promise((r) => setTimeout(r, 3500));
  for (const [name, tension, seconds] of [["calm", 0.3, 5], ["tense", 1, 20]]) {
    setTension(tension);
    let peak = 0, sum = 0, n = 0; const data = new Float32Array(2048); const end = performance.now() + seconds * 1000;
    while (performance.now() < end) { for (const t of window.taps) { t.getFloatTimeDomainData(data); for (const v of data) { peak = Math.max(peak, Math.abs(v)); sum += v * v; n++; } } await new Promise((r) => setTimeout(r, 30)); }
    out[name] = { peak: +peak.toFixed(3), loudness: +Math.sqrt(sum / n).toFixed(4) };
  }
  setVolumes({ music: 0, effects: 0, voices: 0 });
  return out;
});
console.log(music);
const bad = names.filter((n) => !(peaks[n] > 0.003 && peaks[n] < 1));
for (const [k, m] of Object.entries(music)) if (!(m.loudness > 0.005 && m.peak < 1)) bad.push(`music, ${k}`);
if (recordings.size !== 10) bad.push(`only ${recordings.size} of 10 recordings loaded`);
if (!(music.tense.loudness > music.calm.loudness)) bad.push("music does not build");
console.log(bad.length ? `PROBLEM: ${bad.join(", ")}` : "OK: every sound is audible");
await browser.close(); await server.close(); process.exit(bad.length ? 1 : 0);
