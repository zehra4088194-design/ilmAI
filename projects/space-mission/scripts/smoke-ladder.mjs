// One-zoom checks: wheel scrubbing through Earth -> Solar System -> Voyager & stars -> Milky Way -> Universe (and on to the
// edge of the observable universe), cross-fade, crisp canvases, snapping, ⋯ menu, Starships (10 s count), sandbox + fabric,
// simple missions and the launch -> orbit hand-off.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { browserLaunchOptions } from "./browser-launch.mjs";
import { captureViewport } from "./capture-viewport.mjs";
const url = process.argv[2] ?? "http://127.0.0.1:8080/?welcome=0";
const shots = process.argv.includes("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
const out = [];
const check = (name, ok, extra = "") => { out.push({ name, ok }); console.log(ok ? "ok  " : "FAIL", name, extra); };
if (shots) await mkdir(shots, { recursive: true });
const b = await chromium.launch(browserLaunchOptions());
const only = process.argv.includes("--vp") ? process.argv[process.argv.indexOf("--vp") + 1] : null;
try {
for (const [label, vp, touch] of [["desktop", { width: 1280, height: 800 }, false], ["mobile", { width: 390, height: 844 }, true]]) {
  if (only && only !== label) continue;
  const ctx = await b.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const p = await ctx.newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const navigationUrls = [];
  p.on("framenavigated", (frame) => { if (frame === p.mainFrame()) navigationUrls.push(frame.url()); });
  await p.goto(url, { waitUntil: "domcontentloaded" });
  // The world container is server-rendered; wait for actual scene hydration before sending input.
  await p.waitForFunction(() => window.__apsisEarth && window.__apsisSandbox && window.__apsisZ === 0, null, { timeout: 45000 });
  const documentTimeOrigin = await p.evaluate(() => performance.timeOrigin);
  await p.waitForTimeout(250);
  const layers = () => p.evaluate(() => [...document.querySelectorAll("[data-world] [data-scene]")].map((l) => ({ s: l.dataset.scene, op: +getComputedStyle(l).opacity })));
  const z = () => p.evaluate(() => window.__apsisZ);
  const crisp = () => p.evaluate(() => [...document.querySelectorAll("[data-world] canvas")].filter((c) => c.clientWidth > 100).every((c) => c.width >= c.clientWidth * 0.9));
  const sceneIds = ["orbit:earth-orbit", "solar:scene", "local:scene", "galaxy:milky-way", "cosmos:universe"];
  const waitForSettled = async (idx) => {
    try {
      await p.waitForFunction(({ idx, scene }) => {
        const visible = document.querySelectorAll("[data-world] [data-scene]");
        return window.__apsisZ === idx && visible.length === 1 && visible[0].dataset.scene === scene
          && typeof window.__apsisScroll?.[scene] === "function";
      }, { idx, scene: sceneIds[idx] }, { timeout: 15000, polling: 100 });
    } catch (cause) {
      throw new Error(`[${label}] world did not settle on ${sceneIds[idx]} within 15 seconds: z=${await z()}, layers=${JSON.stringify(await layers())}`, { cause });
    }
  };
  const wheel = async (dy, n = 1, point = { x: vp.width / 2, y: vp.height / 2 }) => { await p.mouse.move(point.x, point.y); for (let i = 0; i < n; i++) { await p.mouse.wheel(0, dy); await p.waitForTimeout(40); } };
  const pinch = async (point, ratio, radius = Math.min(60, vp.width * 0.15)) => {
    const cdp = await ctx.newCDPSession(p);
    const points = (r) => [{ x: point.x - r, y: point.y, id: 1 }, { x: point.x + r, y: point.y, id: 2 }];
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(radius) });
    for (let step = 1; step <= 16; step++) {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(radius * Math.pow(ratio, step / 16)) });
      await p.waitForTimeout(20);
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await cdp.detach();
    await p.waitForTimeout(250);
  };
  // scroll toward a scale: scenes zoom first (toward the cursor), then the world moves on at their limit
  let sawMid = null;
  const inwardEntries = {};
  const inwardVisited = new Set();
  const goTo = async (idx) => {
    for (let k = 0; k < 360; k++) {
      const zz = await z();
      if (Math.abs(zz - idx) < 0.025) break;
      await wheel(zz < idx ? 250 : -250); await p.waitForTimeout(70);
      const zn = await z();
      if (zn > 0.3 && zn < 0.7 && !sawMid) {
        sawMid = { li: await layers(), crisp: await crisp() };
        const frames = await p.evaluate(() => window.__apsisEarth?.camera().frames);
        await p.waitForTimeout(80);
        sawMid.frozen = frames !== undefined && frames === await p.evaluate(() => window.__apsisEarth?.camera().frames);
      }
      if (idx === 0) {
        const visible = await layers();
        for (const l of visible) inwardVisited.add(l.s);
        const state = await p.evaluate(() => ({
          galaxy: window.__galaxy ? Math.min(window.__galaxy.W, window.__galaxy.H) * 0.92 / window.__galaxy.cam.k : null,
          local: window.__apsisLocal?.l ?? null,
          solar: window.__apsisSolar?.zoom ?? null,
        }));
        for (const [key, value] of Object.entries(state)) if (value !== null && inwardEntries[key] === undefined) inwardEntries[key] = value;
      }
    }
    // At low software-renderer FPS, near the rung is still a live cross-fade.
    // Wait for the exact snapped position and removal of the leaving scene.
    await waitForSettled(idx);
  };
  let li = await layers();
  check(`[${label}] starts on Earth only, controls hidden`, li.length === 1 && li[0].s === "orbit:earth-orbit" && (await p.$$eval("[data-world] [data-hud]", (e) => e.length > 0 && e.every((x) => getComputedStyle(x).visibility === "hidden"))));
  const earthBefore = await p.evaluate(() => ({ point: window.__apsisEarth.toScreen(1700, 2000), camera: window.__apsisEarth.camera() }));
  await wheel(-150, 1, earthBefore.point);
  const earthAfter = await p.evaluate(() => ({ point: window.__apsisEarth.toScreen(1700, 2000), camera: window.__apsisEarth.camera() }));
  check(`[${label}] Earth zooms toward the cursor`, earthAfter.camera.viewKm < earthBefore.camera.viewKm && Math.hypot(earthAfter.point.x - earthBefore.point.x, earthAfter.point.y - earthBefore.point.y) < 1);
  const sandboxBefore = await p.evaluate(() => ({ frames: window.__apsisSandbox.frames, time: window.__apsisSandbox.time }));
  await p.waitForTimeout(200);
  const sandboxAfter = await p.evaluate(() => ({ frames: window.__apsisSandbox.frames, time: window.__apsisSandbox.time }));
  check(`[${label}] hidden sandbox stops drawing and simulating`, sandboxAfter.frames === sandboxBefore.frames && sandboxAfter.time === sandboxBefore.time);
  await goTo(1);
  check(`[${label}] Earth -> Solar System: two layers cross-fade mid-zoom`, !!sawMid && sawMid.li.length === 2 && sawMid.li.every((l) => l.op > 0.02 && l.op < 0.99), JSON.stringify(sawMid?.li));
  check(`[${label}] mid-zoom canvases are full resolution (no 1990 pixels)`, !!sawMid && sawMid.crisp);
  check(`[${label}] leaving scene keeps its last frame during the crossfade`, !!sawMid && sawMid.frozen);
  if (shots) await captureViewport(p, `${shots}/${label}-solar.png`);
  check(`[${label}] rests on the Solar System`, Math.abs((await z()) - 1) < 0.03, `z=${await z()}`);
  await goTo(2);
  check(`[${label}] Voyager & stars view`, (await layers()).some((l) => l.s === "local:scene") && (await p.locator("text=Voyager 1 right now").count()) > 0);
  const v1text = await p.locator("text=/AU from the Sun/").first().textContent().catch(() => "");
  check(`[${label}] Voyager 1 distance is shown`, /\d+ AU from the Sun/.test(v1text ?? ""), v1text ?? "");
  if (shots) await captureViewport(p, `${shots}/${label}-voyager.png`);
  if (touch) {
    await wheel(300, 3);
    const focus = { x: vp.width * 0.62, y: vp.height * 0.53 };
    const before = await p.evaluate((point) => {
      const canvas = document.querySelector('[data-world] [data-scene="local:scene"] canvas');
      const probe = { nativeMoves: 0, calls: 0, handler: window.__apsisScroll["local:scene"], canvas };
      probe.listener = () => { probe.nativeMoves++; };
      canvas.addEventListener("pointermove", probe.listener);
      window.__apsisScroll["local:scene"] = (...args) => { probe.calls++; return probe.handler(...args); };
      window.__pinchProbe = probe;
      return { l: window.__apsisLocal.l, world: window.__apsisLocal.fromScreen(point.x, point.y) };
    }, focus);
    await pinch(focus, 1.6);
    const after = await p.evaluate((point) => {
      const probe = window.__pinchProbe;
      probe.canvas.removeEventListener("pointermove", probe.listener);
      window.__apsisScroll["local:scene"] = probe.handler;
      const result = { l: window.__apsisLocal.l, point: window.__apsisLocal.toScreen(point.x, point.y), nativeMoves: probe.nativeMoves, calls: probe.calls };
      delete window.__pinchProbe;
      return result;
    }, before.world);
    const expected = before.l - Math.log10(1.6) * 1.6 * 1.09;
    check(`[${label}] real touch pinch anchors to the fingers`, Math.abs(after.l - expected) < 0.015 && Math.hypot(after.point.x - focus.x, after.point.y - focus.y) < 8, JSON.stringify(after));
    check(`[${label}] pinch is handled once, without the scene's own pinch`, after.calls > 0 && after.nativeMoves === 0);
    for (let k = 0; k < 15 && (await p.evaluate(() => window.__apsisLocal?.l ?? 6)) < 5.899; k++) await wheel(800);
    await pinch({ x: vp.width / 2, y: vp.height * 0.46 }, 0.25, vp.width * 0.22);
    await waitForSettled(3);
    check(`[${label}] pinch crosses from Voyager & stars into the Milky Way`, Math.abs((await z()) - 3) < 0.03);
  }
  await goTo(3);
  check(`[${label}] Milky Way`, (await layers()).some((l) => l.s === "galaxy:milky-way"));
  await goTo(4);
  check(`[${label}] Universe`, (await layers()).some((l) => l.s === "cosmos:universe") && Math.abs((await z()) - 4) < 0.03);
  const cos = () => p.evaluate(() => { const c = window.__apsisCosmos; return c ? { l: c.l, ox: c.ox, oy: c.oy } : null; });
  const milkyWayPoint = { x: vp.width / 2, y: vp.height * 0.43 };
  for (let k = 0; k < 15; k++) { await wheel(800, 1, milkyWayPoint); await p.waitForTimeout(90); }
  let cv = await cos();
  check(`[${label}] keeps zooming out inside the Universe to its edge (10^${cv?.l.toFixed(2)} Mly)`, !!cv && cv.l > 4.3 && Math.abs((await z()) - 4) < 0.03);
  if (shots) await captureViewport(p, `${shots}/${label}-universe-edge.png`);
  check(`[${label}] canvases crisp at the edge`, await crisp());
  // dive toward Andromeda: zoom in with the cursor over it
  await p.mouse.move(milkyWayPoint.x, milkyWayPoint.y); // keep the actual Milky Way position fixed while returning from the far view
  for (let k = 0; k < 30 && (await cos()).l > 0.75; k++) { await p.mouse.wheel(0, -500); await p.waitForTimeout(90); }
  await p.waitForTimeout(500);
  let m31 = await p.evaluate(() => window.__apsisCosmos?.hit("m31") ?? null);
  check(`[${label}] Andromeda is on the map`, !!m31, JSON.stringify(m31) + " ids=" + JSON.stringify(await p.evaluate(() => window.__apsisCosmos?.ids?.().slice(0, 12))) + " cos=" + JSON.stringify(await cos()));
  if (m31) {
    const before = await cos();
    await p.mouse.move(m31.x, m31.y);
    for (let k = 0; k < 14; k++) {
      const state = await cos(), near = Math.log10(0.06) + 0.08;
      if (!state || state.l <= near + 0.001) break;
      const dy = Math.max(-400, (near - state.l) * Math.LN10 / (0.0011 * 1.09));
      await p.mouse.wheel(0, dy); await p.waitForTimeout(90);
    }
    await p.waitForTimeout(500);
    const after = await cos(), m31b = await p.evaluate(() => window.__apsisCosmos?.hit("m31") ?? null);
    check(`[${label}] zooming at the cursor dives into Andromeda (stays under the cursor)`, after.l < before.l - 0.3 && !!m31b && Math.hypot(m31b.x - m31.x, m31b.y - m31.y) < 80, `l ${before.l.toFixed(2)} -> ${after.l.toFixed(2)}; moved ${m31b ? Math.hypot(m31b.x - m31.x, m31b.y - m31.y).toFixed(0) : "lost"} px`);
    check(`[${label}] Andromeda grows as the camera approaches`, !!m31b && m31b.r > m31.r * 3);
    if (shots) await captureViewport(p, `${shots}/${label}-andromeda.png`);
    check(`[${label}] canvases crisp while diving`, await crisp());
  }
  // Keep zooming from the off-centre galaxy: it must not trap us at the inner limit.
  await goTo(0);
  li = await layers();
  check(`[${label}] zoom in again returns to Earth, smooth + crisp`, li.length === 1 && li[0].s === "orbit:earth-orbit" && (await crisp()), `z=${await z()}`);
  check(`[${label}] inward zoom visits every scene`, ["cosmos:universe", "galaxy:milky-way", "local:scene", "solar:scene", "orbit:earth-orbit"].every((id) => inwardVisited.has(id)));
  check(`[${label}] inward scene entries start at their wide limits`, Math.abs(inwardEntries.galaxy - 300000) < 100 && Math.abs(inwardEntries.local - 5.9) < 0.01 && Math.abs(inwardEntries.solar - 0.05) < 0.001, JSON.stringify(inwardEntries));
  // menu + starships
  await p.getByRole("button", { name: "Menu" }).click();
  await p.locator('[role=menu]').getByRole("button", { name: /Starships/ }).click(); await p.waitForTimeout(1500);
  check(`[${label}] Starships picker`, (await p.locator("text=1 · Starship").count()) === 1 && (await p.locator("text=2 · Mission").count()) === 1);
  await p.getByRole("button", { name: /Launch · T-10 s/ }).click();
  await p.waitForFunction(() => {
    const value = document.querySelector("[data-scene='launch-scene'] .font-mono")?.textContent?.trim() ?? "";
    const match = /^T([-+])00:(\d{2}(?:\.\d+)?)$/.exec(value);
    return !!match && (match[1] === "+" || Number(match[2]) < 10);
  }, null, { timeout: 15000, polling: 100 });
  const clock = await p.locator("[data-scene='launch-scene'] .font-mono").first().textContent().catch(() => "");
  check(`[${label}] countdown is seconds, not days (${clock})`, /^T[-+]00:\d{2}(?:\.\d+)?$/.test((clock ?? "").trim()), clock ?? "");
  if (shots) { await p.waitForTimeout(6000); await captureViewport(p, `${shots}/${label}-starship.png`); }
  await p.keyboard.press("Escape"); await p.waitForTimeout(1500);
  // missions
  await p.getByRole("button", { name: "Menu" }).click();
  await p.locator("summary", { hasText: "Missions" }).click();
  const done = await p.$$eval('[role="menu"] li', (els) => els.filter((e) => e.textContent.startsWith("✓")).length);
  check(`[${label}] zoom missions tick off (${done} complete)`, done >= 4);
  // sandbox + fabric
  await p.getByRole("button", { name: /Spacetime fabric/ }).click();
  await p.locator("[data-world]").waitFor({ state: "detached", timeout: 15000 });
  check(`[${label}] fabric opens the sandbox`, (await p.$$("[data-world]")).length === 0 && (await p.$$("canvas")).length > 0);
  const runningFrames = await p.evaluate(() => window.__apsisSandbox.frames);
  try {
    await p.waitForFunction((before) => window.__apsisSandbox?.active && window.__apsisSandbox.frames > before, runningFrames, { timeout: 15000, polling: 100 });
  } catch (cause) {
    const state = await p.evaluate(() => ({ active: window.__apsisSandbox?.active, frames: window.__apsisSandbox?.frames, time: window.__apsisSandbox?.time }));
    throw new Error(`[${label}] sandbox did not draw a new frame within 15 seconds after opening: before=${runningFrames}, now=${JSON.stringify(state)}`, { cause });
  }
  check(`[${label}] sandbox resumes when opened`, (await p.evaluate(() => window.__apsisSandbox.frames)) > runningFrames);
  await p.mouse.move(vp.width / 3, vp.height / 2); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(800);
  await p.keyboard.press("Escape");
  await p.waitForFunction(() => document.querySelector("[data-world]") && window.__apsisSandbox?.active === false, null, { timeout: 15000, polling: 100 });
  await waitForSettled(0);
  check(`[${label}] Esc leaves the sandbox for the zoom`, (await p.$$("[data-world]")).length === 1);
  const pausedFrames = await p.evaluate(() => window.__apsisSandbox.frames);
  await p.waitForTimeout(250);
  check(`[${label}] sandbox pauses again after exit`, (await p.evaluate(() => window.__apsisSandbox.frames)) === pausedFrames);
  // launch -> orbit hand-off
  await p.evaluate(() => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: "launch-scene", full: true } }))); await p.waitForTimeout(1500);
  await p.evaluate(() => window.dispatchEvent(new CustomEvent("apsis:orbit-reached", { detail: { altKm: 420, incDeg: 51.6, ecc: 0.001, vehicle: "falcon9" } })));
  await p.locator('[data-scene="orbit:earth-orbit"]:not([data-world] *)').waitFor({ timeout: 15000 });
  check(`[${label}] launch hands over to Earth orbit`, !!(await p.$('[data-scene="orbit:earth-orbit"]:not([data-world] *)')));
  const finalTimeOrigin = await p.evaluate(() => performance.timeOrigin);
  check(`[${label}] browser session stayed intact (no document reload during the checks)`, finalTimeOrigin === documentTimeOrigin,
    finalTimeOrigin === documentTimeOrigin ? "" : `timeOrigin ${documentTimeOrigin} -> ${finalTimeOrigin}; navigations=${JSON.stringify(navigationUrls)}`);
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => window.__apsisEarth && window.__apsisZ === 0, null, { timeout: 45000 });
  check(`[${label}] returning visitor hydrates with a dismissed zoom hint`, (await p.locator(".apsis-hint").count()) === 0 && !errs.some((e) => e.includes("Hydration failed")));
  check(`[${label}] no page errors`, errs.length === 0, errs.slice(0, 2).join(" | "));
  await ctx.close();
}
} finally {
  await b.close();
}
const bad = out.filter((o) => !o.ok);
console.log(`\n${out.length - bad.length} passed, ${bad.length} failed`);
process.exit(bad.length ? 1 : 0);
