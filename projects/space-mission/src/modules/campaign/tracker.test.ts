import assert from "node:assert/strict";
import test from "node:test";
import { SWATCH, circularSpeed, tangential } from "../../lib/sim/constants.ts";
import { Engine } from "../../lib/sim/engine.ts";
import { LEVELS, type Level } from "../../lib/sim/levels.ts";
import { SOLAR, SPECTRAL } from "../../lib/sim/stars.ts";
import { dateKey } from "./daily.ts";
import { createStore } from "./store.ts";
import { Tracker, type SimHandle } from "./tracker.ts";

function rig(engine = new Engine(), extra: Level[] = []) {
  const epochs: number[] = [];
  let t = 1_700_000_000_000;
  const store = createStore(null, () => t);
  const tracker = new Tracker({
    store,
    getSim: () => ({ engine, setEpoch: (v) => void epochs.push(v) }),
    getLevels: () => extra,
    now: () => t,
  });
  tracker.attach({ engine, setEpoch: (v) => void epochs.push(v) });
  return { engine, store, tracker, epochs, advance: (ms: number) => void (t += ms) };
}

const run = (engine: Engine, seconds: number, epoch = 0, scale = 1) => {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) engine.frame(1 / 60, scale, epoch);
};

test("tracker: importing or resetting progress cancels the previous mission and toast state", () => {
  const { engine, tracker, store } = rig();
  const level = LEVELS[0]!;
  assert.ok(tracker.launch(level));
  tracker.onReport("codex-open", { id: "codex:moon" });
  store.reset();
  assert.equal(tracker.getView().mission, null);
  assert.deepEqual(tracker.getView().toasts, []);
  run(engine, 0.4);
  assert.deepEqual(store.state.missions, {});
  assert.equal(store.state.stats.spawned, 0, "existing bodies are a new baseline after reset");
  const saved = store.exportJSON();
  tracker.launch(level);
  assert.equal(store.importJSON(saved).ok, true);
  assert.equal(tracker.getView().mission, null);
  run(engine, 0.4);
  assert.deepEqual(store.state.missions, {});
  store.flush();
});

function addStar(engine: Engine, mass = 18000) {
  return engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass, color: "#e3a445", kind: "star" })!;
}
function addOrbiter(engine: Engine, star: { mass: number }, r: number, mass = 480) {
  const v = tangential(r, 0, circularSpeed(star.mass, r, mass));
  return engine.spawn({ x: r, y: 0, vx: v.vx, vy: v.vy, mass, color: SWATCH.world, kind: "rock" })!;
}

test("tracker: patches the engine once and keeps the sim running", () => {
  const { engine, tracker } = rig();
  const frame = engine.frame;
  tracker.attach({ engine, setEpoch: () => {} });
  assert.equal(engine.frame, frame, "attaching twice does not wrap twice");
  addStar(engine);
  assert.doesNotThrow(() => run(engine, 1));
});

test("tracker: counts play time only while the sim runs", () => {
  const { engine, store } = rig();
  run(engine, 2);
  assert.ok(Math.abs(store.state.stats.playSeconds - 2) < 0.05, `${store.state.stats.playSeconds}`);
  run(engine, 3, 0, 0);
  assert.ok(Math.abs(store.state.stats.playSeconds - 2) < 0.05, "paused time is not play time");
});

test("tracker: bodies the player adds are counted, the seeded scene is not", () => {
  const { engine, store } = rig();
  engine.seed();
  run(engine, 0.5);
  assert.equal(store.state.stats.spawned, 0, "a reseed is not the player's work");
  const star = engine.bodies.find((b) => b.kind === "star")!;
  addOrbiter(engine, star, 260);
  addOrbiter(engine, star, 300);
  run(engine, 0.2);
  assert.equal(store.state.stats.spawned, 2);
  assert.ok(store.state.achievements["first-spawn"]);
  engine.seed();
  run(engine, 0.2);
  assert.equal(store.state.stats.spawned, 2, "reseeding again adds nothing");
});

test("tracker: belts count as player additions", () => {
  const { engine, store } = rig();
  addStar(engine);
  run(engine, 0.2);
  const before = store.state.stats.spawned;
  assert.equal(engine.spawnBelt("asteroid", 0, 0), "ok");
  run(engine, 0.2);
  assert.equal(store.state.stats.spawned, before + 1);
});

test("tracker: doing nothing never earns First Orbit, orbiting does", () => {
  const { engine, store } = rig();
  engine.seed();
  run(engine, 20);
  assert.equal(store.state.achievements["first-orbit"], undefined);
  assert.equal(store.state.achievements["orbit-3"], undefined);
  const star = engine.bodies.find((b) => b.kind === "star")!;
  addOrbiter(engine, star, 250, 30);
  run(engine, 7);
  assert.equal(store.state.achievements["first-orbit"], undefined, "7 seconds is not enough");
  run(engine, 3);
  assert.ok(store.state.achievements["first-orbit"], "8+ seconds bound");
  assert.ok(store.state.stats.maxBound >= 1);
});

test("tracker: collisions are counted and trigger Contact and Kessler", () => {
  const { engine, store } = rig();
  for (let i = 0; i < 14; i++) {
    engine.spawn({ x: 1000 + i * 40, y: 0, vx: 0, vy: 0, mass: 50, color: SWATCH.mote, kind: "rock" });
    engine.spawn({ x: 1000 + i * 40 + 3, y: 0, vx: 0, vy: 0, mass: 50, color: SWATCH.mote, kind: "rock" });
  }
  run(engine, 3);
  assert.ok(store.state.stats.collisions >= 10, `collisions ${store.state.stats.collisions}`);
  assert.ok(store.state.achievements["first-collision"]);
  assert.ok(store.state.achievements["collisions-10"]);
  assert.ok(store.state.achievements.kessler, "10 collisions inside 15 seconds");
  assert.ok((store.state.counts.collision ?? 0) >= 10);
});

test("tracker: a massive star dying counts a supernova, a neutron star or black hole", () => {
  const { engine, store } = rig();
  const o = engine.spawn({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    mass: Math.round(SPECTRAL.B.solar * SOLAR),
    color: SPECTRAL.B.color,
    kind: "star",
    form: "ms",
    cls: "B",
    age: 40,
  })!;
  assert.ok(o);
  run(engine, 3, 10);
  assert.ok(store.state.stats.supernovae >= 1, `supernovae ${store.state.stats.supernovae}`);
  assert.ok(store.state.achievements["first-supernova"]);
  assert.equal(store.state.stats.neutrons + store.state.stats.holes, store.state.stats.supernovae);
  assert.ok((store.state.counts["stage:giant"] ?? 0) + (store.state.counts["stage:supergiant"] ?? 0) >= 1);
});

test("tracker: a sun-like star fading counts a nova (white dwarf)", () => {
  const { engine, store } = rig();
  engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass: SOLAR, color: SPECTRAL.G.color, kind: "star", form: "ms", cls: "G", age: 9500 });
  run(engine, 8, 300);
  assert.ok(store.state.stats.novae >= 1, `novae ${store.state.stats.novae}`);
  assert.ok(store.state.achievements["first-nova"]);
});

test("tracker: First Light runs to completion with three stars and is saved", () => {
  const { engine, store, tracker, epochs } = rig();
  const level = LEVELS.find((l) => l.id === "first-light")!;
  assert.equal(tracker.launch(level), true);
  assert.deepEqual(epochs, [0], "the mission's start epoch is applied");
  assert.equal(store.state.missions["first-light"]?.plays, 1);
  let view = tracker.getView();
  assert.equal(view.mission?.id, "first-light");
  assert.equal(view.mission?.done, false);
  const star = engine.bodies.find((b) => b.kind === "star")!;
  addOrbiter(engine, star, 220, 300);
  run(engine, 6);
  assert.equal(tracker.getView().mission?.done, false);
  assert.ok((tracker.getView().mission?.progress ?? 0) > 0.3);
  run(engine, 8);
  view = tracker.getView();
  assert.equal(view.mission?.done, true);
  assert.equal(view.mission?.result?.stars, 3);
  assert.equal(view.mission?.result?.firstClear, true);
  assert.equal(view.mission?.result?.spawns, 1, "the setup star is not the player's");
  const rec = store.state.missions["first-light"]!;
  assert.equal(rec.stars, 3);
  assert.ok(rec.bestTime! >= 8 && rec.bestTime! < 12, `bestTime ${rec.bestTime}`);
  assert.equal(rec.bestSpawns, 1);
  assert.equal(rec.completions, 1);
  assert.ok(store.state.achievements["mission-1"]);
  assert.ok(store.state.achievements["three-stars"]);
  assert.ok(view.toasts.some((t) => t.kind === "achievement"));
  assert.equal((store.state.counts["mission-complete:first-light"] ?? 0), 1);
  const time = rec.bestTime;
  run(engine, 3);
  assert.equal(store.state.missions["first-light"]!.completions, 1, "a finished mission does not complete again");
  assert.equal(store.state.missions["first-light"]!.bestTime, time);
});

test("tracker: successful launch, retry and daily activate only after the mission is ready", () => {
  const engine = new Engine();
  const store = createStore(null);
  let sim: SimHandle | null = null;
  const launches: string[] = [];
  const tracker = new Tracker({
    store,
    getSim: () => sim,
    onLaunch: () => {
      const view = tracker.getView();
      assert.ok(view.mission, "the new mission is published before navigation");
      assert.equal(view.mission.elapsed, 0);
      assert.equal(view.panelOpen, false);
      assert.ok(engine.bodies.length > 0, "setup has populated the engine");
      launches.push(view.mission.id);
    },
  });
  const first = LEVELS.find((level) => level.id === "first-light")!;
  assert.equal(tracker.launch(first), false);
  assert.equal(tracker.launchDaily("2026-12-06"), false);
  assert.equal(tracker.retry(), false);
  assert.deepEqual(launches, [], "an unavailable simulation cannot navigate");

  sim = { engine, setEpoch: () => {} };
  assert.throws(() => tracker.launch({ ...first, setup: () => { throw new Error("setup failed"); } }), /setup failed/);
  assert.deepEqual(launches, [], "failed setup cannot navigate");
  tracker.openPanel(true);
  assert.equal(tracker.launch(first), true);
  run(engine, 1);
  assert.ok(tracker.getView().mission!.elapsed > 0);
  assert.equal(tracker.retry(), true);
  assert.equal(store.state.missions[first.id]?.plays, 2);
  assert.equal(tracker.launchDaily("2026-12-06"), true);
  assert.equal(tracker.getView().mission?.kind, "daily");
  assert.deepEqual(launches, [first.id, first.id, "campaign:daily-2026-12-06"]);
});

test("tracker: a slow, wasteful run earns one star and keeps the best time on replay", () => {
  const { engine, store, tracker } = rig();
  const level = LEVELS.find((l) => l.id === "first-light")!;
  tracker.launch(level);
  const star = engine.bodies.find((b) => b.kind === "star")!;
  for (let i = 0; i < 6; i++) engine.spawn({ x: 5000 + i * 90, y: 5000, vx: 0, vy: 0, mass: 22, color: SWATCH.mote, kind: "rock" });
  run(engine, 40);
  assert.equal(tracker.getView().mission?.done, false);
  addOrbiter(engine, star, 220, 300);
  run(engine, 10);
  const first = tracker.getView().mission!;
  assert.equal(first.done, true);
  assert.equal(first.result?.fast, false);
  assert.equal(first.result?.efficient, false);
  assert.equal(first.result?.stars, 1);
  const slow = store.state.missions["first-light"]!.bestTime!;
  // replay faster
  tracker.retry();
  assert.equal(store.state.missions["first-light"]!.plays, 2);
  const star2 = engine.bodies.find((b) => b.kind === "star")!;
  addOrbiter(engine, star2, 220, 300);
  run(engine, 10);
  const rec = store.state.missions["first-light"]!;
  assert.equal(rec.stars, 3, "best stars are kept and improved");
  assert.ok(rec.bestTime! < slow);
  assert.equal(tracker.getView().mission?.result?.newBest, true);
});

test("tracker: a mission is cancelled when something else resets the field", () => {
  const { engine, tracker, store } = rig();
  tracker.launch(LEVELS[0]!);
  assert.ok(tracker.getView().mission);
  engine.seed(); // what the base "reseed" and base mission chips do
  run(engine, 0.2);
  assert.equal(tracker.getView().mission, null);
  assert.ok(tracker.getView().toasts.some((t) => t.title === "Mission stopped"));
  assert.equal(store.state.missions["first-light"]?.stars ?? 0, 0);
});

test("tracker: pausing freezes the mission clock", () => {
  const { engine, tracker } = rig();
  tracker.launch(LEVELS[0]!);
  run(engine, 3, 0, 0);
  assert.equal(tracker.getView().mission?.elapsed, 0);
  assert.equal(tracker.getView().paused, true);
  run(engine, 1, 0, 1);
  assert.equal(tracker.getView().paused, false);
  assert.ok((tracker.getView().mission?.elapsed ?? 0) > 0.9);
});

test("tracker: time speed scales mission time (sim seconds)", () => {
  const { engine, tracker } = rig();
  tracker.launch(LEVELS[0]!);
  run(engine, 2, 0, 3);
  const e = tracker.getView().mission?.elapsed ?? 0;
  assert.ok(e > 5.5 && e < 6.5, `elapsed ${e}`);
});

test("tracker: daily launches record plays and completion", () => {
  const { engine, tracker, store } = rig();
  const key = dateKey(new Date(1_700_000_000_000));
  assert.equal(tracker.launch(LEVELS[0]!, "daily", key), true);
  assert.equal(store.state.daily[key]?.plays, 1);
  assert.equal(store.state.missions["first-light"], undefined, "a daily does not touch mission records");
  const star = engine.bodies.find((b) => b.kind === "star")!;
  addOrbiter(engine, star, 220, 300);
  run(engine, 14);
  assert.equal(store.state.daily[key]?.done, true);
  assert.ok((store.state.daily[key]?.stars ?? 0) >= 1);
  assert.ok(store.state.achievements["daily-1"]);
});

test("tracker: launchDaily builds today's system", () => {
  const { engine, tracker } = rig();
  assert.equal(tracker.launchDaily("2026-11-30"), true);
  assert.ok(engine.bodies.length >= 3);
  assert.match(tracker.getView().mission?.id ?? "", /^campaign:daily-2026-11-30$/);
  assert.equal(tracker.getView().mission?.kind, "daily");
});

test("tracker: launch fails cleanly before the sim exists", () => {
  const store = createStore(null);
  const tracker = new Tracker({ store, getSim: () => null });
  assert.equal(tracker.launch(LEVELS[0]!), false);
  assert.equal(tracker.getView().ready, false);
});

test("tracker: reports from other modules unlock achievements with a toast", () => {
  const { tracker, store } = rig();
  tracker.onReport("launch", { craft: "Voyager 2" });
  assert.ok(store.state.achievements.liftoff);
  assert.ok(store.state.achievements["grand-tour"]);
  tracker.onReport("time-travel", { to: "heat-death" });
  assert.ok(store.state.achievements["heat-death"]);
  assert.ok(tracker.getView().toasts.some((t) => t.title === "Grand Tour"));
});

test("tracker: at most three toasts are visible; extra ones wait their turn and expire", () => {
  const { tracker, advance } = rig();
  for (const e of ["launch", "find", "merge-galaxies", "relativity"]) tracker.onReport(e, { target: "sun" });
  assert.equal(tracker.getView().toasts.length, 3, "three visible, the fourth waits");
  advance(8000);
  tracker.expireToasts();
  assert.equal(tracker.getView().toasts.length, 1, "the waiting toast is shown once the first batch expires");
  advance(8000);
  tracker.expireToasts();
  assert.equal(tracker.getView().toasts.length, 0, "and it expires too");
});

test("tracker: achievement toasts expire without any simulation frames or mission time advancing", () => {
  const { engine, tracker, store, advance } = rig();
  tracker.launch(LEVELS[0]!);
  for (const id of ["orbit:earth-orbit", "solar:scene", "galaxy:milky-way"]) tracker.onReport("scene-open", { id });
  assert.ok(tracker.getView().toasts.some((toast) => toast.title === "Explorer"));
  const bodies = engine.bodies.map((body) => ({ x: body.x, y: body.y, vx: body.vx, vy: body.vy }));
  let updates = 0;
  tracker.subscribe(() => updates++);
  advance(5999);
  assert.equal(tracker.expireToasts(), false, "the toast keeps its full display time");
  advance(2);
  assert.equal(tracker.expireToasts(), true);
  assert.equal(tracker.getView().toasts.length, 0);
  assert.equal(updates, 1, "the UI is notified when the toast disappears");
  assert.equal(tracker.getView().mission?.elapsed, 0);
  assert.equal(store.state.stats.playSeconds, 0);
  assert.deepEqual(engine.bodies.map((body) => ({ x: body.x, y: body.y, vx: body.vx, vy: body.vy })), bodies);
  assert.equal(tracker.expireToasts(), false, "an empty queue causes no repeated UI work");
  assert.equal(updates, 1);
});

test("tracker: dismissing a toast promotes the next queued one", () => {
  const { tracker } = rig();
  for (const e of ["launch", "find", "merge-galaxies", "relativity"]) tracker.onReport(e, { target: "sun" });
  const before = tracker.getView().toasts;
  tracker.dismissToast(before[0]!.id);
  const after = tracker.getView().toasts;
  assert.equal(after.length, 3);
  assert.ok(!after.some((t) => t.id === before[0]!.id));
  assert.ok(after.every((t) => t.until > 0), "everything visible has a running timer");
});

test("tracker: other modules' missions appear in the campaign map", () => {
  const extra: Level = { id: "galaxy:spin-up", title: "Spin Up", brief: "x", goal: { type: "orbit", count: 1, seconds: 1 }, setup: () => {} };
  const { tracker } = rig(new Engine(), [extra]);
  const map = tracker.getMap();
  assert.ok(map.byId.has("galaxy:spin-up"));
  assert.equal(map.byId.get("galaxy:spin-up")?.chapter, "galaxy");
});

test("tracker: a level whose setup throws does not wedge the tracker", () => {
  const { tracker, engine } = rig();
  const bad: Level = { ...LEVELS[0]!, id: "bad", setup: () => { throw new Error("boom"); } };
  assert.throws(() => tracker.launch(bad));
  assert.doesNotThrow(() => run(engine, 0.5));
});

test("tracker: session counter and welcome flag", () => {
  const { tracker, store } = rig();
  tracker.startSession();
  tracker.startSession();
  assert.equal(store.state.stats.sessions, 1);
  assert.equal(store.state.settings.welcomeSeen, false);
  tracker.markWelcomeSeen();
  assert.equal(store.state.settings.welcomeSeen, true);
});
