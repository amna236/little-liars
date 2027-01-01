// How smooth is it? Frame times in the film, the house and a question, at full speed and with the processor slowed 4 times.
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://127.0.0.1:8000";
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const cdp = await page.context().newCDPSession(page);
const sample = (seconds) => page.evaluate((seconds) => new Promise((done) => {
  const frames = []; let last = performance.now(); const end = last + seconds * 1000;
  requestAnimationFrame(function tick(now) { frames.push(now - last); last = now; if (now < end) requestAnimationFrame(tick); else { frames.shift(); frames.sort((a, b) => a - b); done({ fps: Math.round(1000 / (frames.reduce((a, b) => a + b) / frames.length)), p95: Math.round(frames[Math.floor(frames.length * 0.95)]), worst: Math.round(frames.at(-1)) }); } });
}), seconds);
await page.goto(base);
await page.getByRole("button", { name: "New case" }).click();
await page.waitForURL(/case\//);
const id = page.url().match(/case\/([^/]+)/)[1];
const { suspects, rooms, times } = await (await page.request.get(`${base}/api/cases/${id}/briefing`)).json();
for (const r of rooms) await page.request.post(`${base}/api/cases/${id}/evidence/search`, { data: { room_id: r.id } });
for (const s of suspects) for (const t of times) await page.request.post(`${base}/api/cases/${id}/interrogate`, { data: { suspect_id: s.id, question: "location", time: t.time } });
for (const slow of [1, 4]) {
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
  const out = {};
  await page.goto(`${base}/#/case/${id}/briefing`); await page.reload(); await page.getByRole("heading", { level: 1 }).waitFor();
  await page.goto(`${base}/#/case/${id}/intro`); await page.waitForTimeout(3000); out.film = await sample(6);
  await page.goto(`${base}/#/case/${id}/house`); await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Play the evening" }).click(); out.house = await sample(6);
  await page.goto(`${base}/#/case/${id}/question/${suspects[0].id}`); await page.waitForTimeout(1200);
  const measured = sample(3); await page.getByRole("button", { name: "Any reason to kill?" }).click(); out.question = await measured;
  console.log(slow === 1 ? "full speed " : "4x slower  ", JSON.stringify(out));
}
await browser.close();
