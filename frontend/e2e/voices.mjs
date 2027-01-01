// Asks every suspect three questions and checks that the natural voice speaks every sentence of every answer,
// how long the first word takes, and how long the pauses inside an answer are. Usage: node e2e/voices.mjs [address]
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://127.0.0.1:8000";
const browser = await chromium.launch({ channel: "chrome", args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
const problems = [];
page.on("pageerror", (e) => problems.push(e.message));
await page.addInitScript(() => {
  window.asked = []; window.heard = []; window.robot = 0;
  const get = window.fetch;
  window.fetch = async (url, ...rest) => {
    const r = await get(url, ...rest);
    if (String(url).includes("/voice/line")) { const q = new URL(url, location.href).searchParams; const size = r.ok ? (await r.clone().arrayBuffer()).byteLength : 0; window.asked.push({ text: q.get("text"), who: q.get("who"), seconds: size / 48000 }); }
    return r;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.heard.push({ at: performance.now(), seconds: this.buffer.duration }); return start.apply(this, a); };
  speechSynthesis.speak = () => { window.robot++; };
});
await page.goto(base);
await page.getByRole("button", { name: "New case" }).click();
await page.getByRole("link", { name: "Skip" }).click();
for (let i = 0; i < 60 && (await (await page.request.get(`${base}/api/voice`)).json()).status !== "ready"; i++) await page.waitForTimeout(500);
await page.waitForTimeout(1800);
const id = page.url().match(/case\/([^/]+)/)[1];
const { suspects, rooms } = await (await page.request.get(`${base}/api/cases/${id}/briefing`)).json();
const waits = [], pauses = [];
for (const [n, s] of suspects.entries()) {
  await page.evaluate((h) => { location.hash = h; }, `#/case/${id}/question/${s.id}`);
  await page.getByRole("heading", { level: 1, name: s.name }).waitFor();
  const press = async (name) => {
    await page.evaluate(() => { window.asked = []; window.heard = []; });
    const from = await page.evaluate(() => performance.now());
    await page.getByRole("button", { name, exact: true }).click();
    await page.locator(".subtitle").waitFor({ timeout: 5000 }).catch(() => problems.push(`${s.name}: no words on screen`));
    await page.locator(".subtitle").waitFor({ state: "detached", timeout: 60000 });
    const { asked, heard } = await page.evaluate(() => ({ asked, heard }));
    const lines = asked.map((a) => ({ ...a, at: heard.find((h) => Math.abs(h.seconds - a.seconds) < 0.002)?.at }));
    if (!lines.length || lines.some((l) => !l.at || !l.seconds)) problems.push(`${s.name}: a sentence was not heard`);
    const gaps = lines.slice(1).map((l, i) => l.at - lines[i].at - lines[i].seconds * 1000);
    waits.push(lines[0]?.at - from); pauses.push(...gaps);
    console.log(`${s.name}, first word after ${Math.round(waits.at(-1))} ms, pauses ${gaps.map(Math.round)}: ${lines.map((l) => l.text).join(" ")}`);
  };
  await press(["7:00 PM", "6:30 PM", "7:30 PM", "8:00 PM", "6:00 PM"][n]);
  await page.getByRole("button", { name: "Who did you see?" }).click(); await press(rooms[n].name);
  if (n < 2) await press("Any reason to kill?");
}
if (await page.evaluate(() => window.robot)) problems.push("the built-in voice was used");
console.log(`longest wait ${Math.round(Math.max(...waits))} ms, longest pause ${Math.round(Math.max(...pauses))} ms`);
console.log(problems.length ? `PROBLEMS\n${problems.join("\n")}` : "OK: every answer was spoken by the natural voice");
await browser.close(); process.exit(problems.length ? 1 : 0);
