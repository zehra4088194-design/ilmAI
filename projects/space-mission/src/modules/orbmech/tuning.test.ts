import assert from "node:assert/strict";
import { test } from "node:test";
import { completedSweptAreas } from "./physics.ts";
import { fixedStepBudget, figureEight, step } from "./nbody.ts";

test("area readout excludes the unfinished and uninitialised wedge", () => {
  const points = new Float32Array(146).fill(NaN);
  for (let i = 0; i < 25; i++) { points[2 * i] = Math.cos(i / 20); points[2 * i + 1] = Math.sin(i / 20); }
  assert.deepEqual(completedSweptAreas(points, 24, 12), [0, 0]);
  const [a, b] = completedSweptAreas(points, 25, 12);
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && a > 0);
  assert.ok(Math.abs(a - b) < 1e-7);
  // Partial samples in the next wedge must not change the two reported areas.
  points[50] = 99; points[51] = -99;
  assert.deepEqual(completedSweptAreas(points, 26, 12), [a, b]);
});

test("fixed integration keeps the same timeline and state at different refresh rates", () => {
  const run = (fps: number) => {
    const system = figureEight(); let carry = 0, steps = 0;
    for (let frame = 0; frame < fps * 2; frame++) {
      const budget = fixedStepBudget(carry, 1 / fps, 0.004);
      carry = budget.carry; steps += budget.steps;
      for (let i = 0; i < budget.steps; i++) step(system, 0.004, "rk4");
    }
    return { system, steps, carry };
  };
  const a = run(30), b = run(144);
  assert.equal(a.steps, 500); assert.equal(b.steps, 500);
  assert.deepEqual(a.system.s, b.system.s);
  assert.ok(a.carry < 1e-10 && b.carry < 1e-10);
  assert.deepEqual(fixedStepBudget(0.003, 0, 0.004), { steps: 0, carry: 0.003 });
});
