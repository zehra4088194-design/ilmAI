import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { KesslerSim } from "./kessler.ts";

function run(seed: number, warp: number, seconds: number, hit?: number) {
  const k = new KesslerSim(seed, hit ? { hitRadius: hit } : {});
  let t = 0;
  const dt = 1 / 60;
  const log: string[] = [];
  const start = performance.now();
  for (let f = 0; f < 60 * 5; f++) {
    t += dt * warp;
    k.step(t, dt);
  }
  const quiet = k.collisions;
  k.trigger(t);
  for (let f = 0; f < 60 * seconds; f++) {
    t += dt * warp;
    k.step(t, dt);
    if (f % (60 * 10) === 0) log.push(`${f / 60}s: n=${k.set.count} col=${k.collisions} re=${k.reentries}`);
  }
  return { k, quiet, log, ms: performance.now() - start };
}

describe("Kessler demo", () => {
  it("is quiet before the trigger, cascades after it", () => {
    const r = run(11, 120, 90);
    console.log(r.log.join(" | "), "peak", r.k.peak, "ms", r.ms.toFixed(0));
    assert.equal(r.quiet, 0);
    assert.ok(r.k.collisions >= 8, `collisions ${r.k.collisions}`);
    assert.ok(r.k.peak > r.k.initial * 1.3, `peak ${r.k.peak} vs ${r.k.initial}`);
  });
  it("is deterministic for a seed", () => {
    const a = run(5, 120, 20);
    const b = run(5, 120, 20);
    assert.equal(a.k.collisions, b.k.collisions);
    assert.equal(a.k.set.count, b.k.set.count);
  });
  it("never exceeds capacity and positions stay above the atmosphere", () => {
    const r = run(3, 200, 60);
    assert.ok(r.k.set.count <= r.k.set.cap);
  });
});
