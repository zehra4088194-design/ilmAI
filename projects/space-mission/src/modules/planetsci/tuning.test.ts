import assert from "node:assert/strict";
import { test } from "node:test";
import { createMoonDebris, stepMoonDebris } from "./moon-debris.ts";

test("giant-impact particles are per-instance and paused frames do not integrate", () => {
  const a = createMoonDebris(), b = createMoonDebris();
  stepMoonDebris(a, 0);
  assert.deepEqual(a, b);
  stepMoonDebris(a, 0.1);
  assert.notDeepEqual(a.x, b.x);
  assert.deepEqual(b, createMoonDebris());
});

test("giant-impact debris runs the same physical steps across frame rates", () => {
  const run = (fps: number) => {
    const value = createMoonDebris();
    for (let i = 0; i < fps * 7; i++) stepMoonDebris(value, 1 / fps);
    return value;
  };
  const a = run(30), b = run(144);
  assert.equal(a.time, b.time);
  for (const key of ["x", "y", "vx", "vy"] as const) {
    assert.deepEqual(a[key], b[key]);
    assert.ok(a[key].every(Number.isFinite));
  }
});
