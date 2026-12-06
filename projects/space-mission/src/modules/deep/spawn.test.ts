import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../../lib/sim/engine.ts";
import { STEP } from "../../lib/sim/constants.ts";
import { SYSTEMS } from "./data/systems.ts";
import { spawnExoSystem, planetOrbitPx, sandboxPlanetMass, stabiliseMasses, spawnEvolvedStar } from "./spawn.ts";
import { DEEP_LEVELS } from "./levels.ts";
import { DEEP_PRESETS } from "./presets.ts";

function run(engine: Engine, seconds: number) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) engine.advance(STEP);
}

test("orbit mapping is monotone and bounded", () => {
  let last = 0;
  for (const a of [0.005, 0.01, 0.02, 0.05, 0.1, 0.5, 1, 5]) {
    const r = planetOrbitPx(a);
    assert.ok(r >= last && r >= 55 && r <= 381, `${a} -> ${r}`);
    last = r;
  }
  assert.ok(sandboxPlanetMass(317, 18000) <= 2160);
  assert.ok(sandboxPlanetMass(1, 1616) <= 194);
  assert.ok(sandboxPlanetMass(0.02, 18000) >= 24);
});

for (const sys of SYSTEMS) {
  test(`spawn ${sys.id}: spawns every body, stays finite for 20 s, planets stay bound`, () => {
    const engine = new Engine();
    const res = spawnExoSystem(engine, sys.id, 0, 0);
    assert.ok(res.ok, res.message);
    const expected = (sys.host ? (sys.companion ? 2 : 1) : 0) + sys.planets.length;
    assert.equal(engine.bodies.length, expected);
    run(engine, 20);
    for (const b of engine.bodies) assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), `${sys.id} body NaN`);
    if (sys.hostKind !== "none") {
      const stars = engine.bodies.filter((b) => b.kind === "star");
      assert.ok(stars.length >= 1);
      const cx = stars.reduce((s, b) => s + b.x * b.mass, 0) / stars.reduce((s, b) => s + b.mass, 0);
      const cy = stars.reduce((s, b) => s + b.y * b.mass, 0) / stars.reduce((s, b) => s + b.mass, 0);
      const rocks = engine.bodies.filter((b) => b.kind === "rock");
      // Allow collisions/merges between crowded planets, but nothing should be flung away.
      assert.ok(rocks.length >= 1, `${sys.id} lost all planets`);
      for (const r of rocks) assert.ok(Math.hypot(r.x - cx, r.y - cy) < 700, `${sys.id} planet escaped`);
    }
  });
}

test("spawn respects maxPlanets and reports lack of room", () => {
  const engine = new Engine();
  const r1 = spawnExoSystem(engine, "trappist1", 0, 0, 1);
  assert.ok(r1.ok);
  assert.equal(engine.bodies.length, 2);
  const full = new Engine();
  for (let i = 0; i < 55; i++) full.spawn({ x: i * 30, y: 900, vx: 0, vy: 0, mass: 22, color: "#fff", kind: "rock" });
  const r2 = spawnExoSystem(full, "trappist1", 0, 0);
  assert.ok(!r2.ok);
  assert.ok(!spawnExoSystem(new Engine(), "nope", 0, 0).ok);
});

test("levels and presets are well-formed and prefixed", () => {
  for (const l of DEEP_LEVELS) {
    assert.ok(l.id.startsWith("deep:"));
    const e = new Engine();
    l.setup(e);
    assert.ok(e.bodies.length >= 2, l.id);
  }
  const ids = new Set<string>();
  for (const p of DEEP_PRESETS) {
    assert.ok(String(p.id).startsWith("deep:"));
    assert.ok(!ids.has(String(p.id)));
    ids.add(String(p.id));
    assert.ok(p.mass > 0 && p.label && p.hint);
  }
  assert.ok(DEEP_PRESETS.length >= 8);
});

test("TRAPPIST-1 sandbox level: star + planet b in place; a stable orbit for 15 s", () => {
  const engine = new Engine();
  DEEP_LEVELS[0]!.setup(engine);
  run(engine, 15);
  const rock = engine.bodies.find((b) => b.kind === "rock")!;
  const star = engine.bodies.find((b) => b.kind === "star")!;
  assert.ok(rock && star);
  const d = Math.hypot(rock.x - star.x, rock.y - star.y);
  assert.ok(d > 45 && d < 120, `planet b at ${d}`);
});

test("stabiliseMasses keeps adjacent pairs >= 4 mutual Hill radii and never increases mass", () => {
  const rs = [300, 315, 400];
  const raw = [1150, 1080, 500];
  const out = stabiliseMasses(rs, raw, 42000);
  out.forEach((m, i) => assert.ok(m <= raw[i]!));
  const hill = (i: number) => ((rs[i]! + rs[i + 1]!) / 2) * Math.cbrt((out[i]! + out[i + 1]!) / (3 * 42000));
  assert.ok(rs[1]! - rs[0]! >= 3.9 * hill(0) || out.every((m) => m === 8));
  // already-spaced planets are untouched
  assert.deepEqual(stabiliseMasses([100, 300], [100, 100], 18000), [100, 100]);
});

test("evolved stars spawn swollen, with the right form, and stay that way", () => {
  const e = new Engine();
  const ms = e.spawn({ x: 400, y: 0, vx: 0, vy: 0, mass: 18000, color: "#e3a445", kind: "star" })!;
  const giant = spawnEvolvedStar(e, "giant", 0, 0);
  assert.ok(giant.ok);
  const g = e.bodies[e.bodies.length - 1]!;
  assert.equal(g.form, "giant");
  assert.ok(g.radius > ms.radius * 2, `giant ${g.radius} vs ms ${ms.radius}`);
  const sg = spawnEvolvedStar(e, "supergiant", -400, 0);
  assert.ok(sg.ok);
  const s = e.bodies[e.bodies.length - 1]!;
  assert.equal(s.form, "supergiant");
  assert.ok(s.mass < 150000 && s.radius > ms.radius * 2);
  for (let i = 0; i < 2000; i++) e.advance(STEP);
  assert.equal(g.form, "giant");
  assert.ok(Number.isFinite(g.x) && Number.isFinite(s.x));
});
