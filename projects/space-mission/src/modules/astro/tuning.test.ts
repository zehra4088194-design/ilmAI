import assert from "node:assert/strict";
import { test } from "node:test";
import { MISSIONS, readMissionProgress, initialMissionState, evaluateMissions } from "./missions.ts";

test("malformed stellar progress remains a valid playable mission state", () => {
  for (const raw of [null, "null", "[]", "true", "{bad"]) {
    const done = readMissionProgress(raw);
    assert.deepEqual(done, {});
    assert.doesNotThrow(() => evaluateMissions({ ...initialMissionState(), done }));
  }
  const id = MISSIONS[0].id;
  assert.deepEqual(readMissionProgress(JSON.stringify({ [id]: true, foreign: true, [MISSIONS[1].id]: 1 })), { [id]: true });
});
