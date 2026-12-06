import assert from "node:assert/strict";
import { test } from "node:test";
import { Engine } from "../../lib/sim/engine.ts";
import { SCENARIOS, applyScenario, captureSnapshot, applySnapshot, scenarioById } from "./scenarios.ts";
import { PeriodTracker, readout, keplerConstant, keplerTheory } from "./orbit.ts";

const run = (e: Engine, seconds: number, onStep?: (dt: number) => void) => {
  for (let t = 0; t < seconds; t += 1 / 60) {
    e.frame(1 / 60, 1, 0);
    onStep?.(1 / 60);
  }
};

test("every scenario applies without error and spawns bodies", () => {
  for (const sc of SCENARIOS) {
    const e = new Engine();
    const a = applyScenario(e, sc);
    assert.ok(e.bodies.length >= 1, sc.id);
    assert.equal(a.refs.length, sc.bodies.length, sc.id);
    assert.ok(sc.id.startsWith("classroom:"));
    for (const b of e.bodies) assert.ok(Number.isFinite(b.x) && Number.isFinite(b.vx), sc.id);
  }
});

test("circular launch gives a near-circular bound orbit; 1.2x is an ellipse; 1.6x escapes", () => {
  const sc = scenarioById("classroom:sc-orbit")!;
  const kinds = [1, 1.2, 1.6].map((v) => {
    const e = new Engine();
    const { refs } = applyScenario(e, sc, v);
    return readout(refs[0]!, refs[1]!);
  });
  assert.equal(kinds[0]!.kind, "circular");
  assert.equal(kinds[1]!.kind, "ellipse");
  assert.equal(kinds[2]!.kind, "escape");
  assert.ok(kinds[1]!.e > 0.3 && kinds[1]!.e < 0.6);
});

test("escape threshold sits at ~1.44x circular speed with softened gravity at r=150", () => {
  const sc = scenarioById("classroom:sc-escape")!;
  const at = (v: number) => {
    const e = new Engine();
    const { refs } = applyScenario(e, sc, v);
    return readout(refs[0]!, refs[1]!).kind;
  };
  assert.notEqual(at(1.4), "escape");
  assert.equal(at(1.5), "escape");
});

test("an escaping body really leaves and a bound one stays", () => {
  const sc = scenarioById("classroom:sc-escape")!;
  const far = (v: number) => {
    const e = new Engine();
    const { refs } = applyScenario(e, sc, v);
    run(e, 12);
    return Math.hypot(refs[1]!.x - refs[0]!.x, refs[1]!.y - refs[0]!.y);
  };
  assert.ok(far(1.6) > 600);
  assert.ok(far(1.2) < 400);
});

test("ellipse: starts at apoapsis and speed is lower than circular", () => {
  const e = new Engine();
  const { refs } = applyScenario(e, scenarioById("classroom:sc-ellipse")!, 0.75);
  const r = readout(refs[0]!, refs[1]!);
  assert.ok(Math.abs(r.ratio - 0.75) < 0.02);
  assert.ok(Math.abs(r.e - (1 - 0.75 * 0.75)) < 0.03);
});

test("Kepler's third law is measurable in the sim (T^2/r^3 nearly constant)", () => {
  const e = new Engine();
  const sc = scenarioById("classroom:sc-kepler")!;
  const { refs } = applyScenario(e, sc);
  const pt = new PeriodTracker();
  run(e, 40, (dt) => {
    pt.update(
      [1, 2, 3].map((i) => ({ key: String(i), cx: refs[0]!.x, cy: refs[0]!.y, x: refs[i]!.x, y: refs[i]!.y })),
      dt,
    );
  });
  assert.equal(pt.periods.size, 3);
  const ks = [...pt.periods.values()].map((p) => keplerConstant(p.T, p.r));
  const theory = keplerTheory(18000);
  for (const k of ks) assert.ok(Math.abs(k - theory) / theory < 0.12, `k=${k} theory=${theory}`);
  const spread = (Math.max(...ks) - Math.min(...ks)) / theory;
  assert.ok(spread < 0.15);
});

test("snapshot round-trip preserves bodies and velocities", () => {
  const e = new Engine();
  applyScenario(e, scenarioById("classroom:sc-solar")!);
  const snap = captureSnapshot(e, 0);
  const e2 = new Engine();
  applySnapshot(e2, snap);
  assert.equal(e2.bodies.length, e.bodies.length);
  assert.ok(Math.abs(e2.bodies[1]!.vx - e.bodies[1]!.vx) < 0.01);
});

test("life-cycle scenarios reach their end states", () => {
  const e = new Engine();
  applyScenario(e, scenarioById("classroom:sc-massive")!);
  for (let i = 0; i < 60 * 8; i++) e.frame(1 / 60, 1, 1);
  assert.ok(e.stats.supernova >= 1);
  const g = new Engine();
  applyScenario(g, scenarioById("classroom:sc-sunlife")!);
  for (let i = 0; i < 60 * 14; i++) g.frame(1 / 60, 1, 1000);
  assert.ok(g.bodies.some((b) => b.form === "wd"));
});
