import assert from "node:assert/strict";
import { test } from "node:test";
import { MAXB, RelSim } from "./sim.ts";
import { advanceClocks } from "./physics.ts";
import { MISSIONS, readMissionProgress } from "./missions.ts";

test("body limit cannot overflow the integrator even when every body is retained", () => {
  const sim = new RelSim();
  for (let i = 0; i < MAXB; i++) assert.ok(sim.spawn("probe", i * 0.01, 20, 0.1, 0.1));
  assert.equal(sim.spawn("star", 0, 0, 0, 0), null);
  assert.equal(sim.bodies.length, MAXB);
  sim.step(0.02);
  assert.ok(sim.bodies.every((b) => [b.x, b.z, b.vx, b.vz].every(Number.isFinite)));
  sim.bodies[0].alive = false;
  assert.ok(sim.spawn("probe", 4, 20, 0, 0));
  assert.equal(sim.bodies.length, MAXB);
});

test("dead sources stop exerting gravity before compaction", () => {
  const sim = new RelSim();
  const star = sim.spawn("star", 0, 0, 0, 0)!;
  const probe = sim.spawn("probe", 10, 0, 1, 0)!;
  star.alive = false;
  assert.equal(sim.dominant(10, 0), -1);
  assert.equal(sim.surfaceY(10, 0), 0);
  sim.step(0.01);
  assert.ok(Math.abs(probe.vx - 1) < 1e-12);
});

test("proper-time clock preserves accumulated time when cruise speed changes", () => {
  const rest = advanceClocks({ earth: 0, ship: 0 }, 10, 0);
  const moving = advanceClocks(rest, 10, 0.6);
  assert.equal(rest.ship, 10);
  assert.equal(moving.earth, 20);
  assert.equal(moving.ship, 18);
  assert.deepEqual(advanceClocks(moving, 0, 0.99), moving);
  assert.deepEqual(advanceClocks(moving, -1, 0), moving);
});

test("relativity progress tolerates malformed, null and foreign save values", () => {
  for (const raw of [null, "null", "[]", "7", "false", "{"]) assert.deepEqual(readMissionProgress(raw), {});
  const id = MISSIONS[0].id;
  assert.deepEqual(readMissionProgress(JSON.stringify({ [id]: true, unknown: true, [MISSIONS[1].id]: "true" })), { [id]: true });
});
