import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_LAUNCH, simulateAscent, ROCKET } from "./launch.ts";
import { airDensity } from "./atmosphere.ts";

describe("launch", () => {
  it("default gravity-turn ascent reaches a stable orbit", () => {
    const s = simulateAscent(DEFAULT_LAUNCH);
    console.log("ascent", s.phase, s.t.toFixed(0), s.perigee.toFixed(0), s.apogee.toFixed(0), "maxQ", (s.maxQ / 1000).toFixed(1), "kPa @", s.maxQt.toFixed(0), s.events.map((e) => `${e.t.toFixed(0)}:${e.label}`).join(" | "));
    assert.equal(s.phase, "orbit");
    assert.ok(s.perigee > 300);
  });
  it("max-Q is ~25-45 kPa around 60-90 s", () => {
    const s = simulateAscent(DEFAULT_LAUNCH);
    assert.ok(s.maxQ > 15000 && s.maxQ < 60000, `maxQ ${s.maxQ}`);
    assert.ok(s.maxQt > 40 && s.maxQt < 110, `t ${s.maxQt}`);
  });
  it("a far-too-steep or far-too-flat kick fails to reach orbit", () => {
    const steep = simulateAscent({ ...DEFAULT_LAUNCH, kickDeg: 0.1 });
    const flat = simulateAscent({ ...DEFAULT_LAUNCH, kickDeg: 20 });
    console.log("steep", steep.phase, steep.perigee.toFixed(0), "flat", flat.phase, flat.perigee.toFixed(0));
    assert.notEqual(steep.phase, "orbit");
    assert.notEqual(flat.phase, "orbit");
  });
  it("success window: kick angles between ~1.5° and ~5° reach orbit", () => {
    const res: string[] = [];
    for (const k of [0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 12]) {
      const s = simulateAscent({ ...DEFAULT_LAUNCH, kickDeg: k });
      res.push(`${k}:${s.phase}(${s.perigee.toFixed(0)})`);
    }
    console.log("kicks", res.join(" "));
    for (const k of [2, 3, 4]) assert.equal(simulateAscent({ ...DEFAULT_LAUNCH, kickDeg: k }).phase, "orbit");
  });
  it("air density matches the standard atmosphere", () => {
    assert.ok(Math.abs(airDensity(0) - 1.225) < 1e-6);
    assert.ok(Math.abs(airDensity(10) - 0.4135) < 1e-4);
    assert.ok(airDensity(100) < 1e-6 && airDensity(100) > 5e-7);
    assert.ok(ROCKET.stages.length === 2);
  });
});
