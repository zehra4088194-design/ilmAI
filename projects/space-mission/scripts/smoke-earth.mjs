// Focused regression: Earth cursor/touch anchoring and suspended sandbox work.
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { browserLaunchOptions } from "./browser-launch.mjs";

const url = process.argv[2] ?? "http://127.0.0.1:8080/?welcome=0";
const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch(browserLaunchOptions());
const results = [];
const check = (name, ok, details = "") => {
  results.push({ name, ok });
  console.log(ok ? "ok  " : "FAIL", name, details);
};

try {
  for (const [label, viewport, mobile] of [["desktop", { width: 1280, height: 800 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
    await context.addInitScript(() => localStorage.setItem("apsis-polish-v1", JSON.stringify({ tutorialDone: true })));
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    // Slow hydration exposes any eager Polish mutation of the server-rendered
    // canvas. Restore normal speed before the interaction/frame assertions.
    const initialLoad = await context.newCDPSession(page);
    await initialLoad.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto(url);
    await page.waitForFunction(() => window.__apsisEarth && window.__apsisSandbox && window.__apsisPolish);
    await initialLoad.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await initialLoad.detach();
    const readout = page.getByText("Earth day/night is for this real date. Drag to rotate, wheel or pinch to zoom.", { exact: true });
    const hidden = !await readout.isVisible();
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    const sceneControls = page.getByRole("menu").getByRole("button", { name: /Scene controls/ });
    await sceneControls.click();
    const shown = await readout.isVisible();
    await sceneControls.click();
    check(`[${label}] Earth date and instructions appear only with Scene controls`, hidden && shown && !await readout.isVisible());
    await page.keyboard.press("Escape");
    const activity = () => page.evaluate(() => ({ base: { ...window.__apsisSandbox }, polish: { ...window.__apsisPolish } }));
    const initial = await activity();
    await page.waitForTimeout(500);
    const idle = await activity();
    check(`[${label}] hidden sandbox simulation and artwork have no RAF frames`, !idle.base.active && !idle.polish.active && idle.base.frames === initial.base.frames && idle.polish.frames === initial.polish.frames, JSON.stringify(idle));

    if (!mobile) {
      await page.evaluate(() => {
        for (const id of ["orbit:earth-orbit", "solar:scene", "galaxy:milky-way"]) window.__apsisCampaign.report("scene-open", { id });
      });
      await page.waitForSelector(".apsis-toast");
      await page.waitForFunction(() => document.querySelectorAll(".apsis-toast").length === 0, undefined, { timeout: 8000 });
      const afterToast = await activity();
      check(`[${label}] campaign notifications expire while the sandbox stays suspended`, afterToast.base.frames === idle.base.frames && afterToast.base.time === idle.base.time && afterToast.polish.frames === idle.polish.frames);
    }

    const anchor = await page.evaluate(() => window.__apsisEarth.toScreen(1700, 2000));
    const before = await page.evaluate(() => window.__apsisEarth.camera());
    await page.mouse.move(anchor.x, anchor.y);
    await page.mouse.wheel(0, -100);
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => ({ camera: window.__apsisEarth.camera(), point: window.__apsisEarth.toScreen(1700, 2000) }));
    const drift = Math.hypot(after.point.x - anchor.x, after.point.y - anchor.y);
    check(`[${label}] Earth wheel zoom keeps its point under the cursor`, after.camera.viewKm < before.viewKm && drift < 1, `${drift.toFixed(4)} px`);

    if (mobile) {
      const camera = await page.evaluate(() => window.__apsisEarth.camera());
      const mid = { x: viewport.width * 0.58, y: viewport.height * 0.42 };
      const cdp = await context.newCDPSession(page);
      const points = (half) => [{ id: 1, x: mid.x - half, y: mid.y }, { id: 2, x: mid.x + half, y: mid.y }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(50) });
      for (let half = 51; half <= 57; half++) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(half) });
        await page.waitForTimeout(16);
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      const zoomed = await page.evaluate(() => window.__apsisEarth.camera());
      // World pinch has gain 1.6; Earth's logarithmic zoom has gain 1.3.
      const expected = camera.viewKm * (50 / 57) ** (1.6 * 1.3);
      check(`[${label}] a real two-finger pinch is applied once`, Math.abs(zoomed.viewKm - expected) / expected < 0.02, `${zoomed.viewKm.toFixed(1)} km, expected ${expected.toFixed(1)} km`);
      const scale = camera.viewKm / zoomed.viewKm;
      const expectedCentre = { x: mid.x + (camera.x - mid.x) * scale, y: mid.y + (camera.y - mid.y) * scale };
      check(`[${label}] pinch stays anchored to the fingers`, Math.hypot(zoomed.x - expectedCentre.x, zoomed.y - expectedCentre.y) < 3);
      await cdp.detach();
    }
    if (shots) await page.screenshot({ path: `${shots}/${label}-earth.png` });
    if (!mobile) {
      await page.evaluate(() => window.dispatchEvent(new CustomEvent("apsis:open-panel", { detail: { id: "campaign:panel" } })));
      await page.locator('[data-apsis-panel="campaign:panel"]').getByRole("button", { name: "Play", exact: true }).first().click();
      await page.waitForFunction(() => window.__apsisSandbox?.active && window.__apsisPolish?.active && window.__apsisCampaign.tracker.getView().mission?.elapsed > 0);
      const mission = await page.evaluate(() => window.__apsisCampaign.tracker.getView().mission);
      const hud = page.getByRole("complementary", { name: "Mission", exact: true });
      check(`[${label}] Campaign Play reveals an advancing sandbox mission`, mission?.id === "first-light" && mission.elapsed > 0 && await hud.isVisible());
      await hud.getByRole("button", { name: "Quit", exact: true }).click();
      await page.getByRole("button", { name: "Back to the zoom", exact: true }).click();
      await page.waitForFunction(() => !window.__apsisSandbox?.active && !window.__apsisPolish?.active);
    }
    const openSandbox = async () => {
      await page.getByRole("button", { name: "Menu", exact: true }).click();
      await page.getByRole("menu").getByRole("button", { name: /Drop things/ }).click();
      await page.waitForFunction(() => window.__apsisSandbox?.active && window.__apsisPolish?.active);
    };
    await openSandbox();
    const started = await activity();
    await page.waitForTimeout(350);
    const running = await activity();
    check(`[${label}] sandbox simulation and artwork resume`, running.base.frames > started.base.frames && running.polish.frames > started.polish.frames);

    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await page.waitForTimeout(100);
    const bodies = await page.evaluate(() => window.__apsis.snapshot());
    await page.getByRole("button", { name: "Back to the zoom", exact: true }).click();
    await page.waitForFunction(() => !window.__apsisSandbox?.active && !window.__apsisPolish?.active);
    const stopped = await activity();
    await page.keyboard.press("Space"); // Must not toggle the hidden sandbox's Pause setting.
    await page.waitForTimeout(350);
    const frozen = await activity();
    check(`[${label}] returning to the zoom cancels both sandbox loops`, stopped.base.frames === frozen.base.frames && stopped.polish.frames === frozen.polish.frames && stopped.base.time === frozen.base.time);
    await openSandbox();
    await page.waitForTimeout(200);
    const resumedBodies = await page.evaluate(() => window.__apsis.snapshot());
    const paused = await page.getByRole("button", { name: "Play", exact: true }).getAttribute("aria-pressed");
    check(`[${label}] sandbox bodies and user Pause survive the round trip`, JSON.stringify(resumedBodies) === JSON.stringify(bodies) && paused === "true");
    check(`[${label}] no horizontal overflow or page errors`, errors.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), errors.join(" | "));
    await context.close();
  }
} finally {
  await browser.close();
}
const failures = results.filter((result) => !result.ok);
console.log(`\n${results.length - failures.length} passed, ${failures.length} failed`);
process.exitCode = failures.length ? 1 : 0;
