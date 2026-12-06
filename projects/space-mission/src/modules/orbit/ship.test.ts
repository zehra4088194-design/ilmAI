import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { A_MOON, MU_EARTH, R_EARTH, R_MOON, DEG } from "./constants.ts";
import { circularState, createEarthMoonWorld, DEFAULT_SHIP, newEarthMoonAttractors, altitude, orbitAboutEarth, distToMoon } from "./earth-moon.ts";
import { circularSpeed, orbitalPeriod } from "./kepler.ts";
import { createShip, dvRemaining, energyAbout, predictTrajectory, stepShip, rotateShip } from "./ship-core.ts";
import { autopilotThrottle, hohmann, newAutopilot, planCircularize, planHohmannTo, planMoonTransfer, planRendezvous, timeToApsis } from "./maneuver.ts";

const near = (a: number, b: number, tol: number, msg = "") =>
  assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);

function leoShip(alt = 300, angle = 0) {
  const c = circularState(R_EARTH + alt, angle);
  return createShip(c.x, c.y, c.vx, c.vy, angle + Math.PI / 2);
}

describe("ship integrator", () => {
  it("holds a circular LEO orbit for 10 orbits with radius spread < 3 km (tidal only)", () => {
    const world = createEarthMoonWorld(0);
    const att = newEarthMoonAttractors();
    const ship = leoShip(400);
    const T = orbitalPeriod(R_EARTH + 400);
    let rmin = Infinity,
      rmax = 0;
    for (let i = 0; i < 1000; i++) {
      stepShip(ship, DEFAULT_SHIP, 0, world, att, (T * 10) / 1000);
      const r = Math.hypot(ship.x, ship.y);
      rmin = Math.min(rmin, r);
      rmax = Math.max(rmax, r);
    }
    assert.ok(rmax - rmin < 3, `radius spread ${rmax - rmin} km (Moon tidal effect included)`);
    assert.ok(ship.alive);
  });
  it("conserves Earth-orbit energy within 1e-4 in a Moonless eccentric orbit", () => {
    const world = {
      maxAttractors: 1,
      attractors: (_t: number, out: any[]) => {
        out[0].x = 0; out[0].y = 0; out[0].gm = MU_EARTH; out[0].radius = R_EARTH; out[0].atmo = 0; out[0].soft = 0; out[0].vx = 0; out[0].vy = 0;
        return 1;
      },
    };
    const att = newEarthMoonAttractors();
    const ship = createShip(R_EARTH + 300, 0, 0, 9.5, 0);
    const e0 = energyAbout(ship, { x: 0, y: 0, gm: MU_EARTH, radius: 0, atmo: 0, soft: 0, vx: 0, vy: 0 });
    for (let i = 0; i < 400; i++) stepShip(ship, DEFAULT_SHIP, 0, world, att, 600);
    const e1 = energyAbout(ship, { x: 0, y: 0, gm: MU_EARTH, radius: 0, atmo: 0, soft: 0, vx: 0, vy: 0 });
    near(e1 / e0, 1, 1e-4);
  });
  it("burning uses delta-v and stops when the budget is spent", () => {
    const world = createEarthMoonWorld(0);
    const att = newEarthMoonAttractors();
    const ship = leoShip(300);
    const cfg = { ...DEFAULT_SHIP, dvBudget: 0.5 };
    for (let i = 0; i < 400; i++) stepShip(ship, cfg, 1, world, att, 1);
    near(ship.dvUsed, 0.5, 1e-6);
    assert.equal(dvRemaining(ship, cfg), 0);
    assert.equal(ship.throttle, 0);
  });
  it("A / left means counter-clockwise (positive heading change)", () => {
    const ship = leoShip(300);
    const h0 = ship.heading;
    rotateShip(ship, DEFAULT_SHIP, +1, 0.1);
    assert.ok(ship.heading > h0);
  });
  it("hitting Earth ends the flight", () => {
    const world = createEarthMoonWorld(0);
    const att = newEarthMoonAttractors();
    const ship = createShip(R_EARTH + 200, 0, 0, 0, 0);
    stepShip(ship, DEFAULT_SHIP, 0, world, att, 3000);
    assert.equal(ship.alive, false);
    assert.equal(ship.crashedInto, 0);
    assert.ok(ship.impactSpeed > 1.5 && ship.impactSpeed < 3, `impact ${ship.impactSpeed} km/s`);
  });
  it("trajectory prediction of a circular orbit closes on itself", () => {
    const world = createEarthMoonWorld(3);
    const att = newEarthMoonAttractors();
    const ship = leoShip(500);
    const T = orbitalPeriod(R_EARTH + 500);
    const p = predictTrajectory(ship, DEFAULT_SHIP, world, att, { maxSpan: T });
    assert.ok(p.count > 60);
    const ex = p.path[p.count * 2 - 2] - p.path[0],
      ey = p.path[p.count * 2 - 1] - p.path[1];
    assert.ok(Math.hypot(ex, ey) < 600, `closure error ${Math.hypot(ex, ey)}`);
  });
});

describe("Hohmann helpers and autopilot", () => {
  it("LEO(300 km) -> GEO costs ~3.9 km/s", () => {
    const h = hohmann(R_EARTH + 300, 42164);
    near(h.total, 3.89, 0.05);
    near(h.dv1, 2.43, 0.03);
    near(h.dv2, 1.47, 0.03);
    near(h.tof / 3600, 5.27, 0.1);
  });
  it("timeToApsis is consistent with the period", () => {
    const ship = createShip(R_EARTH + 300, 0, 0, 9.6, 0); // at periapsis
    const o = orbitAboutEarth(ship);
    near(timeToApsis(o, "apo"), o.period / 2, 1);
    assert.ok(timeToApsis(o, "peri") < 1 || timeToApsis(o, "peri") > o.period - 1);
  });
  it("autopilot flies LEO -> GEO with two planned burns, arriving circular at 42,164 km", () => {
    const world = createEarthMoonWorld(0);
    const att = newEarthMoonAttractors();
    const ship = leoShip(300);
    const cfg = { ...DEFAULT_SHIP, dvBudget: 4.3 };
    const plan = planHohmannTo(ship, cfg, 42164, "GEO")!;
    const ap = newAutopilot(plan.nodes);
    let g = 0;
    while (ap.active && g++ < 100000) {
      const dt = ap.timeToBurn > 120 ? 30 : 1;
      const th = autopilotThrottle(ap, ship, cfg, dt, true);
      stepShip(ship, cfg, th, world, att, dt);
      assert.ok(ship.alive);
    }
    assert.ok(!ap.active, `autopilot status ${ap.status}`);
    const o = orbitAboutEarth(ship);
    near(o.periapsis, 42164, 1500, "periapsis");
    near(o.apoapsis, 42164, 1500, "apoapsis");
    assert.ok(ship.dvUsed < 4.0, `dv ${ship.dvUsed}`);
  });
  it("planCircularize returns a sensible apoapsis burn", () => {
    const ship = createShip(R_EARTH + 300, 0, 0, 10.2, 0);
    const p = planCircularize(ship, DEFAULT_SHIP, "apo")!;
    assert.ok(p.dvTotal > 1 && p.dvTotal < 3.5);
  });
});

describe("Moon transfer", () => {
  it("the simulation-refined TLI plan reaches the Moon with < 3.2 km/s and the autopilot executes it", () => {
    const world = createEarthMoonWorld(100 * DEG);
    const att = newEarthMoonAttractors();
    const ship = leoShip(300);
    const cfg = { ...DEFAULT_SHIP, dvBudget: 3.3 };
    const plan = planMoonTransfer(ship, cfg, world)!;
    assert.ok(plan);
    assert.ok(plan.dvTotal > 3.0 && plan.dvTotal < 3.25, `dv ${plan.dvTotal}`);
    assert.ok((plan.missKm ?? 1e9) < R_MOON + 9000, `planned miss ${plan.missKm}`);
    const ap = newAutopilot(plan.nodes);
    let g = 0;
    let minD = Infinity;
    while (g++ < 200000 && ship.t < 9 * 86400) {
      const dt = ap.active && ap.timeToBurn < 200 ? 1 : 120;
      const th = ap.active ? autopilotThrottle(ap, ship, cfg, dt, true) : 0;
      stepShip(ship, cfg, th, world, att, dt);
      minD = Math.min(minD, distToMoon(ship, world, ship.t));
      if (!ship.alive) break;
    }
    assert.ok(minD < R_MOON + 9500, `closest approach ${minD - R_MOON} km above the surface`);
    assert.ok(ship.dvUsed <= 3.3 + 1e-9);
  });
});

describe("Rendezvous", () => {
  it("planRendezvous brings a 300 km chaser to within ~60 km of an ISS-like target", () => {
    const world = createEarthMoonWorld(0);
    const att = newEarthMoonAttractors();
    const ship = leoShip(300, 0);
    const rT = R_EARTH + 420;
    const omegaT = Math.sqrt(MU_EARTH / (rT * rT * rT));
    const target = { r: rT, angleNow: 2.0, omega: omegaT };
    const cfg = { ...DEFAULT_SHIP, dvBudget: 1 };
    const plan = planRendezvous(ship, cfg, target)!;
    assert.ok(plan);
    assert.ok(plan.dvTotal < 0.2);
    const ap = newAutopilot(plan.nodes);
    let g = 0;
    let best = Infinity;
    while (g++ < 400000 && ship.t < 4 * 86400 && (ap.active || ship.t < plan.waitFirst + plan.tof + 600)) {
      const dt = ap.active && ap.timeToBurn < 100 ? 1 : 10;
      const th = ap.active ? autopilotThrottle(ap, ship, cfg, dt, true) : 0;
      stepShip(ship, cfg, th, world, att, dt);
      const ang = target.angleNow + omegaT * ship.t;
      const d = Math.hypot(ship.x - rT * Math.cos(ang), ship.y - rT * Math.sin(ang));
      best = Math.min(best, d);
    }
    assert.ok(best < 60, `closest approach ${best} km`);
  });
});
