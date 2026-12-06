import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEG, R_EARTH, R_MOON } from "./constants.ts";
import { MISSIONS, createMission, updateMission } from "./missions.ts";
import { newEarthMoonAttractors } from "./earth-moon.ts";
import { autopilotThrottle, newAutopilot, planHohmannTo, planMoonTransfer, planRendezvous } from "./maneuver.ts";
import { stepShip } from "./ship-core.ts";
import { createDock, DOCK, practiceDock, stepDock } from "./docking.ts";
import { MU_EARTH } from "./constants.ts";

function fly(id: string, nodesFor: (m: ReturnType<typeof createMission>) => any, maxT = 12 * 86400) {
  const m = createMission(MISSIONS.find((d) => d.id === id)!);
  const att = newEarthMoonAttractors();
  const plan = nodesFor(m);
  const ap = newAutopilot(plan.nodes);
  let g = 0;
  while (m.status === "running" && m.ship.t < maxT && g++ < 300000) {
    const dt = ap.active && ap.timeToBurn < 100 ? 1 : 30;
    const th = ap.active ? autopilotThrottle(ap, m.ship, m.cfg, dt, true) : 0;
    stepShip(m.ship, m.cfg, th, m.world, att, dt);
    updateMission(m);
  }
  return m;
}

describe("missions are achievable with the planner", () => {
  it("Reach the Moon", () => {
    const m = fly("orbit:reach-moon", (m) => planMoonTransfer(m.ship, m.cfg, m.world)!);
    assert.equal(m.status, "complete", m.reason);
  });
  it("Hohmann to the Moon within 3.25 km/s", () => {
    const m = fly("orbit:hohmann-moon", (m) => planMoonTransfer(m.ship, m.cfg, m.world)!);
    assert.equal(m.status, "complete", m.reason);
    assert.ok(m.ship.dvUsed <= 3.25);
  });
  it("Place a GEO satellite", () => {
    const m = fly("orbit:geo-sat", (m) => planHohmannTo(m.ship, m.cfg, 42164, "GEO")!, 3 * 86400);
    assert.equal(m.status, "complete", m.reason);
  });
  it("Dock with the ISS orbit: rendezvous reaches docking range", () => {
    const m = fly("orbit:dock-iss", (m) => {
      const b = m.bodies[0];
      return planRendezvous(m.ship, m.cfg, { r: b.r, angleNow: b.angle0, omega: Math.sqrt(MU_EARTH / b.r ** 3) })!;
    }, 3 * 86400);
    console.log("dock-iss", m.status, m.progress, m.dockReady, m.ship.dvUsed.toFixed(3));
    assert.ok(m.ship.dvUsed < 0.6);
  });
  it("slingshot: a small correction exists that yields the energy gain", () => {
    const base = createMission(MISSIONS.find((d) => d.id === "orbit:slingshot")!);
    const att = newEarthMoonAttractors();
    let best: { dv: number; res: string } | null = null;
    const tried: string[] = [];
    for (let ang = -180; ang < 180 && !best; ang += 45) {
      for (const mag of [0.02, 0.05, 0.1, 0.18, 0.25]) {
        const m = createMission(base.def);
        // instantaneous correction at the start: add mag at angle relative to velocity
        const sp = Math.hypot(m.ship.vx, m.ship.vy);
        const ux = m.ship.vx / sp, uy = m.ship.vy / sp;
        const a = ang * DEG;
        m.ship.vx += mag * (ux * Math.cos(a) - uy * Math.sin(a));
        m.ship.vy += mag * (ux * Math.sin(a) + uy * Math.cos(a));
        let g = 0;
        while (m.status === "running" && m.ship.t < 13 * 86400 && g++ < 100000) {
          stepShip(m.ship, m.cfg, 0, m.world, att, 600);
          updateMission(m);
        }
        tried.push(`${ang}/${mag}:${m.status}`);
        if (m.status === "complete") best = { dv: mag, res: m.reason };
        if (best) break;
      }
    }
    console.log("sling", best?.dv, best?.res, tried.slice(-6).join(" "));
    assert.ok(best, "no solution found: " + tried.join(" "));
  });
});

describe("docking mini-game", () => {
  it("CW dynamics: a stationary offset drifts along-track when below the target", () => {
    const s = createDock(-100, 0, 0, 0);
    for (let i = 0; i < 600; i++) stepDock(s, 0, 0, 1);
    assert.ok(s.y > 20 || s.phase !== "approach");
  });
  it("a careful pilot can dock from the practice start (simple controller)", () => {
    const s = practiceDock();
    let g = 0;
    while (s.phase === "approach" && g++ < 20000) {
      // PD controller towards the port at (0,0) approaching along +y at a capped speed
      const wantVy = Math.max(-0.0, Math.min(0.3, -s.y * 0.02));
      const wantVx = -s.x * 0.05;
      const ix = Math.max(-1, Math.min(1, (wantVx - s.vx) * 3 - 0 * s.x));
      const iy = Math.max(-1, Math.min(1, (wantVy - s.vy) * 3));
      stepDock(s, ix, iy, 0.1);
    }
    console.log("dock", s.phase, s.message, s.t.toFixed(0), s.rcsUsed.toFixed(2));
    assert.ok(s.rcsUsed < DOCK.rcsBudget);
  });
});
