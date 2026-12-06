import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STEP, circularSpeed, radiusForMass } from "./constants.ts";
import { Engine } from "./engine.ts";

describe("radiusForMass", () => {
  it("keeps presets visually distinct and moons outside their parent", () => {
    const mote = radiusForMass(22);
    const moon = radiusForMass(36);
    const world = radiusForMass(360);
    const giant = radiusForMass(2600);
    const star = radiusForMass(18000);
    assert.ok(mote < moon && moon < world && world < giant && giant < star);
    assert.ok(giant + moon < 42, `giant ${giant} + moon ${moon} should clear a 42px orbit`);
    assert.ok(star < 56);
  });
});

describe("two-body orbit", () => {
  it("holds a circular orbit for 20s", () => {
    const engine = new Engine();
    const star = engine.spawn({
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      mass: 18000,
      color: "#e3a445",
      kind: "star",
    })!;
    const radius = 200;
    const planetMass = 400;
    const planet = engine.spawn({
      x: radius,
      y: 0,
      vx: 0,
      vy: 0,
      mass: planetMass,
      color: "#d08a4c",
      kind: "rock",
    })!;
    const speed = circularSpeed(star.mass, radius, planet.mass);
    const total = star.mass + planetMass;
    planet.vy = (speed * star.mass) / total;
    star.vy = (-speed * planetMass) / total;
    const steps = Math.round(20 / STEP);
    for (let i = 0; i < steps; i++) engine.advance(STEP);
    assert.equal(engine.bodies.length, 2);
    for (const body of engine.bodies) {
      assert.ok(Number.isFinite(body.x) && Number.isFinite(body.vx));
    }
    const span = Math.hypot(planet.x - star.x, planet.y - star.y);
    assert.ok(Math.abs(span - radius) / radius < 0.04, `radius drifted to ${span}`);
  });
});

describe("merges", () => {
  it("conserves momentum when two rocks overlap", () => {
    const engine = new Engine();
    engine.spawn({ x: 0, y: 0, vx: 40, vy: 0, mass: 100, color: "#fff", kind: "rock" });
    engine.spawn({ x: 4, y: 0, vx: -10, vy: 5, mass: 60, color: "#fff", kind: "rock" });
    engine.advance(STEP);
    assert.equal(engine.bodies.length, 1);
    const body = engine.bodies[0]!;
    assert.equal(body.mass, 160);
    const px = 100 * 40 + 60 * -10;
    const py = 60 * 5;
    assert.ok(Math.abs(body.mass * body.vx - px) < 1e-3);
    assert.ok(Math.abs(body.mass * body.vy - py) < 1e-3);
  });
});

describe("seed system", () => {
  it("stays choreographed for 30s without collapsing", () => {
    const engine = new Engine();
    engine.seed();
    const count = engine.bodies.length;
    assert.ok(count >= 4, `expected a full system, got ${count}`);
    const star = engine.bodies.find((body) => body.kind === "star")!;
    const moon = engine.bodies.find((body) => body.mass === 30)!;
    const giant = engine.bodies.find((body) => body.mass === 2400)!;
    let minMoon = Infinity;
    let maxMoon = 0;
    let merged = false;
    const steps = Math.round(30 / STEP);
    for (let i = 0; i < steps; i++) {
      engine.advance(STEP);
      if (engine.bodies.length !== count) merged = true;
      const liveMoon = engine.bodies.find((body) => body.id === moon.id);
      const liveGiant = engine.bodies.find((body) => body.id === giant.id);
      if (liveMoon && liveGiant) {
        const d = Math.hypot(liveMoon.x - liveGiant.x, liveMoon.y - liveGiant.y);
        if (d < minMoon) minMoon = d;
        if (d > maxMoon) maxMoon = d;
      }
      for (const body of engine.bodies) {
        assert.ok(Number.isFinite(body.x) && Number.isFinite(body.vx));
        assert.ok(Math.hypot(body.vx, body.vy) < 4000);
      }
    }
    assert.equal(merged, false, "seed bodies collided");
    assert.ok(minMoon > 30 && maxMoon < 56, `moon separation ${minMoon.toFixed(1)}–${maxMoon.toFixed(1)}`);
    const inner = engine.bodies.find((body) => body.mass === 320)!;
    const span = Math.hypot(inner.x - star.x, inner.y - star.y);
    assert.ok(span > 90 && span < 190, `inner world wandered to ${span}`);
  });
});

import { MAX_BODIES, SOLAR as SOLAR_C, PRESETS } from "./constants.ts";
import { LEVELS, evaluate, freshMission } from "./levels.ts";
import { SPECTRAL, classForSolar, lifetimeMyr, fateFor } from "./stars.ts";

const mk = (engine: Engine, cls: keyof typeof SPECTRAL, age?: number) =>
  engine.spawn({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    mass: Math.round(SPECTRAL[cls].solar * SOLAR_C),
    color: SPECTRAL[cls].color,
    kind: "star",
    form: "ms",
    cls,
    age,
  })!;

describe("spectral classes", () => {
  it("orders mass, radius and lifetime sensibly and round-trips class", () => {
    const order = ["O", "B", "A", "F", "G", "K", "M"] as const;
    for (let i = 1; i < order.length; i++) {
      const a = SPECTRAL[order[i - 1]!];
      const b = SPECTRAL[order[i]!];
      assert.ok(a.solar > b.solar && a.radius > b.radius);
      assert.ok(lifetimeMyr(a.solar) < lifetimeMyr(b.solar));
    }
    for (const c of order) assert.equal(classForSolar(SPECTRAL[c].solar), c);
    assert.equal(PRESETS.slice(0, 5).map((p) => p.id).join(), "comet,mote,moon,world,giant");
  });
  it("sets fate by mass", () => {
    assert.equal(fateFor(1), "wd");
    assert.equal(fateFor(9), "neutron");
    assert.equal(fateFor(25), "hole");
  });
});

describe("life cycle", () => {
  it("walks protostar -> ms -> giant -> planetary nebula + white dwarf", () => {
    const engine = new Engine();
    const star = engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass: SOLAR_C, color: "#f60", kind: "star", form: "protostar", cls: "G", age: 0 })!;
    assert.equal(star.form, "protostar");
    const life = lifetimeMyr(1);
    engine.evolve(life * 0.3);
    assert.equal(star.form, "ms");
    engine.evolve(life * 0.8);
    assert.equal(star.form, "giant");
    assert.ok(star.radius > SPECTRAL.G.radius * 3, `giant radius ${star.radius}`);
    engine.evolve(life * 0.2);
    assert.equal(star.form, "wd");
    assert.ok(star.mass < SOLAR_C && star.radius < 8);
    assert.equal(engine.stats.nova, 1);
    assert.ok(engine.events.some((e) => e.type === "nova"));
  });
  it("big stars go supernova to a neutron star or black hole", () => {
    const engine = new Engine();
    const b = mk(engine, "B");
    const o = mk(engine, "O");
    o.x = 5000;
    engine.evolve(1e6);
    assert.equal(b.form, "neutron");
    assert.equal(o.form, "hole");
    assert.equal(engine.stats.supernova, 2);
    assert.equal(engine.stats.hole, 1);
    assert.ok(engine.trauma >= 1);
  });
  it("a swollen star swallows an inner planet", () => {
    const engine = new Engine();
    const star = mk(engine, "G", 0.9 * lifetimeMyr(1));
    engine.spawn({ x: 120, y: 0, vx: 0, vy: 0, mass: 480, color: "#fff", kind: "rock" });
    engine.evolve(lifetimeMyr(1) * 0.2);
    for (let i = 0; i < 5; i++) engine.advance(STEP);
    assert.equal(engine.bodies.filter((b) => b.kind === "rock").length, 0);
    assert.ok(star.mass > SOLAR_C * 0.5);
  });
  it("does not age when epoch is 0 and does when set", () => {
    const engine = new Engine();
    const s = mk(engine, "G");
    const a0 = s.age;
    engine.frame(0.016, 1, 0);
    assert.equal(s.age, a0);
    engine.frame(0.016, 1, 1000);
    assert.ok(s.age > a0);
  });
});

describe("systems and belts", () => {
  it("binary stays bound for 20s", () => {
    const engine = new Engine();
    const stars = engine.spawnSystem("binary", 0, 0, 0, 0)!;
    assert.equal(stars.length, 2);
    for (let i = 0; i < 20 / STEP; i++) engine.advance(STEP);
    assert.equal(engine.bodies.length, 2);
    const d = Math.hypot(stars[0]!.x - stars[1]!.x, stars[0]!.y - stars[1]!.y);
    assert.ok(d > 70 && d < 180, `separation ${d}`);
  });
  it("triple stays hierarchical for 20s", () => {
    const engine = new Engine();
    engine.spawnSystem("triple", 0, 0, 0, 0);
    for (let i = 0; i < 20 / STEP; i++) engine.advance(STEP);
    assert.equal(engine.bodies.length, 3);
    for (const b of engine.bodies) assert.ok(Math.hypot(b.x, b.y) < 900);
  });
  it("cluster spawns 9 finite stars, refuses when full", () => {
    const engine = new Engine();
    const c = engine.spawnSystem("cluster", 0, 0, 0, 0)!;
    assert.equal(c.length, 9);
    for (let i = 0; i < 10 / STEP; i++) engine.advance(STEP);
    assert.ok(engine.bodies.length >= 3);
    for (const b of engine.bodies) assert.ok(Number.isFinite(b.x) && Number.isFinite(b.vx));
    const full = new Engine();
    for (let i = 0; i < MAX_BODIES - 1; i++) full.spawn({ x: i * 90, y: 0, vx: 0, vy: 0, mass: 22, color: "#fff", kind: "rock" });
    assert.equal(full.spawnSystem("binary", 0, 500, 0, 0), null);
    assert.equal(full.bodies.length, MAX_BODIES - 1);
  });
  it("belts need a star, orbit it, cap at 3, and are not bodies", () => {
    const engine = new Engine();
    assert.equal(engine.spawnBelt("asteroid", 200, 0), "no-star");
    const star = mk(engine, "G");
    assert.equal(engine.spawnBelt("asteroid", 200, 0), "ok");
    assert.equal(engine.spawnBelt("kuiper", 400, 0), "ok");
    assert.equal(engine.bodies.length, 1);
    const belt = engine.belts[0]!;
    const a0 = belt.ang[0]!;
    for (let i = 0; i < 50; i++) engine.advance(STEP);
    assert.notEqual(belt.ang[0], a0);
    engine.spawnBelt("asteroid", 250, 0);
    assert.equal(engine.spawnBelt("asteroid", 300, 0), "full");
    engine.remove(star.id);
    assert.equal(engine.belts.length, 0);
  });
  it("brown dwarf is a rock-kind body that ignites past the limit", () => {
    const engine = new Engine();
    const a = engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass: 3800, color: "#8a4a52", kind: "rock", form: "brown" })!;
    engine.spawn({ x: 3, y: 0, vx: 0, vy: 0, mass: 3800, color: "#8a4a52", kind: "rock", form: "brown" });
    engine.advance(STEP);
    assert.equal(engine.bodies.length, 1);
    assert.equal(a.kind === "star" || engine.bodies[0]!.kind === "star", true);
    assert.equal(engine.bodies[0]!.form, "ms");
  });
});

describe("missions", () => {
  const run = (index: number, fn: (e: Engine) => void, secs = 0) => {
    const engine = new Engine();
    const level = LEVELS[index]!;
    level.setup(engine);
    const state = freshMission();
    fn(engine);
    evaluate(engine, level, state, secs);
    return { engine, state };
  };
  it("has the 4 new missions after the 8 originals", () => {
    assert.equal(LEVELS.length, 12);
    assert.deepEqual(LEVELS.slice(8).map((l) => l.id), ["make-a-supernova", "build-a-binary", "fade-like-the-sun", "belt-builder"]);
  });
  it("supernova mission completes after aging", () => {
    const { state } = run(8, (e) => e.evolve(1000));
    assert.equal(state.done, true);
  });
  it("supernova mission is not done at the start", () => {
    assert.equal(run(8, () => {}).state.done, false);
  });
  it("white dwarf mission completes", () => {
    const { state } = run(10, (e) => e.evolve(1e5));
    assert.equal(state.done, true);
  });
  it("belt mission needs both belts", () => {
    const one = run(11, (e) => e.spawnBelt("asteroid", 220, 0));
    assert.ok(one.state.progress > 0.4 && !one.state.done);
    const both = run(11, (e) => {
      e.spawnBelt("asteroid", 220, 0);
      e.spawnBelt("kuiper", 420, 0);
    });
    assert.equal(both.state.done, true);
  });
  it("binary mission completes when a bound second star circles the first", () => {
    const engine = new Engine();
    const level = LEVELS[9]!;
    level.setup(engine);
    const first = engine.bodies[0]!;
    const state = freshMission();
    const v = circularSpeed(first.mass, 160, 12600);
    engine.spawn({ x: 160, y: 0, vx: 0, vy: v, mass: 12600, color: "#f08a4b", kind: "star", form: "ms", cls: "K" });
    for (let i = 0; i < 12 / STEP; i++) {
      engine.advance(STEP);
      if (i % 20 === 0) evaluate(engine, level, state, 20 * STEP);
    }
    assert.equal(state.done, true);
  });
});
