import test from "node:test";
import assert from "node:assert/strict";
import { QUESTS, freshQuests, restoreQuests, stepQuests, type QuestEvent } from "./quests.ts";

const run = (evs: QuestEvent[]) => evs.reduce((s, e) => stepQuests(s, e).state, freshQuests());

test("nine simple quests with unique ids", () => {
  assert.equal(QUESTS.length, 9);
  assert.equal(new Set(QUESTS.map((q) => q.id)).size, 9);
});
test("zooming out completes the three scale quests in order", () => {
  let s = freshQuests();
  const a = stepQuests(s, { type: "rung", rung: 1 }); s = a.state;
  assert.deepEqual(a.fresh, ["quest:solar"]);
  const b = stepQuests(s, { type: "rung", rung: 4 }); s = b.state; // jumping straight to the top counts all the steps between
  assert.deepEqual(b.fresh, ["quest:voyager", "quest:galaxy", "quest:universe"]);
});
test("going home only counts after reaching the Universe", () => {
  assert.equal(run([{ type: "rung", rung: 0 }]).done["quest:home"], undefined);
  assert.equal(run([{ type: "rung", rung: 4 }, { type: "rung", rung: 0 }]).done["quest:home"], true);
});
test("drop 3 and bend spacetime", () => {
  assert.equal(run([{ type: "spawn", fabric: false }, { type: "spawn", fabric: false }]).done["quest:drop"], undefined);
  const s = run([{ type: "spawn", fabric: false }, { type: "spawn", fabric: false }, { type: "spawn", fabric: true }]);
  assert.equal(s.done["quest:drop"], true);
  assert.equal(s.done["quest:fabric"], true);
});
test("a quest never fires twice", () => {
  const s = run([{ type: "rung", rung: 1 }]);
  assert.deepEqual(stepQuests(s, { type: "rung", rung: 1 }).fresh, []);
});

test("Moon and Mars journeys count their own successful arrivals once", () => {
  const before = freshQuests();
  const moon = stepQuests(before, { type: "journey", id: "moon" });
  assert.deepEqual(moon.fresh, ["quest:moon"]);
  assert.deepEqual(before.journeys, {});
  assert.deepEqual(stepQuests(moon.state, { type: "journey", id: "moon" }).fresh, []);
  const mars = stepQuests(moon.state, { type: "journey", id: "mars" });
  assert.deepEqual(mars.fresh, ["quest:mars"]);
  assert.equal(mars.state.done["quest:moon"], true);
  assert.deepEqual(stepQuests(before, { type: "journey", id: "venus" }).fresh, []);
});

test("existing quest saves keep progress when journeys are added", () => {
  const saved = restoreQuests({ maxRung: 4, reachedTop: true, done: { "quest:universe": true } });
  assert.equal(saved.done["quest:universe"], true);
  assert.deepEqual(saved.journeys, {});
  assert.deepEqual(stepQuests(saved, { type: "journey", id: "moon" }).state.journeys, { moon: true });
});

test("malformed saved progress cannot break the Missions menu", () => {
  for (const raw of [null, [], "invalid", { done: null, journeys: 3 }, { maxRung: Infinity, spawns: -5 }]) {
    assert.doesNotThrow(() => stepQuests(restoreQuests(raw), { type: "rung", rung: 1 }));
  }
  assert.deepEqual(restoreQuests({ done: { "quest:moon": "yes" }, journeys: { moon: false } }).done, {});
});
