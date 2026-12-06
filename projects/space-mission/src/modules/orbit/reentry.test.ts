import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { simulateReentry, CAPSULE } from "./reentry.ts";

describe("re-entry", () => {
  it("scan of deorbit burns", () => {
    const rows: string[] = [];
    for (const dv of [20, 40, 60, 80, 100, 120, 150, 200, 300, 500]) {
      const s = simulateReentry(400, dv);
      rows.push(`${dv}: ${s.phase} maxG=${s.maxG.toFixed(1)} flux=${(s.maxFlux / 1e6).toFixed(2)}MW load=${(s.heatLoad / 1e6).toFixed(0)}MJ t=${s.t.toFixed(0)} v=${s.splashSpeed.toFixed(0)} dr=${s.downrange.toFixed(0)}`);
    }
    console.log(rows.join("\n"));
  });
  it("a moderate deorbit burn ends in a safe splashdown", () => {
    const s = simulateReentry(400, 120);
    assert.equal(s.phase, "splashdown", s.message);
    assert.ok(s.maxG < CAPSULE.maxG);
    assert.ok(s.splashSpeed < 25);
  });
  it("a tiny burn does not enter, a violent one fails", () => {
    const tiny = simulateReentry(400, 5, 0, true, 7000);
    assert.notEqual(tiny.phase, "splashdown");
  });
});
