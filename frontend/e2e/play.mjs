// Plays a whole case through the real interface: node e2e/play.mjs [url]
// Needs the backend running with LITTLE_LIARS_DEBUG=true and the game built.
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const base = process.argv[2] ?? "http://127.0.0.1:8000";
const shots = new URL("./shots/", import.meta.url);
mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const problems = [];
const pages = {};

async function open(name, viewport, options = {}) {
  const context = await browser.newContext({ viewport, ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  page.on("console", (m) => { if (m.type() === "error" && !/403|404|\b409\b|Case not found/.test(m.text())) problems.push(`${name} console: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => problems.push(`${name} crash at ${page.url().split("/").at(-1)}: ${e.stack?.slice(0, 700)}`));
  let pending = 0;
  const api = (step) => (r) => { if (r.url().includes("/api/")) pending += step; };
  page.on("request", api(1)); page.on("requestfinished", api(-1)); page.on("requestfailed", api(-1));
  /** Until the page has had every answer and drawn it. */
  const settled = async () => { for (let quiet = 0; quiet < 3;) { await page.waitForTimeout(60); quiet = pending ? 0 : quiet + 1; } };
  const shot = async (label, settle = 900) => {
    await page.waitForTimeout(settle);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) problems.push(`${name}/${label}: page is ${wide}px too wide`);
    await page.screenshot({ path: fileURLToPath(new URL(`${name}-${label}.png`, shots)) });
  };
  pages[name] = page;
  return { context, page, shot, settled };
}
const nav = (page, label) => page.getByRole("navigation", { name: "Investigation" }).getByRole("link", { name: label }).click();
const check = (ok, message) => { if (!ok) problems.push(message); };

async function play() {
  const { page, shot } = await open("desktop", { width: 1440, height: 900 });
  await page.goto(base);
  await shot("title", 2500);
  await page.evaluate(() => window.dispatchEvent(new Event("lightning")));
  await shot("title-lightning", 540);
  await page.getByRole("button", { name: "New case" }).click();
  await page.getByRole("link", { name: "Skip" }).click();
  await page.getByRole("article").getByRole("link", { name: "Enter the house" }).waitFor();
  const id = page.url().match(/case\/(\w+)/)[1];
  await shot("briefing");
  await page.getByRole("article").getByRole("link", { name: "Enter the house" }).click();
  await page.getByRole("button", { name: /^Search the/ }).waitFor();
  await shot("house-start", 2000);

  // Question everyone about every hour and room.
  const { suspects, times, rooms } = await (await page.request.get(`${base}/api/cases/${id}/briefing`)).json();
  await nav(page, "Question");
  const answered = () => page.waitForResponse((r) => r.url().endsWith("/interrogate"));
  // Two through the interface, the others through the API at the same time to keep the run short.
  const { weapons } = await (await page.request.get(`${base}/api/cases/${id}/briefing`)).json();
  const others = (async () => {
    for (const s of suspects.slice(2)) for (const q of [...times.map((t) => ({ question: "location", time: t.time })), ...rooms.map((r) => ({ question: "observation", room_id: r.id })), ...weapons.map((w) => ({ question: "object", weapon_id: w.id })), { question: "motive" }]) {
      const r = await page.request.post(`${base}/api/cases/${id}/interrogate`, { data: { suspect_id: s.id, ...q } });
      check(r.ok(), `question by API: ${r.status()}`);
    }
  })();
  for (const s of suspects.slice(0, 2)) {
    await page.getByRole("navigation", { name: "Suspects" }).getByRole("link", { name: s.name.split(" ")[0] }).click();
    await page.getByRole("heading", { level: 1, name: s.name }).waitFor();
    for (const t of times) await Promise.all([answered(), page.getByRole("button", { name: t.label, exact: true }).click()]);
    await page.getByRole("button", { name: "Who did you see?" }).click();
    for (const r of rooms) await Promise.all([answered(), page.getByRole("button", { name: r.name, exact: true }).click()]);
    await page.getByRole("button", { name: "Did you see a weapon?" }).click();
    for (const w of await page.getByRole("group", { name: "Which one?" }).getByRole("button").all()) await Promise.all([answered(), w.click()]);
    await Promise.all([answered(), page.getByRole("button", { name: "Any reason to kill?" }).click()]);
  }
  await others;
  await page.reload();
  await page.getByRole("heading", { level: 1, name: suspects[1].name }).waitFor();
  await shot("question");

  await nav(page, "House");
  for (const r of rooms) {
    await page.getByRole("group", { name: "Rooms" }).getByRole("button", { name: r.name }).click();
    await Promise.all([page.waitForResponse((x) => x.url().endsWith("/search")), page.getByRole("button", { name: /^Search the/ }).click()]);
  }
  await shot("house", 2500);
  await nav(page, "Timeline");
  await page.locator(".slot.is-conflicting").first().click();
  await shot("timeline");
  await nav(page, "Board");
  await page.locator(".pinned").first().waitFor();
  await shot("board", 1600);
  // Cards move by keyboard as well as by dragging, and the move is remembered.
  const card = page.locator(".pinned").first();
  const before = await card.boundingBox();
  await card.focus();
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  check((await card.boundingBox()).y > before.y + 10, "arrow key did not move a card");
  // Away from the nearer edge first: a card stops at the edge of the board.
  for (const way of before.x < 500 ? [1, -1, 1] : [-1, 1, -1]) {
    const box = await card.boundingBox();
    const [x, y] = [box.x + 90, box.y + 60];
    await page.mouse.move(x, y);
    await page.mouse.down();
    // At a hand's pace: a drag that starts and ends within one frame is not a drag.
    for (let i = 1; i <= 6; i++) { await page.mouse.move(x + way * i * 16, y + way * i * 6); await page.waitForTimeout(30); }
    await page.mouse.up();
    await page.waitForTimeout(400);
    const moved = way * ((await card.boundingBox()).x - box.x);
    check(moved > 60, `drag moved a card ${Math.round(moved)}px instead of about 96px`);
  }
  await nav(page, "Assistant");
  await page.getByRole("button", { name: "Ask for their view" }).click();
  await page.getByRole("heading", { name: /clues point to/ }).waitFor();
  await shot("assistant");

  // Confront until nothing is contradicted.
  const outcomes = [];
  for (let n = 0; n < 12; n++) {
    await nav(page, "Board");
    await page.waitForTimeout(500);
    const picks = page.locator(".conflict-pick");
    if (!(await picks.count())) break;
    // A suspect who held firm leaves the contradiction open; clicking it again would close it.
    if ((await picks.first().getAttribute("aria-pressed")) !== "true") await picks.first().click();
    const buttons = page.getByRole("button", { name: /^Confront/ });
    await buttons.first().waitFor();
    await buttons.nth(n % (await buttons.count())).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    outcomes.push(await dialog.getByRole("heading").innerText());
    console.log("confronted:", outcomes.at(-1));
    if (n === 0 || outcomes.at(-1) === "A confession") await shot(`outcome-${outcomes.at(-1).split(" ").at(-1)}`, 2500);
    await dialog.getByRole("button", { name: "Continue" }).click();
    await dialog.waitFor({ state: "hidden" });
  }
  await page.getByRole("link", { name: "Minds" }).click();
  await page.getByRole("button", { name: "Show me anyway" }).click();
  await page.getByRole("heading", { name: "Truth and story" }).waitFor();
  await shot("mind");

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Save" }).click()]);
  const save = await download.path();
  const clues = await (await page.request.get(`${base}/api/cases/${id}/deductions`)).json();
  const { evidence } = await (await page.request.get(`${base}/api/cases/${id}/evidence`)).json();
  const b = await (await page.request.get(`${base}/api/cases/${id}/briefing`)).json();
  const named = (list, x) => list.find((e) => e.id === x).name;
  const killer = clues.best_explanation[0];
  await page.getByRole("link", { name: "Accuse" }).click();
  await page.getByRole("radio", { name: named(b.suspects, killer) }).check();
  await page.getByRole("button", { name: named(b.weapons, evidence.find((e) => e.fact.predicate === "murder_weapon").fact.args[0]) }).click();
  await page.getByRole("button", { name: named(b.motives, evidence.find((e) => e.fact.predicate === "motive" && e.fact.args[0] === killer).fact.args[1]) }).click();
  await shot("accuse");
  await page.getByRole("button", { name: "Make the accusation" }).click();
  await page.getByRole("heading", { name: "Case closed" }).waitFor();
  await shot("verdict", 1800);
  await page.reload();
  await page.getByRole("heading", { name: "Case closed" }).waitFor();

  // Load the save over the finished case: it is open again.
  await page.goto(`${base}/#/`);
  page.once("dialog", (d) => d.accept());
  await page.locator("input[type=file]").setInputFiles(save);
  await page.getByRole("link", { name: "Accuse" }).waitFor();
  check((await (await page.request.get(`${base}/api/cases/${id}`)).json()).status === "open", "loading a save did not reopen the case");
  return id;
}

/** Does only what the guide says, then accuses whoever the notes point to. */
async function beginner(level) {
  const { page, shot, settled } = await open(`beginner-${level}`, { width: 1440, height: 900 }, { reducedMotion: "reduce" });
  await page.goto(base);
  await page.getByRole("radio", { name: new RegExp(level) }).check();
  await page.getByRole("button", { name: "New case" }).click();
  await page.getByRole("link", { name: "Skip" }).click();
  const coach = page.getByRole("region", { name: "Guide" });
  let clicks = 0;
  for (; clicks < 60; clicks++) {
    let done = null;
    const title = await coach.locator("strong").innerText();
    if (/Name the killer/.test(title)) break;
    if (await coach.locator("a.button").count()) await coach.locator("a.button").click();
    await settled();
    if (/Read the case|Compare/.test(title)) continue;
    // The glowing control: a tab may need opening before the button inside it.
    for (let i = 0; i < 3; i++) {
      const target = page.locator("main .is-hinted").last();
      await target.waitFor();
      const opensMore = await target.evaluate((el) => !!el.closest(".modes, .room-tabs"));
      if (!opensMore && clicks === 4) await shot("hint", 100);
      const answer = opensMore ? null : page.waitForResponse((r) => /interrogate|search|confront/.test(r.url()));
      await target.click();
      if (opensMore) { await settled(); continue; }
      done = answer;
      await answer;
      break;
    }
    if (/confront/.test((await done)?.url() ?? "")) { const dialog = page.getByRole("dialog"); await dialog.getByRole("button", { name: "Continue" }).click(); await dialog.waitFor({ state: "hidden" }); }
    await settled();
  }
  await nav(page, "Notes");
  await page.locator(".file").first().waitFor();
  await shot("notes");
  const files = await page.locator(".file").evaluateAll((all) => all.map((f) => ({ name: f.querySelector("h2").textContent, score: f.querySelectorAll(".is-points").length + (/Confessed/.test(f.textContent) ? 3 : 0), motive: f.querySelector(".check-row dd").textContent })));
  const best = files.sort((x, y) => y.score - x.score)[0];
  const weapon = await page.locator(".crime li").nth(2).locator("strong").innerText();
  await page.getByRole("link", { name: "Accuse" }).click();
  await page.getByRole("radio", { name: best.name }).check();
  await page.getByRole("button", { name: weapon }).click();
  await page.getByRole("button", { name: best.motive }).click();
  await page.getByRole("button", { name: "Make the accusation" }).click();
  await page.locator(".result h1").waitFor();
  const won = (await page.locator(".result h1").innerText()) === "Case closed";
  console.log(`beginner, ${level}: ${won ? "solved" : "FAILED"} in ${clicks} guided clicks (${files.map((f) => f.score).join(", ")})`);
  check(won, `the guide led a beginner to the wrong person on ${level}`);
}

/** Watches the opening murder to the end, on a desktop and on a phone. */
async function intro() {
  await Promise.all([["intro", { width: 1440, height: 900 }], ["phone-intro", { width: 390, height: 844 }]].map(async ([name, size]) => {
    const { page, shot } = await open(name, size);
    const asked = [];
    await page.goto(base);
    page.on("request", (r) => { if (r.url().includes("/api/")) asked.push(new URL(r.url()).pathname); });
    await page.getByRole("button", { name: "New case" }).click();
    for (const beat of ["storm", "alone", "dark", "turn", "strike", "fallen", "leave"]) { await page.locator(`.film[data-beat="${beat}"]`).waitFor(); await shot(beat, beat === "strike" ? 350 : beat === "leave" ? 1200 : 1900); }
    await page.getByRole("heading", { name: /^Who killed/ }).waitFor();
    await shot("end", 1500);
    check(asked.every((p) => /\/(generate|briefing|voice|[0-9a-f]{32})$/.test(p)), `the film asked for more than the briefing: ${asked}`);
    await page.getByRole("link", { name: "Open the case file" }).click();
    await page.getByRole("article").getByRole("link", { name: "Enter the house" }).waitFor();
  }));
}

async function phone() {
  const { page, shot } = await open("phone", { width: 390, height: 844 }, { reducedMotion: "reduce", hasTouch: true });
  await page.goto(base);
  await shot("title", 2000);
  // A medium case with every room searched and everyone asked where they were.
  const post = async (path, data) => { const r = await page.request.post(`${base}/api/cases${path}`, { data }); check(r.ok(), `phone setup ${path}: ${r.status()}`); return r.json(); };
  const id = (await post("/generate", { difficulty: "medium" })).case_id;
  const { suspects, times, rooms } = await (await page.request.get(`${base}/api/cases/${id}/briefing`)).json();
  for (const r of rooms) await post(`/${id}/evidence/search`, { room_id: r.id });
  for (const s of suspects) for (const t of times) await post(`/${id}/interrogate`, { suspect_id: s.id, question: "location", time: t.time });
  for (const view of ["briefing", "house", "question", "notes", "board", "timeline", "assistant", "accuse", "mind"]) { await page.goto(`${base}/#/case/${id}/${view}`); await shot(view, view === "house" ? 2200 : view === "board" ? 1700 : 900); }
  await page.goto(`${base}/#/case/doesnotexist/house`);
  await page.getByRole("heading", { name: "This case can't be opened" }).waitFor({ timeout: 8000 });
}

const only = process.argv[3]?.split(",");
await Promise.all([play, phone, intro, function easy() { return beginner("Easy"); }, function medium() { return beginner("Medium"); }, function hard() { return beginner("Hard"); }].filter((run) => !only || only.includes(run.name)).map((run) => run().catch((e) => problems.push(`${run.name} stopped: ${e.message.slice(0, 600)}`))));
if (problems.length) await Promise.all(Object.entries(pages).map(([n, p]) => p.screenshot({ path: fileURLToPath(new URL(`failed-${n}.png`, shots)) }).catch(() => {})));
await browser.close();
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join("\n")}` : `OK: ${process.argv[3] ?? "everything"} played with no problems`);
process.exit(problems.length ? 1 : 0);
