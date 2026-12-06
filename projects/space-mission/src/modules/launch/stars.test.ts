import test from "node:test";
import assert from "node:assert/strict";
import { MISSIONS } from "./missions.ts";
import { loadMissionStars, mergeMissionStars, MISSION_STARS_KEY, parseMissionStars, saveMissionStars } from "./stars.ts";

const [first, second] = MISSIONS.map((mission) => mission.id);
const memory = (initial: string | null) => {
  let value = initial;
  return { getItem: (key: string) => key === MISSION_STARS_KEY ? value : null, setItem: (key: string, text: string) => { assert.equal(key, MISSION_STARS_KEY); value = text; } };
};

test("launch ratings recover from malformed storage without invalid star counts", () => {
  for (const raw of [null, "", "{", "null", "[]", "3", '"bad"']) assert.deepEqual(loadMissionStars(memory(raw)), {});
  for (const value of [-1, 0, 4, 1e20, 2.5, "3", null, NaN, Infinity]) assert.deepEqual(parseMissionStars({ [first]: value }), {});
  assert.deepEqual(parseMissionStars({ [first]: 3, unknown: 2, [second]: 1 }), { [first]: 3, [second]: 1 });
});

test("launch ratings migrate a legacy map and retain only known missions", () => {
  const storage = memory(JSON.stringify({ [first]: 2, unknown: 3 }));
  assert.deepEqual(loadMissionStars(storage), { [first]: 2 });
  assert.equal(saveMissionStars({ [second]: 3 }, storage), true);
  assert.deepEqual(JSON.parse(storage.getItem(MISSION_STARS_KEY)!), { version: 1, stars: { [first]: 2, [second]: 3 } });
  assert.deepEqual(loadMissionStars(storage), { [first]: 2, [second]: 3 });
  assert.deepEqual(parseMissionStars({ version: 2, stars: { [first]: 3 } }), {});
});

test("launch ratings merge stale views and never replace a best result with a worse one", () => {
  const storage = memory(JSON.stringify({ [first]: 3 }));
  assert.equal(saveMissionStars({ [first]: 1, [second]: 2 }, storage), true);
  assert.deepEqual(loadMissionStars(storage), { [first]: 3, [second]: 2 });
  assert.deepEqual(mergeMissionStars({ [first]: 3 }, { [first]: 0, [second]: 1 }), { [first]: 3, [second]: 1 });
});

test("launch ratings tolerate denied reads and writes", () => {
  const blocked = { getItem() { throw Error("blocked"); }, setItem() { throw Error("blocked"); } };
  assert.deepEqual(loadMissionStars(blocked), {});
  assert.equal(saveMissionStars({ [first]: 2 }, blocked), false);
});
