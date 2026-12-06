// Old and new instances of the same scene overlap during full-scene crossfades.
// Exiting one must not delete the other's scroll handler or camera debug hook.
import { chromium } from "playwright";
import { browserLaunchOptions } from "./browser-launch.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:8080/?welcome=0";
const only = process.argv.includes("--vp") ? process.argv[process.argv.indexOf("--vp") + 1] : null;
const browser = await chromium.launch(browserLaunchOptions());
const cases = ["orbit:earth-orbit", "solar:scene", "local:scene", "galaxy:milky-way", "cosmos:universe"];
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok }); console.log(ok ? "ok  " : "FAIL", name, extra); };

try {
  for (const [label, viewport, touch] of [["desktop", { width: 1280, height: 800 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
    if (only && only !== label) continue;
    const context = await browser.newContext({ viewport, isMobile: touch, hasTouch: touch });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__apsisEarth && window.__apsisZ === 0, null, { timeout: 45000 });
    const camera = (id) => page.evaluate((scene) => {
      const value = scene === "orbit:earth-orbit" ? window.__apsisEarth?.camera().viewKm
        : scene === "solar:scene" ? window.__apsisSolar?.zoom
        : scene === "local:scene" ? window.__apsisLocal?.l
        : scene === "galaxy:milky-way" ? window.__galaxy?.cam.k
        : window.__apsisCosmos?.l;
      return { value, z: window.__apsisZ, registered: typeof window.__apsisScroll?.[scene] === "function" };
    }, id);
    const settledWorld = async (rung, scene, timeout = 20000) => {
      try {
        await page.waitForFunction(({ rung, scene }) => {
          const layers = document.querySelectorAll("[data-world] [data-scene]");
          return window.__apsisZ === rung && layers.length === 1 && layers[0].dataset.scene === scene
            && typeof window.__apsisScroll?.[scene] === "function";
        }, { rung, scene }, { timeout, polling: 100 });
      } catch (cause) {
        throw new Error(`[${label}] world did not settle on ${scene}: ${JSON.stringify(await camera(scene))}`, { cause });
      }
    };

    for (const [index, id] of cases.entries()) {
      await page.evaluate((scene) => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: scene } })), id);
      // onSettle records the return rung only at the exact snap. Opening the
      // full scene while z is merely close can correctly return to the prior rung.
      await settledWorld(index, id);
      await page.evaluate((scene) => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: scene, full: true } })), id);
      await page.locator("[data-world]").waitFor({ state: "detached", timeout: 15000 });
      await page.waitForTimeout(100); // allow the departing component's passive cleanup to run
      const full = page.locator(`[data-apsis-scenes] > [data-scene="${id}"]`);
      const inFull = await camera(id);
      check(`[${label}] ${id}: full scene owns its hooks after the old world unmounts`, inFull.registered && Number.isFinite(inFull.value));
      await full.getByRole("button", { name: /Exit/i }).first().click();
      await full.waitFor({ state: "detached", timeout: 15000 });
      await settledWorld(index, id, 15000);
      await page.waitForTimeout(100);
      const before = await camera(id);
      await page.mouse.move(viewport.width * 0.55, viewport.height * 0.52);
      await page.mouse.wheel(0, 80);
      await page.waitForTimeout(100);
      const after = await camera(id);
      check(`[${label}] ${id}: Exit preserves the new world camera and scroll handler`, before.registered && after.registered && Number.isFinite(before.value) && Number.isFinite(after.value) && Math.abs(after.value - before.value) > 1e-9 && Math.abs(after.z - index) < 0.001, JSON.stringify({ before, after }));
    }
    check(`[${label}] same-scene handoffs have no page errors`, errors.length === 0, errors.join(" | "));
    await context.close();
  }
} finally {
  await browser.close();
}
const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exitCode = failed.length ? 1 : 0;
