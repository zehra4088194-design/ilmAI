import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../../lib/sim/engine.ts";
import { MAX_BODIES } from "../../lib/sim/constants.ts";
import { BODIES, BODY_BY_ID, REAL_SYSTEM_IDS, PLANET_IDS, auToSim, HABITABLE_ZONE_AU } from "./data.ts";
import { spawnRealSolarSystem, spawnCatalog, orbitElements, sunEnergy } from "./sim.ts";
import { CODEX, sci, fmtPeriod } from "./codex.ts";
import { MISSIONS, relativeLaunch, dominantBody, INTRUDER_STABLE, INTRUDER_HZ } from "./missions.ts";
import { circularSpeed } from "../../lib/sim/constants.ts";

const advance = (e: Engine, seconds: number) => { for (let i = 0; i < seconds * 200; i++) e.advance(1 / 200); };

test("catalogue: unique ids, parents exist, spawn order valid", () => {
  const ids = new Set<string>();
  for (const b of BODIES) { assert.ok(!ids.has(b.id), b.id); ids.add(b.id); if (b.parent) assert.ok(BODY_BY_ID.has(b.parent), `${b.id} parent`); }
  const seen = new Set<string>();
  for (const id of REAL_SYSTEM_IDS) { const p = BODY_BY_ID.get(id)!.parent; assert.ok(!p || seen.has(p), `${id} before parent`); seen.add(id); }
  assert.ok(REAL_SYSTEM_IDS.length < MAX_BODIES);
});

test("real numbers spot checks", () => {
  assert.equal(BODY_BY_ID.get("earth")!.real.radiusKm, 6371);
  assert.ok(Math.abs(BODY_BY_ID.get("jupiter")!.real.massKg / BODY_BY_ID.get("earth")!.real.massKg - 317.8) < 0.5);
  assert.ok(BODY_BY_ID.get("ganymede")!.real.radiusKm > BODY_BY_ID.get("mercury")!.real.radiusKm);
  assert.ok(BODY_BY_ID.get("eris")!.real.massKg > BODY_BY_ID.get("pluto")!.real.massKg);
  assert.ok(BODY_BY_ID.get("eris")!.real.radiusKm < BODY_BY_ID.get("pluto")!.real.radiusKm);
  for (const id of ["triton", "halley"]) assert.ok(BODY_BY_ID.get(id)!.retro);
  assert.ok(auToSim(1) === 245 && auToSim(0.95) < 245 && auToSim(1.37) > 245);
  assert.ok(HABITABLE_ZONE_AU.inner < 1 && HABITABLE_ZONE_AU.outer > 1);
});

test("codex: entry for every body, unique ids, prefixed, formatting", () => {
  const ids = new Set(CODEX.map((c) => c.id));
  assert.equal(ids.size, CODEX.length);
  for (const b of BODIES) assert.ok(ids.has(`solar:${b.id}`), b.id);
  for (const c of CODEX) { assert.ok(c.id.startsWith("solar:")); assert.ok(c.body.length > 40); }
  const earth = CODEX.find((c) => c.id === "solar:earth")!;
  assert.ok(earth.facts!.some((f) => f.startsWith("Mass: 5.97")));
  assert.equal(sci(5.9722e24), "5.97 × 10²⁴");
  assert.match(fmtPeriod(365.256), /1\.00 years/);
  assert.match(fmtPeriod(90560), /248 years/);
});

test("Real Solar System spawns every body on a bound, sensible orbit", () => {
  const e = new Engine(); e.clear();
  const h = spawnRealSolarSystem(e, { belts: false });
  assert.equal(h.bodies.length, REAL_SYSTEM_IDS.length);
  const sun = h.byId.get("sun")!;
  for (const id of PLANET_IDS) assert.ok(sunEnergy(h.byId.get(id)!, sun) < 0, id);
  let px = 0, py = 0; for (const b of e.bodies) { px += b.vx * b.mass; py += b.vy * b.mass; }
  assert.ok(Math.hypot(px, py) < 1e-6, "momentum zeroed");
  assert.ok(Math.hypot(sun.vx, sun.vy) < 6, "sun only recoils");
  const triton = h.byId.get("triton")!, nep = h.byId.get("neptune")!;
  const cross = (triton.x - nep.x) * (triton.vy - nep.vy) - (triton.y - nep.y) * (triton.vx - nep.vx);
  const cross2 = (h.byId.get("moon")!.x - h.byId.get("earth")!.x) * (h.byId.get("moon")!.vy - h.byId.get("earth")!.vy) - (h.byId.get("moon")!.y - h.byId.get("earth")!.y) * (h.byId.get("moon")!.vx - h.byId.get("earth")!.vx);
  assert.ok(cross < 0 && cross2 > 0, "Triton retrograde, Moon prograde");
});

test("system stays intact for 120 s (planets, moons, dwarfs)", () => {
  const e = new Engine(); e.clear();
  const h = spawnRealSolarSystem(e, { belts: false, ids: REAL_SYSTEM_IDS.filter((i) => i !== "halley") });
  advance(e, 120);
  for (const [id, b] of h.byId) assert.ok(e.bodies.includes(b), `${id} survived`);
  const sun = h.byId.get("sun")!;
  for (const id of PLANET_IDS) { const el = orbitElements(h.byId.get(id)!, sun); assert.ok(el.bound && el.e < 0.3, `${id} e=${el.e}`); }
});

test("single spawn brings its ancestors; Oumuamua is unbound; SL9 makes fragments", () => {
  const e = new Engine(); e.clear(); const live = new Map();
  spawnCatalog(e, "europa", live);
  assert.ok(live.has("sun") && live.has("jupiter") && live.has("europa"));
  spawnCatalog(e, "oumuamua", live);
  assert.ok(sunEnergy(live.get("oumuamua"), live.get("sun")) > 0);
  spawnCatalog(e, "sl9", live);
  assert.ok(live.has("sl9-A") && live.has("sl9-E"));
  const before = e.bodies.length; advance(e, 30);
  assert.ok(e.bodies.length < before, "fragments hit Jupiter or each other");
});

function play(id: string, plan: (e: Engine, rt: any, t: number) => void, T: number, tweak?: (rt: any) => void) {
  const m = MISSIONS.find((x) => x.id === id)!; const e = new Engine(); const rt = m.setup(e); tweak?.(rt); let t = 0;
  while (t < T && rt.status === "running") { plan(e, rt, t); for (let i = 0; i < 4; i++) e.advance(1 / 200); m.step(rt, e, 1 / 50); t += 1 / 50; }
  return rt;
}

test("mission: Moon orbit is winnable, doing nothing is not", () => {
  assert.equal(play("solar:moon-orbit", () => {}, 20).status, "running");
  let done = false;
  const rt = play("solar:moon-orbit", (e, r, t) => { if (!done && t >= 1) { done = true; const earth = r.handle.byId.get("earth"); const a = 0.5; const off = 14;
    relativeLaunch(e, r, "probe", earth.x + Math.cos(a) * off, earth.y + Math.sin(a) * off, -Math.sin(a) * circularSpeed(earth.mass, off, 0.01), Math.cos(a) * circularSpeed(earth.mass, off, 0.01)); } }, 30);
  assert.equal(rt.status, "won");
});

test("mission: Jupiter slingshot has a reference solution", () => {
  let done = false;
  const rt = play("solar:jupiter-slingshot", (e, r, t) => { if (!done && t >= 12) { done = true; const earth = r.handle.byId.get("earth"); const a = Math.atan2(earth.y, earth.x);
    const c = Math.cos(1.25), s = Math.sin(1.25), tx = -Math.sin(a), ty = Math.cos(a);
    relativeLaunch(e, r, "probe", earth.x + Math.cos(a) * 35, earth.y + Math.sin(a) * 35, (tx * c - ty * s) * 44, (tx * s + ty * c) * 44); } }, 100);
  assert.equal(rt.status, "won");
});

test("mission: Capture a comet has a reference solution and rejects bound launches", () => {
  let done = false;
  const rt = play("solar:capture-comet", (e, r) => { if (!done) { done = true; const jup = r.handle.byId.get("jupiter");
    const R = 1700, ph = 5.6, x = Math.cos(ph) * R, y = Math.sin(ph) * R, v = Math.sqrt(2 * 3.168e6 / R) * 1.08, ang = Math.atan2(jup.y - y, jup.x - x) + 0.15 * 0.15;
    relativeLaunch(e, r, "comet", x, y, Math.cos(ang) * v, Math.sin(ang) * v); } }, 90);
  assert.equal(rt.status, "won");
  let d2 = false;
  const bad = play("solar:capture-comet", (e, r) => { if (!d2) { d2 = true; relativeLaunch(e, r, "comet", 900, 0, 0, 80); } }, 30);
  assert.equal(bad.status, "running"); assert.match(bad.message, /does not count/);
});

test("mission: stable-60 fails if untouched, passes if the rogue is flung away", () => {
  assert.equal(play("solar:stable-60", () => {}, 70).status, "lost");
  const rt = play("solar:stable-60", (e, r, t) => { if (t < 0.02 && r.intruder) { r.intruder.vx = -80; r.intruder.vy = 40; } }, 70);
  assert.equal(rt.status, "won");
  assert.ok(INTRUDER_STABLE.mass > BODY_BY_ID.get("saturn")!.mass);
});

test("mission: habitable-safe fails if untouched, passes if the giant is flung away", () => {
  const bad = play("solar:habitable-safe", () => {}, 50);
  assert.notEqual(bad.status, "won");
  const ok = play("solar:habitable-safe", (e, r, t) => { if (t > 0.5 && t < 0.52 && r.intruder) { r.intruder.vx = 150; r.intruder.vy = 0; } }, 50);
  assert.equal(ok.status, "won");
  assert.ok(INTRUDER_HZ.mass > 100);
});

test("throw reference frame: inside Earth's sphere of influence it is Earth, far away it is the Sun", () => {
  const e = new Engine(); e.clear(); const h = spawnRealSolarSystem(e, { belts: false, ids: ["sun", "earth"] });
  const earth = h.byId.get("earth")!;
  assert.equal(dominantBody(e.bodies, earth.x + 20, earth.y), earth);
  assert.equal(dominantBody(e.bodies, earth.x + 120, earth.y), h.byId.get("sun"));
});
