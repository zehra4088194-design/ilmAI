import test from "node:test";
import assert from "node:assert/strict";
import { SCALE_LADDER, Z_MAX, layerAt, restZ, rungAtZ } from "./explore.ts";

test("ladder holds are ordered and do not overlap", () => {
  for (let i = 0; i < SCALE_LADDER.length; i++) {
    const r = SCALE_LADDER[i]!;
    assert.ok(r.to >= r.at);
    if (i > 0) assert.ok(r.at > SCALE_LADDER[i - 1]!.to);
  }
  assert.equal(SCALE_LADDER.at(-1)!.to, Z_MAX);
});
test("at rest exactly one layer is mounted", () => {
  for (const r of SCALE_LADDER) for (const z of [r.at, (r.at + r.to) / 2, r.to]) {
    const on = SCALE_LADDER.map((_, i) => layerAt(i, z)).filter(Boolean);
    assert.equal(on.length, 1, `z=${z}`);
  }
});
test("between scales two layers cross-fade, the leaving one shrinks and the entering one is bigger than 1", () => {
  const z = 0.5;
  const a = layerAt(0, z)!, b = layerAt(1, z)!;
  assert.ok(a.scale < 1 && b.scale > 1);
  assert.ok(a.opacity > 0 && a.opacity < 1 && b.opacity > 0 && b.opacity < 1);
  assert.ok(Math.abs(a.opacity + b.opacity - 1) < 0.001, "symmetric cross-fade");
});
test("scrubbing is symmetric: the same z gives the same picture going in or out", () => {
  assert.deepEqual(layerAt(2, 1.4), layerAt(2, 1.4));
  assert.ok(layerAt(1, 1.4)!.p < 1 && layerAt(3, 1.4) === null);
});
test("the last scene never fades once reached", () => {
  for (const z of [4, 4.3]) assert.deepEqual(layerAt(4, z), { scale: 1, opacity: 1, p: 0 });
});
test("rest points: the world always settles on a scale", () => {
  assert.equal(restZ(0.4), 0);
  assert.equal(restZ(0.6), 1);
  assert.equal(restZ(2.9), 3);
  assert.equal(restZ(3.4), 3);
  assert.equal(restZ(3.6), 4);
  assert.equal(rungAtZ(2), 2);
  assert.equal(rungAtZ(0.5), -1);
});
