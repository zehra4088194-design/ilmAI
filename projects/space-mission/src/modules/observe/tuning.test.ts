import assert from "node:assert/strict";
import { test } from "node:test";
import { velocityFromZ, distanceLowZ, parallaxToPc, parallaxDistanceError, cepheidAbsMag } from "./physics.ts";
import { MISSIONS, readMissionProgress } from "./missions.ts";

test("editable distance calculators reject nonphysical domains without inventing distances", () => {
  for (const x of [-1, 0, NaN, Infinity]) {
    assert.ok(Number.isNaN(parallaxToPc(x)));
    assert.ok(Number.isNaN(cepheidAbsMag(x)));
  }
  assert.ok(Number.isNaN(parallaxDistanceError(0.1, -0.01)));
  assert.ok(Number.isNaN(distanceLowZ(0.1, 0)));
  assert.ok(Number.isNaN(distanceLowZ(0.1, -70)));
  assert.ok(Number.isNaN(distanceLowZ(-0.1, 70)));
  assert.ok(Number.isNaN(velocityFromZ(-1)));
  assert.ok(Number.isNaN(velocityFromZ(-2)));
  assert.ok(velocityFromZ(-0.1) < 0);
  assert.equal(distanceLowZ(0, 70), 0);
  assert.equal(parallaxDistanceError(0.1, 0), 0);
});

test("observe progress accepts only known boolean completions", () => {
  for (const raw of ["null", "[]", "4", "bad"]) assert.deepEqual(readMissionProgress(raw), {});
  const id = MISSIONS[0].id;
  assert.deepEqual(readMissionProgress(JSON.stringify({ [id]: true, foreign: true, [MISSIONS[1].id]: "yes" })), { [id]: true });
});
