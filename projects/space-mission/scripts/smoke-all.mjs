// Headless smoke test: opens every scene and panel on desktop (1280x800) and mobile (390x844) and fails on page errors.
// Usage: node scripts/smoke-all.mjs [url] [--shots dir]        (default url http://127.0.0.1:8080/?welcome=0)
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { browserLaunchOptions } from "./browser-launch.mjs";
import { captureViewport } from "./capture-viewport.mjs";

const args = process.argv.slice(2);
const url = args.find((a) => a.startsWith("http")) ?? "http://127.0.0.1:8080/?welcome=0";
const shotsDir = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : null;
if (shotsDir) mkdirSync(shotsDir, { recursive: true });
const only = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;

const NOISE = /fonts\.(googleapis|gstatic)|ERR_(NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|TUNNEL_CONNECTION_FAILED|CONNECTION_REFUSED)|net::|favicon|__grok|grok\.com|Failed to load resource/i;
const results = [];
const fail = (msg) => results.push({ ok: false, msg });
const pass = (msg) => results.push({ ok: true, msg });

async function run(label, viewport, hasTouch) {
  const browser = await chromium.launch(browserLaunchOptions());
  const ctx = await browser.newContext({ viewport, hasTouch, isMobile: hasTouch, deviceScaleFactor: hasTouch ? 2 : 1 });
  const page = await ctx.newPage();
  let current = "boot";
  page.on("pageerror", (e) => fail(`[${label}] ${current}: pageerror ${e.message.split("\n")[0]}`));
  page.on("console", (m) => { if (m.type() === "error" && !NOISE.test(m.text())) fail(`[${label}] ${current}: console.error ${m.text().slice(0, 160)}`); });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas", { timeout: 20000 });
  await page.waitForFunction(() => window.__apsisIds?.scenes.length && window.__apsisEarth);
  await page.waitForTimeout(900);
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) fail(`[${label}] sandbox: horizontal overflow`);
  else pass(`[${label}] sandbox renders`);

  // the Explore menu lists every group
  await page.waitForSelector("[data-world]");
  await page.getByRole("button", { name: "Menu" }).click();
  const menuText = await page.$eval('[role="menu"]', (el) => el.textContent ?? "");
  for (const w of ["Starships", "Journeys", "Drop things", "Spacetime fabric", "Missions", "Earth", "Milky Way", "Universe", "More"]) menuText.includes(w) ? pass(`[${label}] menu has ${w}`) : fail(`[${label}] menu missing ${w}`);
  const groups = await page.$$eval('[role="menu"] h3', (els) => els.map((e) => e.textContent));
  for (const g of ["Solar System", "Spacecraft", "Galaxy", "Universe", "Relativity", "Physics Lab", "Codex", "Campaign", "Teacher / Student", "Settings"]) {
    groups.includes(g) ? pass(`[${label}] menu group ${g}`) : fail(`[${label}] menu group missing: ${g}`);
  }
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  const ids = await page.evaluate(() => ({ scenes: window.__apsisIds?.scenes ?? [], panels: window.__apsisIds?.panels ?? [] }));
  const scenes = (only ?? ids.scenes).filter((s) => ids.scenes.includes(s));
  const panels = (only ?? ids.panels).filter((p) => ids.panels.includes(p));
  for (const id of scenes) {
    current = `scene ${id}`;
    await page.evaluate((i) => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: i, full: true } })), id);
    await page.waitForTimeout(1300); // transition (900 ms) + first frames
    const info = await page.evaluate((i) => {
      const layer = document.querySelector(`[data-scene="${i}"]:not([data-world] *)`);
      if (!layer) return { mounted: false };
      const r = layer.getBoundingClientRect();
      const canv = layer.querySelectorAll("canvas").length;
      const text = (layer.textContent || "").trim().length;
      return { mounted: true, w: r.width, h: r.height, canv, text, over: document.documentElement.scrollWidth > window.innerWidth + 1, layers: document.querySelectorAll("[data-scene]:not([data-world] *)").length };
    }, id);
    if (!info.mounted) { fail(`[${label}] ${current}: did not mount`); continue; }
    if (info.layers !== 1) fail(`[${label}] ${current}: ${info.layers} layers still mounted after transition`);
    if (info.text < 5 && info.canv === 0) fail(`[${label}] ${current}: blank`);
    if (info.over) fail(`[${label}] ${current}: horizontal overflow`);
    if (shotsDir) await captureViewport(page, `${shotsDir}/${label}-${id.replace(/[^a-z0-9]+/gi, "_")}.png`);
    await page.keyboard.press("Escape"); // Esc exits
    const gone = await page.waitForFunction((i) => !!document.querySelector("[data-world]") && !document.querySelector(`[data-scene="${i}"]:not([data-world] *)`), id, { timeout: 6000 }).then(() => true, () => false);
    const left = gone ? 0 : 1;
    left === 0 ? pass(`[${label}] ${id} opens, renders, Esc exits`) : fail(`[${label}] ${current}: Esc did not return to the zoom`);
    if (id === "campaign:welcome" && gone) {
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("apsis:open-panel", { detail: { id: "campaign:panel" } })));
      const campaign = page.locator('[data-apsis-panel="campaign:panel"]');
      await campaign.getByRole("tab", { name: "Save", exact: true }).click();
      await campaign.getByRole("button", { name: "Show welcome screen" }).click();
      const welcome = page.getByRole("dialog", { name: "Welcome to Apsis" });
      await welcome.waitFor();
      await page.keyboard.press("Escape");
      const dismissed = await welcome.waitFor({ state: "detached", timeout: 6000 }).then(() => true, () => false);
      const keptPanel = await campaign.isVisible();
      const seen = await page.evaluate(() => window.__apsisCampaign?.tracker.store.state.settings.welcomeSeen === true);
      dismissed && keptPanel && seen
        ? pass(`[${label}] Welcome overlay Esc dismisses only the dialog and retains its seen state`)
        : fail(`[${label}] Welcome overlay Esc did not preserve the underlying Campaign panel`);
      if (dismissed) await campaign.getByRole("button", { name: "Close campaign" }).click();
    }
  }
  for (const id of panels) {
    current = `panel ${id}`;
    await page.evaluate((i) => window.dispatchEvent(new CustomEvent("apsis:open-panel", { detail: { id: i } })), id);
    await page.waitForSelector(`[data-apsis-panel="${id}"]`, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(500); // lazy content
    const ok = await page.evaluate((i) => { const el = document.querySelector(`[data-apsis-panel="${i}"]`); return !!el && el.scrollWidth <= el.clientWidth + 1 && (el.textContent || "").length > 20; }, id);
    ok ? pass(`[${label}] panel ${id}`) : fail(`[${label}] ${current}: missing, empty or overflowing`);
    if (shotsDir) await captureViewport(page, `${shotsDir}/${label}-panel-${id.replace(/[^a-z0-9]+/gi, "_")}.png`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(150);
  }
  await browser.close();
}

await run("desktop", { width: 1280, height: 800 }, false);
await run("mobile", { width: 390, height: 844 }, true);
const bad = results.filter((r) => !r.ok);
for (const r of results) console.log(r.ok ? "ok  " : "FAIL", r.msg);
console.log(`\n${results.length - bad.length} passed, ${bad.length} failed`);
process.exit(bad.length ? 1 : 0);
