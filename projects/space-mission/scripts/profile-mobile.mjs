// Reproducible responsiveness sample, not a measurement of a physical phone.
// Usage: node scripts/profile-mobile.mjs <running app URL> [--cpu 4] [--seconds 3]
import { chromium } from "playwright";
import { browserLaunchOptions } from "./browser-launch.mjs";

const input = process.argv.slice(2);
const url = input.find((arg) => arg.startsWith("http")) ?? "http://127.0.0.1:8080/?welcome=0";
const value = (flag, fallback) => input.includes(flag) ? Number(input[input.indexOf(flag) + 1]) : fallback;
const cpu = Math.max(1, Math.min(20, value("--cpu", 4)));
const seconds = Math.max(1, Math.min(10, value("--seconds", 3)));
const browser = await chromium.launch(browserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await context.addInitScript(() => localStorage.setItem("apsis-polish-v1", JSON.stringify({ tutorialDone: true })));
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const cdp = await context.newCDPSession(page);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
await cdp.send("Performance.enable");
const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((metric) => [metric.name, metric.value]));
const samples = [];

async function sample(label, transition = false) {
  const before = await metrics();
  const pending = page.evaluate((duration) => new Promise((resolve) => {
    const times = [];
    const initial = performance.now();
    let previous = initial;
    const baseBefore = window.__apsisSandbox?.frames ?? 0;
    const polishBefore = window.__apsisPolish?.frames ?? 0;
    window.__apsisProfiling = true;
    const frame = (now) => {
      times.push(now - previous);
      previous = now;
      if (now - initial < duration) { requestAnimationFrame(frame); return; }
      const sorted = [...times].sort((a, b) => a - b);
      const percentile = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
      const elapsed = now - initial;
      window.__apsisProfiling = false;
      resolve({
        frames: times.length, seconds: elapsed / 1000, fps: times.length * 1000 / elapsed,
        medianMs: percentile(0.5), p95Ms: percentile(0.95), over50ms: times.filter((time) => time > 50).length,
        hiddenSandboxFrames: (window.__apsisSandbox?.frames ?? 0) - baseBefore,
        hiddenPolishFrames: (window.__apsisPolish?.frames ?? 0) - polishBefore,
      });
    };
    requestAnimationFrame(frame);
  }), seconds * 1000);
  if (transition) {
    await page.waitForFunction(() => window.__apsisProfiling === true);
    await page.keyboard.press("PageDown");
  }
  const result = await pending;
  const after = await metrics();
  const data = { label, ...result,
    taskMs: (after.TaskDuration - before.TaskDuration) * 1000,
    scriptMs: (after.ScriptDuration - before.ScriptDuration) * 1000,
    layoutMs: (after.LayoutDuration - before.LayoutDuration) * 1000,
  };
  samples.push(data);
  console.log(`${label}: ${data.fps.toFixed(1)} fps, median ${data.medianMs.toFixed(1)} ms, p95 ${data.p95Ms.toFixed(1)} ms, ${data.over50ms}/${data.frames} frames >50 ms; hidden sandbox ${data.hiddenSandboxFrames}, artwork ${data.hiddenPolishFrames}`);
}

try {
  await page.goto(url);
  await page.waitForFunction(() => window.__apsisEarth && window.__apsisPolish);
  const scenes = ["orbit:earth-orbit", "solar:scene", "local:scene", "galaxy:milky-way", "cosmos:universe"];
  for (const [rung, scene] of scenes.entries()) {
    await page.evaluate((id) => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id } })), scene);
    await page.waitForFunction((index) => Math.abs(window.__apsisZ - index) < 0.002, rung);
    await page.waitForTimeout(1000);
    await sample(scene);
  }
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: "orbit:earth-orbit" } })));
  await page.waitForFunction(() => Math.abs(window.__apsisZ) < 0.002);
  await page.waitForTimeout(500);
  await sample("Earth to Solar crossfade", true);
  console.log(JSON.stringify({ environment: { viewport: "390x844", dpr: 2, cpuThrottle: cpu, renderer: "Headless Chromium/software graphics; not a physical phone", secondsPerSample: seconds }, samples, pageErrors: errors }, null, 2));
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
