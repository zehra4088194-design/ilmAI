// Interaction coverage for the existing six science labs. No renderer state is patched.
// node scripts/tune-physics-checks.mjs [url] [--vp desktop|mobile] [--only relativity,orbmech,...]
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { browserLaunchOptions } from "./browser-launch.mjs";
import { captureViewport } from "./capture-viewport.mjs";

const args = process.argv.slice(2);
const url = args.find((v) => /^https?:/.test(v)) ?? "http://127.0.0.1:8080/?welcome=0";
const option = (key, fallback) => args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
const viewportNames = option("--vp", "desktop,mobile").split(",");
const only = option("--only", "relativity,orbmech,astro,extreme,observe,planetsci").split(",");
const output = option("--shots", "/workspace/screenshots/physics-tuning");
const captureEnabled = !args.includes("--no-shots");
const visualOnly = args.includes("--visual-only");
mkdirSync(output, { recursive: true });
const results = [];
class CaptureError extends Error {}
const ignoreConsole = /fonts\.(googleapis|gstatic)|ERR_(NAME_NOT_RESOLVED|INTERNET_DISCONNECTED|TUNNEL_CONNECTION_FAILED|CONNECTION_REFUSED)|net::|favicon|__grok|grok\.com|Failed to load resource/i;
let current = "boot", vp = "", page, root;
const record = (ok, name, detail = "") => { const r = { vp, current, ok, name, detail }; results.push(r); console.log(`${ok ? "ok" : "FAIL"} [${vp}] ${current}: ${name}${detail ? ` — ${detail}` : ""}`); };
const check = (value, name) => { record(Boolean(value), name); if (!value) throw new Error(name); };
const textHas = async (text) => (await root.innerText()).includes(text);
const control = (name) => root.getByRole("button", { name, exact: typeof name === "string" }).or(root.getByRole("tab", { name, exact: typeof name === "string" })).first();
async function click(name) { const c = control(name); await c.scrollIntoViewIfNeeded(); await c.click(); }
async function setRange(locator, value) {
  // Native setter is only used to restore/setup a known value; the boundary tests
  // below interact with the browser's actual range control using keyboard input.
  await locator.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, String(v));
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}
async function sliders(scope = root) {
  const list = scope.locator('input[type="range"]');
  const count = await list.count();
  for (let i = 0; i < count; i++) {
    const el = list.nth(i);
    if (!await el.isVisible() || await el.isDisabled()) continue;
    const original = await el.inputValue();
    const title = await el.evaluate((e) => e.getAttribute("aria-label") || e.closest("label")?.innerText.split("\n")[0] || `slider ${e.min}..${e.max}`);
    await el.scrollIntoViewIfNeeded(); await el.focus(); await el.press("Home");
    const low = await el.evaluate((e) => ({ v: Number(e.value), min: Number(e.min), max: Number(e.max) }));
    await el.press("End");
    const high = await el.evaluate((e) => ({ v: Number(e.value), min: Number(e.min), max: Number(e.max) }));
    check(Number.isFinite(low.v) && Number.isFinite(high.v) && low.v >= low.min - 1e-8 && high.v <= high.max + 1e-8 && high.v >= low.v, `${title}: keyboard min/max stay valid`);
    await setRange(el, original);
  }
}
async function numericFields(scope = root) {
  const fields = scope.locator('input[type="number"]');
  for (let i = 0; i < await fields.count(); i++) {
    const el = fields.nth(i); if (!await el.isVisible() || await el.isDisabled()) continue;
    const original = await el.inputValue();
    await el.fill("2"); await el.blur();
    check(await el.inputValue() === "2", `numeric field ${i + 1} accepts an edit`);
    await el.fill(original); await el.blur();
  }
}
async function checkboxes(scope = root) {
  const boxes = scope.getByRole("checkbox");
  for (let i = 0; i < await boxes.count(); i++) {
    const el = boxes.nth(i); if (!await el.isVisible() || await el.isDisabled()) continue;
    const old = await el.isChecked(); await el.setChecked(!old); check(await el.isChecked() !== old, `checkbox ${i + 1} toggles`); await el.setChecked(old);
  }
}
async function selects(scope = root) {
  for (const el of await scope.locator("select").all()) {
    if (!await el.isVisible() || await el.isDisabled()) continue;
    const original = await el.inputValue();
    const values = await el.locator("option").evaluateAll((els) => els.map((e) => e.value));
    for (const value of values) { await el.selectOption(value); check(await el.inputValue() === value, `select option ${value}`); }
    await el.selectOption(original);
  }
}
async function details(scope = root) {
  for (const d of await scope.locator("details").all()) {
    const summary = d.locator(":scope > summary");
    if (!await summary.isVisible()) continue;
    const wasOpen = await d.evaluate((e) => e.open);
    if (!wasOpen) await summary.click();
    check(await d.evaluate((e) => e.open) && (await d.innerText()).length > (await summary.innerText()).length, `disclosure: ${await summary.innerText()}`);
    if (!wasOpen) await summary.click();
  }
}
async function healthy(label) {
  await root.waitFor({ state: "visible" });
  const content = await root.innerText();
  const readable = content.trim().length > 20 && !/\bNaN\b|\bundefined\b/.test(content);
  check(readable, `${label}: readable finite results${readable ? '' : ` (${content.trim().slice(0, 400)})`}`);
  const size = await root.evaluate((e) => ({ w: e.clientWidth, sw: e.scrollWidth, page: document.documentElement.scrollWidth, viewport: innerWidth }));
  check(size.w > 100 && size.sw <= size.w + 2 && size.page <= size.viewport + 2, `${label}: layout fits viewport`);
  const smallTargets = await root.locator('button, input, select, summary').evaluateAll((elements) => elements.flatMap((el) => {
    if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') return [];
    const target = el.matches('input[type="checkbox"], input[type="radio"]') ? (el.closest('label') ?? el) : el;
    const r = target.getBoundingClientRect();
    return r.width < 43.5 || r.height < 43.5 ? [{ name: el.getAttribute('aria-label') || el.textContent?.trim().slice(0, 45) || el.tagName, w: r.width, h: r.height }] : [];
  }));
  check(smallTargets.length === 0, `${label}: existing controls meet 44 px targets${smallTargets.length ? ` (${JSON.stringify(smallTargets.slice(0, 4))})` : ''}`);
  const crowdedTabs = await root.locator('nav button').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim()));
  check(crowdedTabs.length === 0, `${label}: tab labels fit their buttons${crowdedTabs.length ? ` (${crowdedTabs.join(', ')})` : ''}`);
  const cvs = root.locator("canvas");
  for (const cv of await cvs.all()) {
    if (!await cv.isVisible()) continue;
    await page.waitForFunction((e) => e.width > 1 && e.height > 1, await cv.elementHandle(), { timeout: 20000 });
    const sized = await cv.evaluate((e) => Math.abs(e.width - Math.round(e.clientWidth * Math.min(devicePixelRatio || 1, 2))) <= 3 && Math.abs(e.height - Math.round(e.clientHeight * Math.min(devicePixelRatio || 1, 2))) <= 3);
    check(sized, `${label}: canvas buffer matches layout`);
  }
}
async function visit(name, action) {
  current = name;
  try { await action(); await healthy(name); } catch (e) { if (e instanceof CaptureError) throw e; record(false, "interaction stopped", e.message); }
}
async function menuOpen(title) {
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  const menu = page.getByRole("menu"); await menu.waitFor();
  const more = menu.locator("details").filter({ has: page.locator("summary", { hasText: /^More/ }) }).first();
  if (!await more.evaluate((e) => e.open)) await more.locator(":scope > summary").click();
  await menu.getByRole("button", { name: title, exact: true }).click();
}
async function openScene(id, title) {
  await menuOpen(title);
  root = page.locator(`[data-scene="${id}"]:not([data-world] *)`);
  await root.waitFor({ state: "visible", timeout: 25000 });
  await root.getByRole("button", { name: /Exit/i }).first().waitFor({ state: "visible", timeout: 25000 });
}
async function leaveScene() {
  const exit = root.getByRole("button", { name: /Exit/i }).first();
  await exit.click();
  await root.waitFor({ state: "detached", timeout: 20000 });
  await page.getByRole("button", { name: "Menu", exact: true }).waitFor();
}
async function snapshot(name) {
  if (!captureEnabled) return;
  // Capture the inspected controls after dismissing the app's own transient,
  // user-dismissible achievement notices through their real buttons.
  if (visualOnly) {
    for (let count = 0; count < 12 && await page.locator("button.apsis-toast").count(); count++) await page.locator("button.apsis-toast").first().click();
  }
  let timer;
  try {
    await Promise.race([
      captureViewport(page, `${output}/${vp}-${name}.png`),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("capture or cleanup exceeded 35 seconds")), 35000); }),
    ]);
  } catch (error) { throw new CaptureError(`Screenshot ${name} unavailable: ${error.message}`); }
  finally { clearTimeout(timer); }
}
async function openPanel(id, title) {
  await menuOpen(title); root = page.locator(`[data-apsis-panel="${id}"]`); await root.waitFor({ state: "visible", timeout: 20000 });
  await root.locator('input:not([type="hidden"]), select, summary, [role="tab"]').first().waitFor({ state: "visible", timeout: 25000 });
}
async function closePanel() { await root.getByRole("button", { name: /Close/i }).first().click(); await root.waitFor({ state: "detached" }); }
async function inputs() { await sliders(); await numericFields(); await checkboxes(); await selects(); }
async function cepheidFormFits() {
  const measurements = await root.evaluate((scene) => {
    const main = scene.querySelector("main");
    const field = scene.querySelector('input[id="nf-Distance"]');
    const card = field?.closest("section");
    if (!main || !field || !card) return { ok: false, reason: "Cepheid form is absent" };
    const bounds = card.getBoundingClientRect();
    const controls = [...card.querySelectorAll("input, button")].map((el) => {
      const r = el.getBoundingClientRect();
      return { name: el.id || el.textContent.trim(), left: r.left, right: r.right };
    });
    return { ok: main.scrollWidth <= main.clientWidth + 2 && controls.every((r) => r.left >= bounds.left - 1 && r.right <= bounds.right + 1), content: main.clientWidth, scroll: main.scrollWidth, card: { left: bounds.left, right: bounds.right }, controls };
  });
  record(measurements.ok, "Cepheid input and unit controls stay inside their card", measurements.ok ? "" : JSON.stringify(measurements));
}

async function relativity() {
  await openScene("relativity:lab", "Relativity Lab");
  await visit("Relativity / Fabric: tools, objects, world, effects", async () => {
    await click("Pause simulation");
    for (const tab of ["Drop", "World", "Effects"]) {
      await root.getByRole("button", { name: tab, exact: true }).last().click(); await inputs();
    }
    await root.getByRole("button", { name: "Drop", exact: true }).last().click();
    for (const type of ["Planet", "Probe", "Debris cloud", "Star", "Neutron star", "Black hole"]) {
      await root.locator('button[aria-pressed]').filter({ hasText: new RegExp(`^${type}$`) }).first().click(); await sliders();
    }
    await click("circular orbit"); await click("drop from rest"); await click("Clear probes");
    for (const title of ["Top-down view", "Side view", "Reset camera"]) await root.getByTitle(title, { exact: true }).click();
    await click("Effects"); for (const effect of ["Mercury-like orbit", "Accretion disc", "Spaghettify a cloud", "Merge two holes"]) await click(effect);
    await click("World"); await click("Trails"); await click("Horizon · photon sphere · ISCO");
    await click("Learn"); check(await root.getByRole("dialog").isVisible(), "Learn dialog opens"); await root.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  });
  await visit("Relativity / Lensing: presets and stable distance bounds", async () => {
    await click("Lensing"); await click("Galaxy");
    const distance = root.getByRole("slider", { name: /Distance to source/ });
    const max = await distance.getAttribute("max"); await distance.press("Home");
    check(await distance.getAttribute("max") === max, "galaxy source range does not shrink after drag");
    await distance.press("End"); check(Number(await distance.inputValue()) > 1e6, "source can return to galaxy distance");
    for (const preset of ["Star", "10 M☉ black hole", "Galaxy"]) { await click(preset); await healthy(preset); }
    await click("Star"); await inputs();
    await setRange(root.getByRole("slider", { name: /Source offset/ }), 0);
    check(await textHas("Einstein ring!"), "perfect alignment shows Einstein ring");
    await click("Drift source"); await click("Stop drift"); await click("Show true position");
    await click("Sun test"); await sliders(); check(await textHas("Deflection"), "Sun test calculator is visible");
  });
  await visit("Relativity / Black hole: image, numbers, clock, spin", async () => {
    await click("Black hole");
    for (const preset of ["10 M☉", "Sgr A*", "M87*"]) await click(preset);
    await click("Doppler beaming"); await click("Shadow guide");
    for (const tab of ["Image", "Numbers", "Clock", "Spin"]) { await click(tab); await sliders(); await healthy(tab); }
    await snapshot("relativity-black-hole");
  });
  await visit("Relativity / Special: clocks, velocity, twins, light time", async () => {
    await click("Special rel.");
    const clock = root.getByRole("img", { name: /^Ship clock/ });
    const earthClock = root.getByRole("img", { name: /^Our clock/ });
    const readClock = async () => Number((await clock.getAttribute("aria-label")).match(/: ([\d.]+) s$/)[1]);
    await page.waitForFunction((e) => Number(e.getAttribute("aria-label").match(/: ([\d.]+) s$/)[1]) > 0.5, await clock.elementHandle(), { timeout: 20000 });
    const before = await readClock(), earthBefore = Number((await earthClock.getAttribute("aria-label")).match(/: ([\d.]+) s$/)[1]);
    await click("0.99c");
    await page.waitForFunction(([e, previous]) => Number(e.getAttribute("aria-label").match(/: ([\d.]+) s$/)[1]) > previous, [await earthClock.elementHandle(), earthBefore], { timeout: 20000 });
    const after = await readClock();
    check(after >= before, "ship clock cannot rewind when speed changes");
    await sliders(); await click("▶ Launch"); check(await control("▶ Launch").isDisabled(), "running twin launch cannot restart accidentally");
    await click("Reset"); check(await textHas("0.00 /"), "twin reset restores zero ages");
    for (const target of ["Moon", "Sun → Earth", "Mars", "Jupiter", "Neptune", "Voyager 1", "Proxima Centauri"]) {
      for (const button of await root.getByRole("button", { name: target, exact: true }).all()) { await button.click(); check(await button.getAttribute("aria-pressed") === "true", `light-time preset ${target} selects its distance`); }
    }
    await snapshot("relativity-special");
  });
  await visit("Relativity / Mission dialog", async () => {
    await click(/^Missions \d/); check(await root.getByRole("dialog", { name: "Relativity missions" }).isVisible(), "all six mission cards open");
    check(await root.getByRole("dialog").getByRole("button", { name: /^(Start|Restart)$/ }).count() === 6, "six mission starts available");
    for (let i = 0; i < 6; i++) {
      if (i) await click(/^Missions \d/);
      const dialog = root.getByRole("dialog", { name: "Relativity missions" });
      const start = dialog.getByRole("button", { name: /^(Start|Restart)$/ }).nth(i);
      const title = (await start.locator("..").locator("b").innerText()).replace(/^✓\s*/, "");
      await start.click(); await dialog.waitFor({ state: "detached" });
      check(await root.locator("button").evaluateAll((els, t) => els.some((el) => el.textContent?.trim().startsWith(t)), title), `mission setup opens: ${title}`);
    }
  });
  await leaveScene();
}

async function orbmech() {
  await openScene("orbmech:lab", "Orbital mechanics lab");
  await visit("Orbital / Kepler conics, launch angle, areas, pause", async () => {
    await sliders();
    const angle = root.getByRole("slider", { name: /launch angle/ }); await setRange(angle, 40); await click("Circle");
    check(Number(await angle.inputValue()) === 0 && await textHas("circle"), "Circle clears launch tilt and produces circular conic");
    for (const name of ["Ellipse", "Parabola", "Hyperbola", "Circle"]) { await click(name); await healthy(name); }
    await click("Hide areas"); await click("Show areas"); await click("Restart");
    if (await control("Play").count()) await click("Play");
    await page.waitForFunction((e) => /areas A1 \/ A2[\s\S]*?\d+\.\d+\s*\/\s*\d/i.test(e.innerText), await root.elementHandle(), { timeout: 25000 });
    check(!await textHas("NaN"), "complete area pair stays finite"); await click("Pause");
  });
  await visit("Orbital / Transfers: all six calculators", async () => {
    await click("Transfers");
    for (const mode of ["Hohmann", "Bi-elliptic", "Plane change", "Oberth", "Rocket eq.", "Slingshot"]) { await click(mode); await inputs(); await healthy(mode); }
  });
  await visit("Orbital / Lagrange: maps, Roche, Trojans, Lyapunov", async () => {
    await click("Lagrange & Roche");
    for (const name of ["Earth–Moon", "Sun–Jupiter", "Sun–Earth (to scale)", "Pluto–Charon", "Equal pair"]) await click(name);
    await click("Earth–Moon");
    for (const mode of ["Stability map", "Roche lobes", "Trojans", "Lyapunov / halo"]) { await click(mode); await inputs(); await healthy(mode); }
    await click("Stability map"); for (const point of ["L1", "L2", "L3", "L4", "L5"]) await click(point);
  });
  await visit("Orbital / Tides, J2, GR and Kozai calculators", async () => { await click("Tides & Kozai"); await inputs(); });
  await visit("Orbital / Resonances: Laplace, Kirkwood, Pluto and rings", async () => {
    await click("Resonances");
    for (const mode of ["Laplace (Io–Europa–Ganymede)", "Kirkwood gaps", "Neptune–Pluto 3:2", "Saturn ring gaps"]) { await click(mode); await inputs(); await healthy(mode); }
  });
  await visit("Orbital / Chaos: both systems and integrators", async () => {
    await click("Chaos & N-body"); for (const sys of ["Generic trio", "Figure-eight"]) { await click(sys); await sliders(); await click("Restart"); }
    await click("Integrator accuracy"); await sliders(); await click("Restart"); await snapshot("orbital-chaos");
  });
  await visit("Orbital / Missions: burn, thrust, kick and trim", async () => {
    await click("Missions");
    for (const mission of ["Hohmann to Mars", "Park at L2", "Break the 3:2 resonance", "Balance the figure-eight"]) {
      await click(mission); await inputs();
      if (mission === "Hohmann to Mars") { await click("Burn now"); check(await control("Burn now").isDisabled(), "burn is single-use until reset"); await click("Reset"); }
      if (mission === "Park at L2") { await click("↑ +y"); check(await textHas("0.5 /"), "thrust consumes delta-v"); await click("Restart"); }
      if (mission === "Break the 3:2 resonance") { await click("Kick: raise a"); await click("Reset"); }
      await healthy(mission);
    }
  });
  await leaveScene();
  await openPanel("orbmech:formulas", "Orbital formulas");
  await visit("Orbital formulas panel: body/altitude consistency", async () => {
    await root.getByRole("combobox").selectOption({ label: "Sun" }); const alt = root.getByRole("slider"); await alt.press("End");
    await root.getByRole("combobox").selectOption({ label: "Moon" });
    check(await alt.evaluate((e) => {
      const displayed = Number.parseFloat(e.closest("label")?.querySelector(".font-mono")?.textContent ?? "");
      return Number.isFinite(displayed) && displayed >= 0 && displayed <= Number(e.max) && Number(e.value) <= Number(e.max);
    }), "displayed altitude clamps when switching to smaller body"); await inputs();
  }); await closePanel();
}

async function astro() {
  await openScene("astro:scene", "Stars & the Sun (HR, fusion, limits)");
  await visit("Stars / HR: classes, brown dwarf, age, explicit Play", async () => {
    for (const c of ["O", "B", "A", "F", "G", "K", "M", "brown"]) { await click(c); await healthy(`HR ${c}`); }
    check(Number(await root.getByRole("slider", { name: "Life progress" }).inputValue()) === 0.5, "brown-dwarf preset resets the live progress reference");
    await click("G"); await sliders();
    const progress = root.getByRole("slider", { name: "Life progress" }); await setRange(progress, 0.1); await click("Play");
    await page.waitForFunction((e) => Number(e.value) > 0.1, await progress.elementHandle(), { timeout: 20000 });
    check(true, "explicit Play works with reduced motion"); await click("Pause");
  });
  await visit("Stars / Fusion: ignition, onion, elements and iron peak", async () => {
    await click("Fusion & elements"); await inputs();
    for (let i = 0; i < 6; i++) { const ignite = root.getByRole("button", { name: /Ignite/ }).first(); if (await ignite.count() && await ignite.isEnabled()) await ignite.click(); }
    for (const sub of ["Onion star", "Where elements come from", "Iron peak"]) { await click(sub); await inputs(); await healthy(sub); if (sub === "Where elements come from") await snapshot("stellar-elements"); }
  });
  await visit("Stars / Limits: mass ruler, calculators, WD, neutrinos", async () => {
    await click("Limits"); for (const sub of ["Mass ruler", "Jeans & Eddington", "White-dwarf lab", "Neutrino burst"]) {
      await click(sub); await inputs();
      if (sub === "White-dwarf lab") { for (let i = 0; i < 10; i++) await click("Accrete +0.04 M☉"); check(await textHas("Carbon ignited"), "white dwarf accretion reaches Type Ia ignition"); await click("Reset"); check(await textHas("Mass 1.00"), "white dwarf Reset restores mass"); await click("Auto"); await click("Stop"); }
      await healthy(sub);
    }
    await click("Collapse the core"); check(await control("Replay").count() > 0, "core collapse becomes replayable");
  });
  await visit("Stars / Sun: all six views and CME reset", async () => {
    await click("The Sun");
    for (const sub of ["Interior", "Sunspot cycle", "Flares", "CME", "Heliosphere", "Earth & aurora"]) {
      await click(sub); await inputs(); await healthy(sub);
      if (sub === "Flares") { for (let i = 1; i <= 5; i++) { await click(String(i)); await click("Quiet"); } check(await textHas("/5"), "all five flare forecasts are recorded"); await click("New day"); check(await textHas("Score: 0/0"), "new day clears flare guesses"); }
      if (sub === "CME") { await click("Launch"); await click("Carrington-class"); check(Number(await root.getByRole("slider", { name: "CME speed", exact: true }).inputValue()) === 2400 && await textHas("17.3 h"), "Carrington preset updates transit estimate"); await click("Typical"); }
    }
  });
  await visit("Stars / Birth: cloud stages and IMF sampling", async () => {
    await click("Star birth"); await inputs(); await click("Play"); check(await control("Pause").count() > 0, "cloud Play responds"); await click("Pause");
    await click("Initial mass function"); await inputs(); await click("Form a cluster of 1,000 stars"); check(await textHas("Heaviest"), "cluster sampling produces its statistics"); await click("Clear");
  });
  await visit("Stars / Mission progress", async () => {
    const destinations = ["HR diagram", "Fusion & elements", "Limits", "The Sun"];
    for (let i = 0; i < destinations.length; i++) {
      await click("Missions"); check(await textHas("Walk across"), "mission progress remains accessible after view changes");
      await root.getByRole("button", { name: /^(Go|Replay)$/ }).nth(i).click();
      check(await control(destinations[i]).getAttribute("aria-current") === "true", `mission link opens ${destinations[i]}`);
    }
  });
  await leaveScene();
  await openPanel("astro:codex-panel", "Stellar codex & limits");
  await visit("Stars / Codex search and expandable facts", async () => {
    const q = root.getByRole("textbox", { name: "Search codex" }); await q.fill("no-such-stellar-entry-zz"); check(await textHas("No matches."), "search empty state");
    await q.fill("iron"); const entry = root.locator('button[aria-expanded]').first(); await entry.click(); check(await entry.getAttribute("aria-expanded") === "true", "searched entry expands");
  }); await closePanel();
}

async function extreme() {
  await openScene("extreme:lab", "Extreme physics lab");
  await visit("Extreme / Hawking: presets, clock and mission mass", async () => {
    await click("Mountain 10¹¹ kg"); const mass = root.getByRole("slider", { name: /Black-hole mass/i }).first(); check(Number(await mass.inputValue()) === 11, "Mountain preset matches its labelled mass");
    for (const name of ["CMB crossover", "1 M☉"]) { await click(name); await healthy(name); }
    await inputs(); await click("Run clock"); check(await textHas("The very end is unknown"), "reduced-motion clock reaches end state"); await click("Reset");
    check(Number(await root.getByRole("slider", { name: "Time elapsed" }).inputValue()) === 0, "clock Reset clears elapsed time");
    await click("Test this mass"); check(await textHas("Too heavy") || await textHas("Colder than"), "mission reports physical rejection");
  });
  await visit("Extreme / Wormhole: both geometries", async () => {
    await click("Wormhole"); await click("Einstein–Rosen bridge"); await inputs(); await click("Traversable (Morris–Thorne)"); await inputs(); check(await textHas("Negative mass"), "traversable calculator updates");
  });
  await visit("Extreme / Warp controls", async () => { await click("Warp bubble"); await inputs(); await setRange(root.getByRole("slider", { name: /Ship speed/ }), 0); await snapshot("extreme-warp"); });
  await visit("Extreme / Kardashev, Dyson and probe calculators", async () => { await click("Kardashev ladder"); await inputs(); });
  await leaveScene();
  await openPanel("extreme:atlas", "Extreme physics atlas");
  await visit("Extreme atlas / established calculators and entries", async () => { await click("Established"); await inputs(); const entry = root.locator('button[aria-expanded]').first(); await entry.click(); check(await entry.getAttribute("aria-expanded") === "true", "atlas entry expands"); });
  await visit("Extreme atlas / dark candidates", async () => {
    await click("Dark sector"); const group = root.getByRole("group", { name: "Choose up to three candidates" });
    for (const button of await group.getByRole("button").all()) { await button.click(); check(await group.locator('[aria-pressed="true"]').count() <= 3, "candidate comparison never exceeds three selections"); }
  });
  await visit("Extreme atlas / speculative calculators", async () => { await click("Speculative"); await inputs(); });
  await visit("Extreme atlas / both quizzes", async () => {
    await click("Missions");
    for (let i = 0; i < 5; i++) { await click("WIMP"); if (i < 4) await click("Next"); }
    check(await textHas("Mission done:"), "dark-matter quiz completes all five scenarios"); await click("Restart");
    const picks = root.getByRole("button", { name: "Evidence-backed", exact: true });
    for (const button of await picks.all()) await button.click();
    await root.getByRole("button", { name: /^Check answers/ }).click(); check(await textHas("Score"), "speculation quiz scores all claims");
    await click("Reset"); check(await root.getByRole("button", { name: /^Check answers/ }).isDisabled(), "quiz Reset clears answers");
  }); await closePanel();
}

async function observe() {
  await openScene("observe:how-we-know", "How we know: light & observation");
  await visit("Observe / Spectrum: bands and wavelength", async () => {
    await sliders(); const wl = root.getByRole("slider", { name: /^Wavelength/ }); await wl.press("End"); check(await root.getByRole("button", { name: "Radio", exact: true }).getAttribute("aria-pressed") === "true", "wavelength control updates selected band");
  });
  await visit("Observe / Colour and heat: every stellar preset", async () => {
    await click("Colour & heat"); for (const p of ["Sun", "Proxima Cen", "Betelgeuse", "Sirius A", "Rigel", "O star"]) { await click(p); check(await control(p).getAttribute("aria-pressed") === "true", `${p} keeps its active preset state`); await healthy(p); }
    check(await root.locator("[style]").evaluateAll((els) => els.some((e) => e.style.boxShadow && getComputedStyle(e).boxShadow !== "none")), "blackbody star glow is a valid rendered CSS shadow");
    await inputs();
  });
  await visit("Observe / Spectral lines: all sources and identification", async () => {
    await click("Spectral lines"); for (const type of ["Star (dark lines)", "Glowing gas (bright lines)", "Hot solid (smooth)"]) { await click(type); await inputs(); await healthy(type); }
    await click("Star (dark lines)"); const identify = root.getByRole("button", { name: /identify/i }).first(); if (await identify.count()) await identify.click();
  });
  await visit("Observe / Redshift: Doppler, cosmic, Hubble", async () => {
    await click("Redshift"); for (const sub of ["Doppler", "Cosmic redshift", "Hubble's law"]) { await click(sub); await inputs(); await healthy(sub); }
    await click("Cosmic redshift"); await click("z = 10"); check(Number(await root.getByRole("slider", { name: /^Redshift z/ }).inputValue()) > 1.04, "z=10 preset lies inside the slider bounds");
  });
  await visit("Observe / Distances: all six rungs and invalid inputs", async () => {
    await click("Distances"); for (const rung of ["Parallax", "RR Lyrae", "Cepheids", "TRGB", "Type Ia SN", "Redshift"]) { await root.getByRole("button", { name: rung, exact: true }).last().click(); await numericFields(); await healthy(rung); }
    await click("Cepheids"); const period = root.getByRole("spinbutton", { name: /^Period/ }); await period.fill("0"); check(await textHas("enter valid values") && !await textHas("NaN"), "zero Cepheid period has a clean invalid state"); await period.fill("20");
    await root.getByRole("button", { name: "Redshift", exact: true }).last().click(); await root.getByRole("spinbutton", { name: /^H0/ }).fill("-70"); check(await textHas("enter valid values"), "negative H0 cannot invent a distance"); await root.getByRole("spinbutton", { name: /^H0/ }).fill("70");
  });
  await visit("Observe / Exoplanets: six detection methods and detective", async () => {
    await click("Exoplanets"); for (const name of ["Transit", "Radial velocity", "Astrometric wobble", "Microlensing", "Direct imaging", "Pulsar timing"]) { await click(name); await inputs(); await healthy(name); }
    await root.getByRole("button", { name: "Transit", exact: true }).last().click(); await click("Check method"); check(await control("Next star").count() > 0, "detective reveals method and advances"); await click("Next star"); check(await control("Check method").isDisabled(), "new detective round clears guess");
  });
  await visit("Observe / Instruments: filters, cards, resolution and sound cleanup", async () => {
    await click("Instruments"); for (const filter of ["Optical", "Infrared", "Radio", "X-ray / UV", "Neutrino", "Cosmic ray", "Gravitational wave", "Tools", "All"]) await click(filter);
    await details(); await inputs();
    const audioBefore = await page.evaluate(() => (window.__physicsAudioContexts ?? []).length);
    await click("▶ Hear the chirp"); check(await control("Stop sound").count() === 1, "chirp audio starts from its button");
    check(await page.evaluate((n) => window.__physicsAudioContexts.length === n + 1, audioBefore), "chirp creates its own audio context");
    await click("Spectrum"); await page.waitForFunction((n) => window.__physicsAudioContexts.slice(n).every((c) => c.state === "closed"), audioBefore, { timeout: 20000 }); check(true, "leaving Instruments closes its chirp audio context");
  });
  await visit("Observe / Four missions and input/check controls", async () => {
    await click("Missions"); const missionLabels = ["Identify the star", "Measure a Cepheid", "Detect a transit", "Weigh a star"];
    // Only the top four mission chips; element overlays are checked in their own view.
    for (const title of missionLabels.slice(0, 4)) { await click(title); await inputs(); const hint = control("Hint"); if (await hint.count()) { await hint.click(); check(await control("Hide hint").count() > 0, "mission hint expands"); } await healthy(title); if (title === "Measure a Cepheid") { await cepheidFormFits(); await snapshot("observe-cepheid"); } }
    await snapshot("observe-missions");
  });
  await leaveScene();
  await openPanel("observe:toolkit", "Observer's toolkit (calculators)"); await visit("Observe / Quick calculator toolkit", async () => { await numericFields(); }); await closePanel();
}

async function planetsci() {
  await openScene("planetsci:scene", "Planet Lab");
  await visit("Planet Lab / Worlds: cutaways, comparison, tilt, oceans", async () => {
    for (const sub of ["Cutaway", "Gravity & escape", "Day, tilt, seasons", "Ocean worlds"]) { await click(sub); await inputs(); await healthy(sub); }
    await click("Day, tilt, seasons"); await click("Venus");
    const tilt = root.getByRole("slider", { name: /What-if axial tilt/ }); check(Number(await tilt.getAttribute("max")) >= 177 && Number(await tilt.inputValue()) === 177, "Venus tilt fits the what-if control");
    await snapshot("planet-worlds");
  });
  await visit("Planet Lab / Earth: four tectonics modes, atmosphere, tides, cycles", async () => {
    await click("Earth"); for (const sub of ["Spreading ridge", "Subduction", "Collision", "Hotspot", "Atmosphere", "Tides", "Milankovitch"]) { await click(sub); await inputs(); await healthy(sub); }
    const time = root.getByRole("slider", { name: /Time \(thousand/ }); await setRange(time, 50); await click("Play through time"); await click("Stop");
    check(Number(await time.inputValue()) >= 50, "Milankovitch starts and stops at the selected date");
    await click("Tides"); await click("Pause lunar cycle"); const age = root.getByRole("slider", { name: /^Moon age/ }); await setRange(age, 20); await click("Animate lunar cycle"); await click("Pause lunar cycle"); check(Number(await age.inputValue()) >= 20, "tides preserve the selected Moon age");
  });
  await visit("Planet Lab / Climate: all models and live reset readouts", async () => {
    await click("Climate"); for (const sub of ["Greenhouse", "Snowball & runaway", "Habitable zone", "Losing air", "Warm Mars"]) { await click(sub); await inputs(); await healthy(sub); }
    await click("Snowball & runaway"); await click("Freeze Earth (225 K)"); check(await textHas("snowball"), "freeze updates state immediately"); await click("Reset to 288 K"); check(await textHas("temperate"), "temperature reset updates state immediately");
  });
  await visit("Planet Lab / Impacts: presets, material, Moon and reset", async () => {
    await click("Impacts"); await inputs();
    const presets = ["Chicxulub", "Tunguska", "Chelyabinsk", "Meteor Crater", "Tycho"];
    for (const p of presets) { const b = control(new RegExp(p)); if (await b.count()) { await b.click(); await healthy(p); } }
    await click("Reset"); check(await root.getByRole("slider", { name: /^Diameter/ }).evaluate((e) => Math.abs(Number(e.value) - 2) < 0.01), "impact reset restores 100 m projectile");
  });
  await visit("Planet Lab / Defence: target lock, plan, launch and reset", async () => {
    await click("Defence"); check(await root.getByRole("slider", { name: /^Asteroid diameter/ }).isDisabled(), "mission target is locked"); await inputs();
    await click("Launch deflection"); check(await textHas("Launched with momentum factor"), "deflection result describes achieved shift"); await click("Reset"); check(!await textHas("Launched with momentum factor"), "defence reset clears previous result");
  });
  await visit("Planet Lab / Moon: phase continuity, eclipses, recession and replay", async () => {
    await click("Moon"); await click("Pause"); const age = root.getByRole("slider", { name: /^Moon age/ }); await setRange(age, 20); await click("Animate");
    await page.waitForFunction((e) => (window.__physicsCanvasTexts?.get(e) ?? []).some((v) => { const m = v.match(/age ([\d.]+) d/); return m && Number(m[1]) > 20.1 && Number(m[1]) < 22; }), await root.locator("canvas").first().elementHandle(), { timeout: 20000 });
    await click("Pause"); check(Number(await age.inputValue()) > 20, "Moon animation advances from the selected phase and pauses there");
    for (const sub of ["Eclipses & saros", "Recession", "Giant impact"]) { await click(sub); await inputs(); await healthy(sub); }
    await click("Replay"); await snapshot("planet-moon-impact");
  });
  await visit("Planet Lab / Sky and life: all four views", async () => {
    await click("Sky & life"); for (const sub of ["Comet tails", "Meteor showers", "Meteorites", "Astrobiology & Drake"]) { await click(sub); await inputs(); await healthy(sub); }
  });
  await visit("Planet Lab / Mission summary", async () => {
    const destinations = ["Defence", "Climate", "Moon", "Climate"];
    for (let i = 0; i < destinations.length; i++) {
      await click("Missions"); check(await textHas("Stop the asteroid"), "all mission cards remain accessible");
      await root.getByRole("button", { name: "Go", exact: true }).nth(i).click();
      check(await control(destinations[i]).getAttribute("aria-pressed") === "true", `mission link opens ${destinations[i]}`);
    }
    await click("Missions"); await click("Reset progress"); check(await textHas("0 / 4 complete"), "mission progress reset clears the existing summary");
  });
  await leaveScene();
  await openPanel("planetsci:panel", "Planetary science tools");
  await visit("Planet Lab / Tools: impact, Torino, Drake, gravity and eclipses", async () => {
    await inputs(); for (const title of ["Torino scale", "Drake equation", "Gravity and escape velocity", "Upcoming eclipses"]) { const summary = root.locator("summary").filter({ hasText: title }); await summary.click(); await inputs(); check((await root.innerText()).includes(title), `${title} opens`); await summary.click(); }
  }); await closePanel();
}

const modules = { relativity, orbmech, astro, extreme, observe, planetsci };
// Selected views are captured separately from the full interaction pass so a
// slow software-rendered screenshot cannot hide completed functional coverage.
const visualViews = {
  relativity: async () => {
    await openScene("relativity:lab", "Relativity Lab");
    await click("Black hole"); await click("Spin");
    await page.waitForFunction((e) => (window.__physicsCanvasTexts?.get(e) ?? []).some((text) => text.startsWith("shadow 2.6 r_s")), await root.locator("canvas").first().elementHandle(), { timeout: 25000 });
    await healthy("Relativity black-hole spin view"); await snapshot("relativity-black-hole");
    await click("Special rel."); await healthy("Relativity clocks and twins view"); await snapshot("relativity-special");
    await leaveScene();
  },
  orbmech: async () => {
    await openScene("orbmech:lab", "Orbital mechanics lab");
    await click("Transfers"); await click("Rocket eq.");
    await healthy("Orbital rocket calculator view"); await snapshot("orbital-rocket");
    await leaveScene();
  },
  astro: async () => {
    await openScene("astro:scene", "Stars & the Sun (HR, fusion, limits)");
    await click("Fusion & elements"); await click("Where elements come from");
    await healthy("Stellar element table view"); await snapshot("stellar-elements");
    await leaveScene();
  },
  extreme: async () => {
    await openScene("extreme:lab", "Extreme physics lab");
    await click("Warp bubble");
    await healthy("Extreme warp view"); await snapshot("extreme-warp");
    await leaveScene();
  },
  observe: async () => {
    await openScene("observe:how-we-know", "How we know: light & observation");
    await click("Missions"); await click("Measure a Cepheid");
    await root.getByRole("spinbutton", { name: "Distance", exact: true }).scrollIntoViewIfNeeded();
    await root.locator("main").evaluate((e) => { e.scrollLeft = 0; });
    await cepheidFormFits();
    await healthy("Observe Cepheid form view"); await snapshot("observe-cepheid");
    await leaveScene();
  },
  planetsci: async () => {
    await openScene("planetsci:scene", "Planet Lab");
    await click("Day, tilt, seasons"); await click("Venus");
    if (vp === "mobile") await page.waitForFunction((e) => (window.__physicsCanvasTexts?.get(e) ?? []).includes("day = 243.0 days"), await root.locator("canvas").first().elementHandle(), { timeout: 20000 });
    await healthy("Planet Venus tilt view"); await snapshot("planet-worlds");
    await click("Moon"); await click("Giant impact");
    await healthy("Planet Moon formation view"); await snapshot("planet-moon-impact");
    await leaveScene();
  },
};
for (const name of viewportNames) {
  vp = name;
  const mobile = name === "mobile";
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 };
  const browser = await chromium.launch(browserLaunchOptions());
  try {
    const context = await browser.newContext({ viewport, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1, reducedMotion: "reduce" });
    page = await context.newPage(); page.setDefaultTimeout(20000);
    await page.addInitScript(() => {
      localStorage.setItem("apsis-polish-v1", JSON.stringify({ tutorialDone: true }));
      localStorage.setItem("relativity:learn-seen", "1");
      for (const key of ["relativity:done", "astro:missions-done", "observe:missions-v1", "planetsci:missions-done", "extreme:hawking-progress"]) localStorage.setItem(key, "null");
      // Observe rendered canvas labels without changing drawing or simulation state.
      window.__physicsCanvasTexts = new WeakMap();
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (...values) {
        const rows = window.__physicsCanvasTexts.get(this.canvas) ?? [];
        rows.push(String(values[0])); if (rows.length > 80) rows.splice(0, rows.length - 80);
        window.__physicsCanvasTexts.set(this.canvas, rows);
        return Reflect.apply(fillText, this, values);
      };
      window.__physicsAudioContexts = [];
      const Real = window.AudioContext;
      if (Real) window.AudioContext = new Proxy(Real, { construct(target, args) { const ctx = Reflect.construct(target, args); window.__physicsAudioContexts.push(ctx); return ctx; } });
    });
    page.on("pageerror", (e) => record(false, "page error", e.message));
    page.on("console", (m) => { if (m.type() === "error" && !ignoreConsole.test(m.text())) record(false, "console error", m.text().slice(0, 240)); });
    const boot = async () => {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => window.__apsis?.engine && window.__apsisIds?.scenes?.includes("relativity:lab"), null, { timeout: 60000 });
      await page.getByRole("button", { name: "Menu", exact: true }).waitFor({ timeout: 30000 });
    };
    await boot();
    for (const mod of only) {
      if (!modules[mod]) throw new Error(`Unknown module ${mod}`);
      current = `${mod} / ${visualOnly ? "selected visual checks" : "module entry"}`;
      try { await (visualOnly ? visualViews[mod] : modules[mod])(); } catch (e) { if (e instanceof CaptureError) throw e; record(false, `${mod}: module interrupted`, e.message); await boot(); }
    }
  } catch (e) { record(false, e instanceof CaptureError ? "viewport stopped after capture failure" : "viewport runtime failed", e.message.split("\n")[0]);
  } finally { await browser.close(); }
}
writeFileSync(`${output}/results.json`, JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`Physics interaction suite: ${results.length - failed.length} passed; ${failed.length} failed.`);
if (failed.length) process.exitCode = 1;
