import test from "node:test";
import assert from "node:assert/strict";
import { improveStars, JOURNEY_SAVE_KEY, loadStars, parseStars, saveStars } from "./store.ts";

test("saved stars survive a round trip and only improve", () => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  assert.equal(saveStars({ moon: 3, mars: 1 }, storage), true);
  assert.deepEqual(loadStars(storage), { moon: 3, mars: 1 });
  assert.equal(saveStars({ moon: 1, mars: 2 }, storage), true);
  assert.deepEqual(loadStars(storage), { moon: 3, mars: 2 });
  assert.equal(JSON.parse(values.get(JOURNEY_SAVE_KEY)!).version, 1);
  assert.deepEqual(improveStars({ moon: 3 }, "moon", 1), { moon: 3 });
  assert.deepEqual(improveStars({ moon: 3 }, "mars", 0), { moon: 3 });
});

test("corrupt, future, and malformed saves never invent earned stars", () => {
  for (const raw of [null, "{bad", "null", "[]", '{"version":2,"stars":{"moon":3}}']) assert.deepEqual(parseStars(raw), {});
  assert.deepEqual(parseStars('{"version":1,"stars":{"moon":3,"mars":99,"venus":2.5,"neptune":"3","not-a-planet":3}}'), { moon: 3 });
});

test("unavailable browser storage cannot crash a completed journey", () => {
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.deepEqual(loadStars(blocked), {});
  assert.equal(saveStars({ mars: 3 }, blocked), false);
});
