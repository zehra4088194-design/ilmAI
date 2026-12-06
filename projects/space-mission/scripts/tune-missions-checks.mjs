// Detailed existing-control checks for Deep, Launch, Craft and Journeys.
// Navigation and controls use the actual menu/buttons. Range edits dispatch native
// input/change events; no simulator state or clock is accelerated by this script.
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
import { browserLaunchOptions } from "./browser-launch.mjs";
import { captureViewport } from "./capture-viewport.mjs";
import { SYSTEMS } from "../src/modules/deep/data/systems.ts";
import { STARS, NEBULAE } from "../src/modules/deep/data/stars.ts";
import { PHENOMENA } from "../src/modules/deep/data/phenomena.ts";
import { HAB_TARGETS, TRAPPIST_CHAIN } from "../src/modules/deep/missions.ts";
import { habitableZone } from "../src/modules/deep/physics.ts";
import { DRAKE_PRESETS } from "../src/modules/deep/drake.ts";
import { VEHICLES } from "../src/modules/launch/vehicles.ts";
import { SITES } from "../src/modules/launch/sites.ts";
import { ENGINES } from "../src/modules/launch/workshop.ts";
import { MISSIONS } from "../src/modules/launch/missions.ts";
import { FAILURES } from "../src/modules/launch/failures.ts";

const args = process.argv.slice(2);
const url = args.find((arg) => arg.startsWith("http")) ?? "http://127.0.0.1:8080/?welcome=0";
const only = args.includes("--vp") ? args[args.indexOf("--vp") + 1] : null;
const sections = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null;
const shots = args.includes("--shots") ? args[args.indexOf("--shots") + 1] : "/workspace/screenshots/apsis-tuning-missions";
assert.ok(shots.startsWith("/workspace/screenshots/"), "Screenshot output must remain under /workspace/screenshots/");
mkdirSync(shots, { recursive: true });
let passed = 0, failed = 0;
const escape = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

async function run(label, mobile) {
  const browser = await chromium.launch(browserLaunchOptions());
  const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("requestfailed", (request) => {
    if (request.url().startsWith(new URL(url).origin) && !/ERR_ABORTED/.test(request.failure()?.errorText ?? "")) errors.push(`Local asset: ${request.url()}`);
  });
  await context.addInitScript(() => {
    // Observe the labels actually painted on each canvas (used for far-side lander focus).
    const labels = new WeakMap();
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      const list = labels.get(this.canvas) ?? [];
      if (list.length > 300) list.shift();
      list.push(String(text)); labels.set(this.canvas, list);
      return fillText.call(this, text, ...args);
    };
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (x === 0 && y === 0 && w >= this.canvas.clientWidth && h >= this.canvas.clientHeight) labels.set(this.canvas, []);
      return fillRect.call(this, x, y, w, h);
    };
    window.__missionCanvasLabels = (canvas) => labels.get(canvas) ?? [];
  });
  const check = (title, condition) => {
    if (condition) { passed++; console.log(`ok   [${label}] ${title}`); }
    else { failed++; console.error(`FAIL [${label}] ${title}`); }
  };
  const scene = (id) => page.locator(`[data-scene="${id}"]:not([data-world] *)`).last();
  const panel = (id) => page.locator(`[data-apsis-panel="${id}"]`);
  const button = (root, name) => root.getByRole("button", { name, exact: typeof name === "string" });
  const range = (root, name) => root.getByRole("slider", { name: new RegExp(`^${escape(name)}`) });
  const setRange = async (control, value) => {
    await control.scrollIntoViewIfNeeded();
    await control.evaluate((input, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, String(next));
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  };
  const finiteText = async (root) => !/\b(?:NaN|undefined)\b/.test(await root.innerText());
  const fit = async (root) => root.evaluate((element) => element.scrollWidth <= element.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1);
  const shot = async (name) => captureViewport(page, `${shots}/${label}-${name}.png`);
  const close = async () => {
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("[data-apsis-panel]") && !Array.from(document.querySelectorAll("[data-scene]")).some((element) => !element.closest("[data-world]")), null, { timeout: 15000 });
  };
  const open = async (title, id, isPanel = false) => {
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const menu = page.getByRole("menu", { name: "Menu", exact: true });
    const more = menu.locator("summary").filter({ hasText: /^More/ });
    if (!await more.evaluate((element) => element.parentElement.open)) await more.click();
    await menu.getByRole("button", { name: title, exact: true }).click();
    const root = isPanel ? panel(id) : scene(id);
    await root.waitFor({ state: "visible" });
    // Mission Map labels its dialog and canvas; its heading belongs to the optional filter sheet.
    if (id !== "craft:mission-map") await root.getByRole("heading").first().waitFor({ state: "visible" });
    await page.waitForFunction((id) => {
      const layer = document.querySelector(`[data-scene="${id}"]:not([data-world] *)`);
      return !layer || !layer.querySelector("canvas") || Array.from(layer.querySelectorAll("canvas")).every((canvas) => canvas.width > 1 && canvas.height > 1);
    }, id);
    return root;
  };
  const digest = async (root) => root.locator("canvas").first().evaluate((canvas) => {
    const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
    let hash = 2166136261;
    for (let i = 0; i < data.length; i += 31) hash = Math.imul(hash ^ data[i], 16777619);
    return hash >>> 0;
  });
  const section = async (name, fn) => {
    if (sections && !sections.some((requested) => name === requested || name.startsWith(`${requested}-`))) return;
    try { await fn(); }
    catch (error) {
      check(`${name} interaction flow: ${error.message}`, false);
      console.error(error.stack);
      await shot(`${name}-failure`).catch(() => {});
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("apsis:close-all"))).catch(() => {});
      await close().catch(() => {});
    }
  };

  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__apsisEarth && window.__apsisIds?.scenes.includes("journeys:scene"), null, { timeout: 45000 });

    if (sections?.includes("targets")) await section("targets", async () => {
      const hit = async (control, title, checkbox = false) => {
        const target = checkbox ? control.locator("..") : control;
        await target.scrollIntoViewIfNeeded();
        const size = await target.evaluate((element) => { const r = element.getBoundingClientRect(); return { w: r.width, h: r.height }; });
        check(`${title} hit area ${size.w.toFixed(1)} × ${size.h.toFixed(1)} px`, size.w >= 43.5 && size.h >= 43.5);
        if (checkbox) {
          const before = await control.isChecked();
          await target.click({ position: { x: Math.max(2, size.w - 3), y: 3 } });
          check(`${title} label padding toggles its native checkbox`, await control.isChecked() !== before);
        }
      };
      let root = await open("Exoplanet Atlas", "deep:atlas");
      await hit(range(root, "Speed"), "Deep shared range");
      await button(root, "How is this calculated?").click();
      await hit(button(root, "Hide"), "Atlas Hide disclosure");
      await close();
      root = await open("Real systems in the sandbox", "deep:sandbox", true);
      await hit(root.getByRole("checkbox"), "Deep clear-spawn checkbox", true);
      await close();
      root = await open("Mission Map", "craft:mission-map");
      await hit(range(root, "Timeline,"), "Craft timeline range");
      await hit(button(root, "Now"), "Craft Now");
      await button(root, "Filters & list").click();
      await hit(button(root.locator('[aria-label="Status and crew filter"]'), "all"), "Craft short filter chip");
      await close();
      root = await open("Rocket Launch Simulator", "launch-scene");
      await button(root, "Advanced").click();
      await hit(range(root, "Payload:"), "Launch shared range");
      await hit(root.getByRole("checkbox"), "Launch setup bucket checkbox", true);
      await hit(root.locator("summary").filter({ hasText: /^Missions$/ }), "Launch Missions disclosure");
      await root.getByRole("tab", { name: "Workshop", exact: true }).click();
      await hit(root.getByRole("checkbox", { name: "Payload fairing", exact: true }), "Workshop fairing checkbox", true);
      await hit(root.getByRole("checkbox", { name: "Throttle bucket at max-Q", exact: true }), "Workshop bucket checkbox", true);
      await root.getByRole("tab", { name: "Missions", exact: true }).click();
      await hit(root.locator("summary").first(), "Launch mission Hint disclosure");
      await button(root, "Start mission").first().click();
      await hit(root.locator("summary").filter({ hasText: /^Hint$/ }), "Launch setup Hint disclosure");
      await button(root, "Start countdown (T-2 days)").click();
      await hit(button(root, "1x"), "Launch short rate control");
      await close();
      root = await open("Journeys", "journeys:scene");
      await root.locator('[data-journey-destination="moon"]').click();
      await hit(root.locator("summary"), "Journey model disclosure");
      await close();
    });

    await section("deep", async () => {
      let root = await open("Exoplanet Atlas", "deep:atlas");
      await button(root, "Pause").click();
      for (const system of SYSTEMS) {
        await button(root, system.name).click();
        check(`Exoplanet Atlas selects ${system.name}`, await root.locator("aside h3").innerText() === system.planets[system.id === "trappist1" ? 3 : 0].name && await finiteText(root));
        await button(root, "Log scale").click();
        await button(root, "Log scale").click();
      }
      await button(root, "TRAPPIST-1").click();
      await button(root, "Habitable zone").click();
      check("Exoplanet HZ toggle changes state", await button(root, "Habitable zone").getAttribute("aria-pressed") === "false");
      await button(root, "How is this calculated?").click();
      check("Habitability explanation opens", await root.locator("aside code").isVisible());
      await setRange(range(root, "Speed"), 2);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await button(root, "Play").click();
      check("Exoplanet Play remains usable with reduced motion enabled", await button(root, "Pause").isVisible());
      await button(root, "Pause").click();
      const pausedAtlas = await digest(root);
      await page.waitForTimeout(240);
      check("Exoplanet Pause freezes all canvas animation", await digest(root) === pausedAtlas);
      check("Exoplanet Atlas fits viewport", await fit(root));
      await shot("deep-atlas");
      await close();

      root = await open("Planet Formation Lab", "deep:formation");
      await setRange(range(root, "Starting orbit"), 7);
      await button(root, "Saturn").first().click();
      check("Formation preview follows changed starting orbit", /7(?:\.0)? AU/.test(await root.locator("aside").innerText()));
      await button(root, "Jupiter").first().click();
      await setRange(range(root, "Disc mass"), 0);
      await setRange(range(root, "Disc viscosity"), -3);
      await button(root, "Show result").click();
      await root.getByText(/Hot Jupiter delivered|disc dissolved first|got there/).waitFor();
      check("Formation computes an outcome from selected parameters", await finiteText(root));
      await setRange(range(root, "Starting orbit"), 5);
      check("Changed formation setup clears its old outcome", await root.getByText(/Hot Jupiter delivered|disc dissolved first|got there/).count() === 0);
      await button(root, "Ring gaps & snow line").click();
      for (const name of ["Neptune", "Saturn", "Jupiter", "3 Jupiters"]) { await button(root.locator("aside"), name).click(); check(`Formation ring mass ${name}`, await button(root.locator("aside"), name).getAttribute("aria-pressed") === "true"); }
      await button(root, "Migrate a hot Jupiter").click();
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await button(root, "Run").click();
      check("Running experiment locks its configuration", await range(root, "Starting orbit").isDisabled() && await button(root.locator("aside"), "Saturn").isDisabled());
      await button(root, "Reset").click();
      check("Formation Reset restores a ready experiment", !await range(root, "Starting orbit").isDisabled() && /0\.00 Myr/.test(await root.innerText()));
      await shot("deep-formation");
      await close();

      root = await open("Roche Limit Lab", "deep:roche");
      for (const name of ["Dense planet, fluffy moon", "Earth and Moon", "Gas giant, icy moon", "Rubble pile", "Weak ice", "Rock", "Solid iron"]) {
        await button(root, name).click(); check(`Roche preset ${name}`, await button(root, name).getAttribute("aria-pressed") === "true" && await finiteText(root));
      }
      await setRange(range(root, "Planet density"), 4);
      check("Custom Roche density clears the old preset highlight", await button(root, "Gas giant, icy moon").getAttribute("aria-pressed") === "false");
      await setRange(range(root, "Tidal decay"), 0);
      await setRange(range(root, "Sim speed"), 16);
      await button(root, "Nudge inward").click();
      await button(root, "Play").click();
      await button(root, "Pause").click();
      await button(root, "Reset").click();
      check("Roche play, pause, nudge and reset remain usable", await button(root, "Play").isVisible() && await finiteText(root));
      await button(root, "Tidal locking").click();
      for (const name of ["Moon around Earth", "Earth around the Sun", "Proxima b", "TRAPPIST-1 b", "Mercury around the Sun"]) { await button(root, name).click(); check(`Tidal locking case ${name}`, await finiteText(root) && await button(root, name).getAttribute("aria-pressed") === "true"); }
      await close();

      await page.emulateMedia({ reducedMotion: "reduce" });
      root = await open("Stellar Zoo", "deep:zoo");
      for (const star of STARS) { await button(root, star.name.split(" (")[0]).click(); check(`Stellar Zoo ${star.name}`, await root.locator("aside h3").innerText() === star.name && await finiteText(root)); }
      await button(root, "Zoom in").click(); await button(root, "Zoom out").click();
      await button(root, "Nebulae").click();
      for (const nebula of NEBULAE) { await button(root, nebula.name.split(" (")[0]).click(); check(`Stellar Zoo ${nebula.name}`, await root.locator("aside h3").innerText() === nebula.name && await finiteText(root)); }
      await shot("deep-zoo");
      await close();

      root = await open("Phenomena Theatre", "deep:phenomena");
      for (const phenomenon of PHENOMENA) {
        await button(root, phenomenon.title).click();
        for (const progress of [0, 0.5, 0.999]) await setRange(range(root, "Time"), progress);
        check(`Phenomenon ${phenomenon.title} scrubs through its full range`, await root.locator("aside h3").innerText() === phenomenon.title && await finiteText(root));
      }
      await setRange(range(root, "Speed"), 2);
      await setRange(range(root, "Time"), 0.2);
      await button(root, "Play").click();
      await page.waitForFunction(() => Number(document.querySelector('[data-scene="deep:phenomena"] input[type="range"]').value) > 0.205);
      await button(root, "Pause").click();
      const progress = await range(root, "Time").inputValue();
      await page.waitForTimeout(250);
      check("Phenomena Play and Pause control the scrubbed timeline", await range(root, "Time").inputValue() === progress);
      await shot("deep-phenomena");
      await close();

      root = await open("Exoplanet Missions", "deep:missions");
      const ratios = root.locator("aside input[type=range]");
      for (let i = 0; i < TRAPPIST_CHAIN.length; i++) await setRange(ratios.nth(i), TRAPPIST_CHAIN[i][0] / TRAPPIST_CHAIN[i][1]);
      check("All six TRAPPIST-1 ratio controls solve the existing mission", await root.getByText(/Mission complete! All six pairs/).isVisible());
      await button(root, "Show real orbits").click(); await button(root, "Habitable zone").click();
      await button(root, "Reset").click();
      check("TRAPPIST reset restores the unsolved chain", await root.getByText("3 of 6 pairs locked.", { exact: true }).isVisible());
      await button(root, "Find a habitable orbit").click();
      for (const target of HAB_TARGETS) {
        const name = target.name.replace(/^An? /, "").split(" like")[0];
        await button(root, new RegExp(escape(name))).click();
        const hz = habitableZone(target.lumSolar, target.teffK);
        await setRange(range(root, "Orbital distance"), Math.log10((hz.conservativeInner + hz.conservativeOuter) / 2));
        check(`Habitable-orbit control solves ${target.name}`, await root.getByText(/Mission target reached/).isVisible());
      }
      await button(root, "Show habitable zone (hint)").click();
      check("Habitable mission records all five existing targets", /5 of 5 done/.test(await root.innerText()));
      await close();

      root = await open("Drake, Fermi and SETI", "deep:drake", true);
      for (const preset of DRAKE_PRESETS) { await button(root, preset.label).click(); check(`Drake preset ${preset.label}`, await button(root, preset.label).getAttribute("aria-pressed") === "true" && await finiteText(root)); }
      for (const control of await root.getByRole("slider").all()) { await control.focus(); await control.press("Home"); await control.press("End"); }
      check("All seven Drake inputs stay finite at their bounds", await finiteText(root) && await root.getByRole("slider").count() === 7);
      for (const tab of ["Fermi paradox", "SETI & Wow!", "Drake equation"]) { await button(root, tab).click(); check(`Drake panel ${tab} tab`, await button(root, tab).getAttribute("aria-pressed") === "true" && await fit(root)); }
      await shot("deep-drake"); await close();

    });

    await section("deep-sandbox", async () => {
      let root = await open("Real systems in the sandbox", "deep:sandbox", true);
      await button(root, /^TRAPPIST-1/).click();
      await page.waitForFunction(() => window.__apsisSandbox?.active && !document.querySelector('[data-apsis-panel="deep:sandbox"]'));
      check("Deep successful spawn reveals its eight-body sandbox result", await page.evaluate(() => window.__apsis.engine.bodies.length === 8));
      // Pause through the toolbar so the additive check observes spawning before physical collisions.
      await page.getByTitle("Pause (Space)", { exact: true }).click();
      root = await open("Real systems in the sandbox", "deep:sandbox", true);
      await root.getByRole("checkbox", { name: "Clear the sandbox first" }).uncheck();
      await button(root, "Red giant (our Sun, later)").click();
      await page.waitForFunction(() => window.__apsisSandbox?.active && !document.querySelector('[data-apsis-panel="deep:sandbox"]'));
      check("Deep additive spawn preserves existing bodies", await page.evaluate(() => window.__apsis.engine.bodies.length === 9));
      await page.getByRole("button", { name: "Back to the zoom", exact: true }).click();
      await page.emulateMedia({ reducedMotion: "no-preference" });
    });

    await section("craft", async () => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      let root = await open("Mission Map", "craft:mission-map");
      const timeline = range(root, "Timeline,");
      const max = Number(await timeline.getAttribute("max"));
      await button(root, "Now").click(); await button(root, "Play timeline").click();
      await page.waitForFunction(() => Number(document.querySelector('[aria-label="Timeline, 1957 to today"]').value) < 1000);
      check("Mission Map Play at the endpoint restarts the historical timeline", Number(await timeline.inputValue()) < 1000);
      await button(root, "1969").click();
      await page.waitForTimeout(200);
      const afterJump = Number(await timeline.inputValue());
      check("Mission Map date jumps work during playback", afterJump > 4000 && afterJump < 6000);
      await setRange(timeline, 10000);
      await page.waitForTimeout(150);
      check("Mission Map timeline scrub works during playback", Math.abs(Number(await timeline.inputValue()) - 10000) < 500);
      await button(root, "Pause timeline").click();
      const paused = await timeline.inputValue(); await page.waitForTimeout(200);
      check("Mission Map Pause holds the selected date", await timeline.inputValue() === paused);
      for (const speed of ["1 mo/s", "1 yr/s", "5 yr/s"]) { await button(root, speed).click(); check(`Mission Map playback speed ${speed}`, await button(root, speed).getAttribute("aria-pressed") === "true"); }
      await button(root, "Now").click();
      check("Mission Map Now returns to the final date", Math.abs(Number(await timeline.inputValue()) - max) <= 1);
      await button(root, "Scale: √").click(); await button(root, "Scale: linear").click();
      await button(root, "Zoom in").click(); await button(root, "Zoom out").click();
      await button(root, "Filters & list").click();
      const filters = root.getByRole("complementary", { name: "Filters and craft list" });
      await filters.getByRole("searchbox", { name: "Search spacecraft" }).fill("Apollo");
      check("Mission Map search filters its craft list", await filters.locator("ul button").count() >= 5 && (await filters.locator("ul").innerText()).includes("Apollo"));
      await button(filters, "Clear").click();
      await filters.getByRole("searchbox", { name: "Search spacecraft" }).fill("Chang'e 4");
      await filters.locator("ul").getByRole("button", { name: /Chang'e 4/ }).click();
      await button(root, "Show on Moon").click();
      await page.waitForFunction(() => {
        const canvas = document.querySelector('[data-scene="craft:mission-map"] canvas[aria-label="Moon view"]');
        return canvas && window.__missionCanvasLabels(canvas).includes("Chang'e 4 + Yutu-2");
      });
      check("Far-side lander selection rotates the globe so the lander is actually painted", true);
      await shot("craft-far-side");
      await button(root, "Earth").click();
      await root.locator('canvas[aria-label="Earth view"]').waitFor();
      check("Body selector can leave the selected lander's host", await root.locator('canvas[aria-label="Earth view"]').isVisible());
      await button(root, "Back to Solar System").click();
      await button(root, "Close details").click();
      await button(root, "Filters & list").click();
      await button(filters, "Clear").click();
      await filters.getByRole("searchbox", { name: "Search spacecraft" }).fill("no-such-craft-xyz");
      check("Mission Map empty search gives a clear result", await filters.getByText(/No spacecraft match/).isVisible());
      await button(filters, "Clear").click(); await button(filters, "Close filters").click();
      check("Mission Map fits its viewport", await fit(root));
      await close();

      root = await open("Spacecraft Atlas", "craft:atlas", true);
      for (const group of ["Agency filter", "Destination filter", "Decade filter", "Status and crew filter"]) {
        const groupRoot = root.locator(`[aria-label="${group}"]`);
        for (const control of await groupRoot.getByRole("button").all()) {
          await control.click(); check(`Spacecraft Atlas ${group}: ${await control.innerText()}`, await control.getAttribute("aria-pressed") === "true" && await finiteText(root));
          if (group !== "Status and crew filter" || !["all", "crewed", "uncrewed"].includes(await control.innerText())) await control.click();
        }
        if (await button(root, "Clear").isVisible()) await button(root, "Clear").click();
      }
      await root.getByRole("searchbox").fill("Voyager 1");
      await root.getByRole("list", { name: "Spacecraft list" }).getByRole("button", { name: /Voyager 1/ }).click();
      check("Atlas details, distances and status render for a selected craft", await root.getByRole("article", { name: "Voyager 1 details" }).isVisible() && await finiteText(root));
      await button(root, "Close details").click(); await button(root, "Clear").click();
      await root.getByRole("searchbox").fill("no-such-craft-xyz");
      check("Atlas search has a readable empty state", await root.getByText(/Nothing launched by then/).isVisible());
      await button(root, "Clear").click();
      check("Atlas panel has no horizontal overflow", await fit(root));
      await shot("craft-atlas"); await close();
      await page.emulateMedia({ reducedMotion: "no-preference" });
    });

    await section("launch", async () => {
      await page.evaluate(() => localStorage.setItem("launch:mission-stars", JSON.stringify({ "launch:mission-f9-orbit": -50, "launch:mission-abort": 1e10, "launch:mission-land-booster": 3 })));
      let root = await open("Rocket Launch Simulator", "launch-scene");
      for (const vehicle of VEHICLES) { const card = button(root.getByRole("region", { name: "Choose a starship" }), new RegExp(escape(vehicle.name))); await card.click(); check(`Simple launch selects ${vehicle.name}`, await card.getAttribute("aria-pressed") === "true"); }
      await button(root, "Survive an abort").click();
      check("Simple mission locks the compatible spacecraft", await button(root, /🚀 Falcon 9/).isDisabled());
      await button(root, "Launch · T-10 s").click();
      await button(root, "ABORT").click();
      await root.getByText(/Capsule:/).waitFor();
      check("Simple launch ABORT enters the existing capsule escape", await root.getByText(/Capsule:/).isVisible());
      await button(root, "New launch").first().click();
      await button(root, "Just fly to orbit").click();
      await button(root, /🚀 Falcon 9/).click();
      await button(root, "Launch · T-10 s").click();
      await button(root, /Pause/).click();
      await button(root, /Resume/).waitFor({ state: "visible" });
      const clock = await root.locator('[aria-live="off"]').innerText(); await page.waitForTimeout(240);
      check("Simple launch Pause freezes countdown", await root.locator('[aria-live="off"]').innerText() === clock);
      await button(root, /Resume/).click();
      await page.waitForFunction((before) => document.querySelector('[data-scene="launch-scene"] [aria-live="off"]').textContent !== before, clock);
      await button(root, /Sound/).click();
      await page.evaluate(() => { window.__apsisOrbitHandoff = { altKm: 300, incDeg: 28.5, ecc: 0.001, vehicle: "launch:falcon-9" }; });
      await button(root, "New launch").first().click();
      check("New launch invalidates a previous pending Earth-orbit handoff", await page.evaluate(() => window.__apsisOrbitHandoff === undefined));
      await button(root, "Advanced").click();
      const tab = async (name) => root.getByRole("tab", { name, exact: true }).click();
      await tab("Missions");
      check("Malformed launch saves cannot crash mission cards; valid progress remains", await root.getByLabel("3 of 3 stars", { exact: true }).count() === 1 && await finiteText(root));
      for (const mission of MISSIONS) check(`Launch mission ${mission.title} retains its controls`, await root.getByRole("heading", { name: mission.title, exact: true }).isVisible());
      await tab("Vehicles");
      for (const vehicle of VEHICLES) { const card = button(root, new RegExp(`^${escape(vehicle.name)}`)); await card.click(); check(`Launch vehicle details ${vehicle.name}`, await button(root, "Fly this rocket").count() === 1 && await finiteText(root)); await card.click(); }
      await tab("Sites");
      for (const site of SITES) { await button(root, site.short).click(); check(`Launch site ${site.short}`, await root.getByRole("heading", { name: site.name, exact: true }).isVisible() && await finiteText(root)); }
      await button(root, "Vandenberg").click(); await button(root, "Launch from here").click();
      check("Site handoff clamps the launch azimuth into its allowed range", Number(await range(root, "Launch azimuth").inputValue()) >= 140);
      await tab("Workshop");
      check("Launch section changes start at the new heading", await root.getByRole("tabpanel").evaluate((element) => element.scrollTop) === 0);
      check("Launch engine selectors have a concise accessible name", await root.getByRole("combobox", { name: "Engine", exact: true }).count() === 2);
      for (const engine of ENGINES) { await root.getByRole("combobox", { name: /^Engine(?:\s|$)/ }).first().selectOption(engine.id); check(`Workshop engine ${engine.id}`, await finiteText(root)); }
      await button(root, "Reset to starter").click();
      await button(root, "+ Add a stage on top").click();
      check("Workshop adds the existing third stage", await root.getByRole("heading", { name: "Stage 3", exact: true }).isVisible());
      await button(root, "Remove").last().click();
      await root.getByRole("combobox", { name: /^Launch site(?:\s|$)/ }).selectOption("launch:site-vandenberg");
      check("Workshop site selection updates the actual azimuth", Number(await range(root, "Azimuth").inputValue()) >= 140);
      await button(root, "Reset to starter").click();
      await root.getByRole("checkbox", { name: "Payload fairing", exact: true }).uncheck(); await root.getByRole("checkbox", { name: "Payload fairing", exact: true }).check();
      await root.getByRole("checkbox", { name: "Throttle bucket at max-Q", exact: true }).uncheck(); await root.getByRole("checkbox", { name: "Throttle bucket at max-Q", exact: true }).check();
      await button(root, "Test fly").click();
      await button(root, "Test fly").waitFor({ state: "visible" });
      await page.waitForFunction(() => !Array.from(document.querySelectorAll('[data-scene="launch-scene"] button')).some((button) => button.textContent === "Testing..."));
      check("Workshop Test fly gives a finite verdict", await root.getByRole("heading", { name: /Orbit reached|Not enough|Did not reach|Broke up|Stuck on/ }).count() === 1 && await finiteText(root));
      await shot("launch-workshop");
      await button(root, "Fly in simulator").click();
      check("Custom rocket handoff keeps the vehicle name and payload visible", await root.getByRole("combobox", { name: /^Vehicle(?:\s|$)/ }).inputValue() === "launch:custom" && await root.getByRole("combobox", { name: /^Vehicle(?:\s|$)/ }).locator("option:checked").innerText() === "My rocket" && Number(await range(root, "Payload:").inputValue()) === 2500);
      await button(root, "Preview run").click();
      await root.getByRole("status").filter({ hasText: /Predicted/ }).waitFor();
      check("Custom rocket preview completes", await finiteText(root));
      await button(root, "Auto-tune").click(); await root.getByRole("status").filter({ hasText: /Auto-tune/ }).waitFor();
      await button(root, "Reset to tuned").click();
      await button(root, "Start countdown (T-2 days)").click();
      check("Flight mute preference survives New launch and Advanced", await button(root, /Muted/).isVisible());
      for (const camera of ["Pad cam", "Tracking", "Onboard", "Cutaway", "Booster", "Mission control"]) {
        const control = button(root, camera);
        await control.click(); check(`Launch camera ${camera}`, await control.getAttribute("aria-pressed") === "true");
      }
      for (const warp of ["1x", "2x", "5x", "10x", "0.5x", "0.25x"]) {
        await button(root, warp).click();
        await page.waitForFunction((label) => Array.from(document.querySelectorAll('[data-scene="launch-scene"] button')).some((control) => control.textContent === label && control.getAttribute("aria-pressed") === "true"), warp);
        check(`Launch clock rate ${warp}`, await button(root, warp).getAttribute("aria-pressed") === "true");
      }
      await button(root, "Explain").click();
      check("Launch procedure explanation opens with current-step detail", await root.getByText(/Clock now:/).isVisible());
      await button(root, "All steps").click();
      await button(root, "Scrub (weather)").click();
      await root.getByRole("heading", { name: "Weather scrub", exact: true }).waitFor({ state: "visible" });
      check("Weather scrub ends the current countdown", await root.getByRole("heading", { name: "Weather scrub", exact: true }).isVisible());
      await button(root, "New launch").first().click();
      await tab("Safety");
      for (const failure of FAILURES) { const card = button(root, new RegExp(`^${escape(failure.title)}`)); await card.click(); check(`Safety card ${failure.title}`, await card.getAttribute("aria-expanded") === "true" && await finiteText(root)); await card.click(); }
      await shot("launch-safety");
      check("Advanced launch fits its viewport", await fit(root));
      await close();

      root = await open("Launch reference", "launch-panel", true);
      await setRange(range(root, "Initial mass"), 10);
      check("Rocket-equation mass inputs stay physically ordered", Number(await range(root, "Final mass").inputValue()) < Number(await range(root, "Initial mass").inputValue()));
      for (const name of ["Isp", "Initial mass", "Final mass", "Latitude", "Inclination"]) { const control = range(root, name); await control.focus(); await control.press("Home"); await control.press("End"); }
      check("Launch reference inputs remain finite at bounds", await finiteText(root));
      await root.getByRole("textbox", { name: "Search launch reference" }).fill("max-Q");
      const reference = root.locator("ul > li > button");
      check("Launch reference search finds matching entries", await reference.count() > 0);
      await reference.first().click();
      check("Launch reference disclosure opens", await reference.first().getAttribute("aria-expanded") === "true");
      await shot("launch-reference"); await close();
    });

    await section("journeys", async () => {
      const root = await open("Journeys", "journeys:scene");
      const snapshot = () => page.evaluate(() => window.__apsisJourneys.snapshot());
      for (const id of ["moon", "venus", "mars", "jupiter", "saturn", "uranus", "neptune"]) {
        await root.locator(`[data-journey-destination="${id}"]`).click();
        await button(root, "Wait for the best window").click();
        const ready = await snapshot();
        await button(root, "Wait for the best window").click();
        const repeated = await snapshot();
        check(`Journey ${id}: finite transfer and repeatable green window`, ready.windowGood && Math.abs(ready.phaseErrorDeg) < 1e-5 && ready.durationDays > 0 && Math.abs(ready.departureDay - repeated.departureDay) < 1e-8);
        await root.locator("summary").click();
        check(`Journey ${id}: existing model details expand`, await root.locator("details").getAttribute("open") !== null && await finiteText(root));
        await button(root, "Destinations").click();
      }
      await root.locator('[data-journey-destination="moon"]').click();
      await button(root, "Wait for the best window").click();
      const start = Date.now();
      await button(root, "Launch").click();
      await page.waitForFunction(() => window.__apsisJourneys.snapshot().progress > 0.03);
      await page.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
      const before = await snapshot(); await page.waitForTimeout(500);
      check("Journey hidden time does not advance its visible-second timer", (await snapshot()).progress === before.progress);
      await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event("visibilitychange")); });
      await page.waitForFunction(() => window.__apsisJourneys.snapshot().phase === "result", null, { timeout: 25000 });
      const elapsed = (Date.now() - start) / 1000;
      const result = await snapshot();
      check(`Journey retains its 16 visible-second flight (${elapsed.toFixed(1)}s with hide)`, elapsed >= 16 && elapsed < 22 && result.stars === 3 && result.savedStars.moon === 3);
      await shot("journeys-result");
      await button(root, "Next: Venus").click(); await button(root, "Launch").click();
      await button(root, "Destinations").click();
      await page.waitForTimeout(180);
      check("Leaving an active Journey cancels its result and awards no stars", (await snapshot()).phase === "choose" && !(await snapshot()).savedStars.venus);
      check("Journeys fit their viewport", await fit(root));
      await close();
    });
    check("No runtime or local-asset errors in the exercised modules", errors.length === 0);
    if (errors.length) console.error(errors.join("\n"));
  } finally {
    await context.close();
    await browser.close();
  }
}

if (!only || only === "desktop") await run("desktop", false);
if (!only || only === "mobile") await run("mobile", true);
console.log(`\n${passed} passed, ${failed} failed`);
assert.equal(failed, 0, "Missions tuning checks failed");
