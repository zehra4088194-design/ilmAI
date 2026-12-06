import assert from "node:assert/strict";
import test from "node:test";
import { Engine } from "../../lib/sim/engine.ts";
import { LEVELS, evaluate, freshMission, type Level } from "../../lib/sim/levels.ts";
import { ACHIEVEMENTS, ACHIEVEMENT_BY_ID, GROUPS, emptyHolds, newlyUnlocked, type AchievementContext } from "./achievements.ts";
import { CHAPTERS, buildCampaign, chapterLocks, chapterOf, followingMission, missionLocks, nextMission } from "./chapters.ts";
import { addDays, dailyLevel, dateKey, hashSeed, makeDaily, mulberry32, setupDaily, streakOf } from "./daily.ts";
import { _resetEvents, countKeys, onEvent, report } from "./events.ts";
import { emptyLive } from "./live.ts";
import { formatDuration, formatTime, levelPar, parFor, rate } from "./ratings.ts";
import { SAVE_KEY, SAVE_VERSION, createStore, emptyMission, emptyStats, freshSave, migrate, readBaseCompleted, type MissionRecord, type StorageLike } from "./store.ts";

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};

const fakeLevel = (id: string, extra: Record<string, unknown> = {}): Level => ({
  id,
  title: id,
  brief: "",
  goal: { type: "orbit", count: 1, seconds: 1 },
  setup: () => {},
  ...extra,
});

// ---------- events ----------
test("events: report is buffered until the first listener, then delivered in order", () => {
  _resetEvents();
  report("a", { id: "x" });
  report("b");
  const seen: string[] = [];
  const off = onEvent((e) => seen.push(e));
  assert.deepEqual(seen, ["a", "b"]);
  report("c");
  assert.deepEqual(seen, ["a", "b", "c"]);
  off();
  report("d");
  assert.deepEqual(seen, ["a", "b", "c"]);
  _resetEvents();
});

test("events: a throwing listener does not stop others or the caller", () => {
  _resetEvents();
  const seen: string[] = [];
  onEvent(() => {
    throw new Error("boom");
  });
  onEvent((e) => seen.push(e));
  assert.doesNotThrow(() => report("ok"));
  assert.deepEqual(seen, ["ok"]);
  _resetEvents();
});

test("events: counter keys include payload ids, lower-cased", () => {
  assert.deepEqual(countKeys("launch", { craft: "Voyager 1" }), ["launch", "launch:voyager-1"]);
  assert.deepEqual(countKeys("x", { id: 5, name: "" }), ["x"]);
  assert.deepEqual(countKeys("time-travel", { to: "heat-death", era: "Late" }), ["time-travel", "time-travel:heat-death", "time-travel:late"]);
  _resetEvents();
  report("", undefined);
  report("x".repeat(60));
  const seen: string[] = [];
  onEvent((e) => seen.push(e));
  assert.deepEqual(seen, []);
  _resetEvents();
});

// ---------- store ----------
test("store: fresh save has the current version and empty sections", () => {
  const s = freshSave(1000);
  assert.equal(s.v, SAVE_VERSION);
  assert.deepEqual(s.missions, {});
  assert.deepEqual(s.stats, emptyStats());
});

test("store: migrate rejects non-saves and newer versions", () => {
  assert.equal(migrate(null), null);
  assert.equal(migrate([]), null);
  assert.equal(migrate({}), null);
  assert.equal(migrate({ v: 0 }), null);
  assert.equal(migrate({ v: SAVE_VERSION + 1 }), null);
  assert.equal(migrate({ v: 1.5 }), null);
});

test("store: migrate clamps garbage and drops unknown or dangerous keys", () => {
  const out = migrate(
    JSON.parse(
      `{"v":1,"missions":{"ok":{"stars":9,"bestTime":-4,"plays":"x","completions":2},"__proto__":{"stars":3},"bad":5},"achievements":{"a":123,"b":"no","c":-1},"stats":{"playSeconds":-5,"spawned":12.7,"maxBodies":"nope"},"counts":{"launch":3,"neg":-2,"nan":null},"daily":{"2026-01-02":{"done":true,"stars":2},"garbage":{"done":true}},"settings":{"welcomeSeen":true}}`,
    ),
  );
  assert.ok(out);
  assert.equal(out.missions.ok?.stars, 3);
  assert.equal(out.missions.ok?.bestTime, null);
  assert.equal(out.missions.ok?.plays, 0);
  assert.equal(out.missions.ok?.completions, 2);
  assert.equal(Object.prototype.hasOwnProperty.call(out.missions, "__proto__"), false);
  assert.equal(out.missions.bad, undefined);
  assert.deepEqual(out.achievements, { a: 123 });
  assert.equal(out.stats.playSeconds, 0);
  assert.equal(out.stats.spawned, 12.7);
  assert.equal(out.stats.maxBodies, 0);
  assert.deepEqual(out.counts, { launch: 3 });
  assert.deepEqual(Object.keys(out.daily), ["2026-01-02"]);
  assert.equal(out.settings.welcomeSeen, true);
});

test("store: export then import round-trips on another store", () => {
  const a = createStore(memory(), () => 5000);
  a.mutate((s) => {
    s.missions["first-light"] = { stars: 3, bestTime: 12.5, bestSpawns: 1, plays: 4, completions: 2, firstAt: 99 };
    s.achievements["first-spawn"] = 777;
    s.stats.spawned = 42;
    s.counts["launch:voyager"] = 2;
  });
  const text = a.exportJSON();
  const mem = memory();
  const b = createStore(mem, () => 6000);
  const result = b.importJSON(text);
  assert.deepEqual(result, { ok: true });
  assert.equal(b.state.missions["first-light"]?.stars, 3);
  assert.equal(b.state.missions["first-light"]?.bestTime, 12.5);
  assert.equal(b.state.achievements["first-spawn"], 777);
  assert.equal(b.state.stats.spawned, 42);
  assert.equal(b.state.counts["launch:voyager"], 2);
  assert.ok(mem.data.get(SAVE_KEY)?.includes("first-light"), "import is persisted immediately");
});

test("store: import reports readable errors and leaves the save alone", () => {
  const s = createStore(memory());
  s.mutate((x) => {
    x.stats.spawned = 7;
  });
  const bad = s.importJSON("{not json");
  assert.equal(bad.ok, false);
  const wrong = s.importJSON('{"hello":1}');
  assert.equal(wrong.ok, false);
  const newer = s.importJSON(`{"v":${SAVE_VERSION + 3}}`);
  assert.equal(newer.ok, false);
  if (!newer.ok) assert.match(newer.error, /newer/);
  assert.equal(s.state.stats.spawned, 7);
});

test("store: reset wipes progress but keeps welcomeSeen, and persists", () => {
  const mem = memory();
  const s = createStore(mem);
  s.mutate((x) => {
    x.settings.welcomeSeen = true;
    x.achievements.a = 1;
    x.stats.spawned = 3;
  });
  s.reset();
  assert.deepEqual(s.state.achievements, {});
  assert.equal(s.state.stats.spawned, 0);
  assert.equal(s.state.settings.welcomeSeen, true);
  assert.equal(s.state.settings.baseImported, true);
  const reloaded = createStore(mem);
  assert.equal(reloaded.state.stats.spawned, 0);
});

test("store: survives corrupt storage and a storage that throws", () => {
  const mem = memory();
  mem.data.set(SAVE_KEY, "{{{{");
  assert.doesNotThrow(() => createStore(mem));
  const throwing: StorageLike = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {},
  };
  const s = createStore(throwing);
  s.mutate((x) => {
    x.stats.spawned = 1;
  });
  assert.doesNotThrow(() => s.flush());
  assert.equal(s.state.stats.spawned, 1);
  assert.doesNotThrow(() => createStore(null));
});

test("store: subscribers get a fresh snapshot on commit and can unsubscribe", () => {
  const s = createStore(null);
  let calls = 0;
  const off = s.subscribe(() => calls++);
  const before = s.snapshot;
  s.mutate((x) => {
    x.stats.spawned = 9;
  });
  s.commit();
  assert.equal(calls, 1);
  assert.notEqual(s.snapshot, before);
  assert.equal(s.snapshot.stats.spawned, 9);
  off();
  s.commit();
  assert.equal(calls, 1);
});

test("store: mission, daily and discovery snapshots remain stable between commits", () => {
  const s = createStore(null);
  s.mutate((x) => {
    x.missions.a = { ...emptyMission(), plays: 1 };
    x.daily["2026-12-06"] = { done: false, stars: 0, bestTime: null, plays: 1 };
    x.achievements.a = 10;
    x.counts.launch = 1;
  });
  s.commit();
  const previous = s.snapshot;
  s.mutate((x) => {
    x.missions.a!.stars = 3;
    x.daily["2026-12-06"]!.done = true;
    x.achievements.b = 20;
    x.counts.launch = 2;
  });
  s.commit();
  assert.notEqual(s.snapshot.missions, previous.missions);
  assert.equal(previous.missions.a!.stars, 0);
  assert.equal(previous.daily["2026-12-06"]!.done, false);
  assert.equal(previous.achievements.b, undefined);
  assert.equal(previous.counts.launch, 1);
  assert.equal(s.snapshot.missions.a!.stars, 3);
  s.flush();
});

test("store: base mission sync marks missions as one star once", () => {
  const s = createStore(null);
  assert.equal(s.syncBase(["first-light", "pile-up", "__proto__"]), 2);
  assert.equal(s.syncBase(["first-light"]), 0);
  assert.equal(s.state.missions["first-light"]?.stars, 1);
  s.state.missions["pile-up"]!.stars = 3;
  assert.equal(s.syncBase(["pile-up"]), 0);
  assert.equal(s.state.missions["pile-up"]?.stars, 3);
  const mem = memory();
  mem.data.set("apsis-missions-v1", '["a","b",3]');
  assert.deepEqual(readBaseCompleted(mem), ["a", "b"]);
  mem.data.set("apsis-missions-v1", "oops");
  assert.deepEqual(readBaseCompleted(mem), []);
});

// ---------- ratings ----------
test("ratings: stars are 1 + fast + efficient", () => {
  const par = { time: 30, spawns: 3 };
  assert.deepEqual(rate(par, 20, 2), { stars: 3, fast: true, efficient: true });
  assert.equal(rate(par, 30, 3).stars, 3);
  assert.equal(rate(par, 31, 2).stars, 2);
  assert.equal(rate(par, 20, 4).stars, 2);
  assert.equal(rate(par, 99, 99).stars, 1);
});

test("ratings: par is sane for every base level and honours overrides", () => {
  for (const level of LEVELS) {
    const par = levelPar(level, { rocks: 0 });
    assert.ok(par.time >= 10 && Number.isFinite(par.time), level.id);
    assert.ok(par.spawns >= 1, level.id);
  }
  assert.ok(parFor({ type: "orbit", count: 6, seconds: 20 }, { rocks: 4 }).spawns < parFor({ type: "orbit", count: 6, seconds: 20 }, { rocks: 0 }).spawns);
  assert.deepEqual(levelPar(fakeLevel("x", { par: { time: 77, spawns: 0 } })), { time: 77, spawns: 0 });
  assert.equal(levelPar(fakeLevel("x", { par: { time: -5 } })).time, parFor({ type: "orbit", count: 1, seconds: 1 }).time);
  assert.deepEqual(parFor(undefined), { time: 90, spawns: 6 });
});

test("ratings: time formatting", () => {
  assert.equal(formatTime(null), "-");
  assert.equal(formatTime(65.4), "1:05");
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatDuration(59), "59s");
  assert.equal(formatDuration(125), "2m 5s");
  assert.equal(formatDuration(3700), "1h 1m");
});

// ---------- chapters ----------
test("chapters: all twelve base missions are placed, none in a wrong chapter", () => {
  const map = buildCampaign(LEVELS);
  assert.equal(map.all.length, LEVELS.length);
  const ids = new Map(map.all.map((m) => [m.level.id, m.chapter]));
  assert.equal(ids.get("first-light"), "basics");
  assert.equal(ids.get("make-a-supernova"), "stars");
  assert.equal(ids.get("belt-builder"), "solar");
  assert.equal(ids.get("feed-the-void"), "challenges");
  assert.deepEqual(
    map.chapters.map((c) => c.def.id),
    ["basics", "stars", "solar", "challenges"],
    "empty chapters are hidden",
  );
});

test("chapters: explicit chapter, id prefix, keywords, then challenges", () => {
  assert.equal(chapterOf(fakeLevel("x:y", { chapter: "galaxy" })), "galaxy");
  assert.equal(chapterOf(fakeLevel("x:y", { chapter: "nonsense" })), "challenges");
  assert.equal(chapterOf(fakeLevel("galaxy:merge-the-clouds")), "galaxy");
  assert.equal(chapterOf(fakeLevel("relativity:twin")), "relativity");
  assert.equal(chapterOf(fakeLevel("craft-1", { title: "Launch Voyager" })), "craft");
  assert.equal(chapterOf(fakeLevel("zzz", { title: "Time dilation lab" })), "relativity");
  assert.equal(chapterOf(fakeLevel("zzz", { title: "Heat death" })), "universe");
  assert.equal(chapterOf(fakeLevel("mystery", { title: "Mystery" })), "challenges");
});

test("chapters: works with zero levels and dedupes repeated ids", () => {
  const empty = buildCampaign([], []);
  assert.equal(empty.all.length, 0);
  assert.equal(empty.chapters.length, 0);
  assert.equal(nextMission(empty, {}), null);
  const dup = buildCampaign(LEVELS, LEVELS, [fakeLevel("first-light")]);
  assert.equal(dup.all.length, LEVELS.length);
});

test("chapters: missions unlock in order; three tries also unlock the next", () => {
  const map = buildCampaign(LEVELS);
  const records: Record<string, MissionRecord> = {};
  let locks = missionLocks(map, records);
  assert.equal(locks.get("first-light")?.unlocked, true);
  assert.equal(locks.get("pile-up")?.unlocked, false);
  assert.match(locks.get("pile-up")?.reason ?? "", /First Light/);
  records["first-light"] = { ...emptyMission(), stars: 1 };
  locks = missionLocks(map, records);
  assert.equal(locks.get("pile-up")?.unlocked, true);
  records["first-light"] = { ...emptyMission(), plays: 3 };
  locks = missionLocks(map, records);
  assert.equal(locks.get("pile-up")?.unlocked, true, "skipping a hard mission after 3 plays");
  assert.equal(locks.get("great-escape")?.unlocked, false);
});

test("chapters: next chapter opens after 60% of the previous one", () => {
  const map = buildCampaign(LEVELS);
  const basics = map.chapters[0]!.missions;
  assert.equal(basics.length, 5);
  const records: Record<string, MissionRecord> = {};
  assert.equal(chapterLocks(map, records).get("stars")?.unlocked, false);
  for (const m of basics.slice(0, 2)) records[m.level.id] = { ...emptyMission(), stars: 1 };
  assert.equal(chapterLocks(map, records).get("stars")?.unlocked, false, "2 of 5 is not enough");
  assert.match(chapterLocks(map, records).get("stars")?.reason ?? "", /1 more mission/);
  records[basics[2]!.level.id] = { ...emptyMission(), stars: 2 };
  const locks = chapterLocks(map, records);
  assert.equal(locks.get("stars")?.unlocked, true, "3 of 5 opens it");
  assert.equal(locks.get("solar")?.unlocked, false);
  assert.equal(locks.get("basics")?.stars, 4);
  assert.equal(locks.get("basics")?.maxStars, 15);
});

test("chapters: next and following mission follow campaign order", () => {
  const map = buildCampaign(LEVELS);
  assert.equal(nextMission(map, {})?.level.id, "first-light");
  const records: Record<string, MissionRecord> = { "first-light": { ...emptyMission(), stars: 1 } };
  assert.equal(nextMission(map, records)?.level.id, "pile-up");
  assert.equal(followingMission(map, records, "first-light")?.level.id, "pile-up");
  assert.equal(followingMission(map, {}, "first-light"), null, "locked next mission is not offered");
  assert.equal(followingMission(map, records, "nope"), null);
});

test("chapters: scales to many levels from many modules", () => {
  const many: Level[] = [];
  for (const prefix of ["galaxy", "universe", "relativity", "craft", "solar", "stars", "orbmech"]) for (let i = 0; i < 8; i++) many.push(fakeLevel(`${prefix}:l${i}`));
  const map = buildCampaign(LEVELS, many);
  assert.equal(map.all.length, LEVELS.length + 56);
  assert.equal(map.chapters.length, CHAPTERS.length);
  assert.deepEqual(map.chapters.map((c) => c.def.id), CHAPTERS.map((c) => c.id));
  const orders = map.all.map((m) => m.order);
  assert.deepEqual(orders, orders.map((_, i) => i));
});

// ---------- achievements ----------
const ctx = (over: Partial<AchievementContext> = {}): AchievementContext => ({
  stats: emptyStats(),
  counts: {},
  live: emptyLive(),
  holds: emptyHolds(),
  collisionsRecent: 0,
  missions: { completed: 0, stars: 0, threeStars: 0, maxPlays: 0, done: {} },
  chaptersDone: {},
  streak: { current: 0, best: 0 },
  unlockedCount: 0,
  ...over,
});

test("achievements: at least 40, unique ids and titles, valid groups and targets", () => {
  assert.ok(ACHIEVEMENTS.length >= 40, `have ${ACHIEVEMENTS.length}`);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.title)).size, ACHIEVEMENTS.length);
  assert.equal(ACHIEVEMENT_BY_ID.size, ACHIEVEMENTS.length);
  for (const a of ACHIEVEMENTS) {
    assert.ok(GROUPS.includes(a.group), a.id);
    assert.ok(a.target > 0, a.id);
    assert.ok(a.desc.length > 10 && a.title.length > 2, a.id);
    assert.equal(a.value(ctx()) >= a.target, false, `${a.id} must not unlock on an empty save`);
  }
});

test("achievements: an empty context unlocks nothing", () => {
  assert.deepEqual(newlyUnlocked(ctx(), {}), []);
});

test("achievements: stat thresholds unlock and are not repeated", () => {
  const stats = { ...emptyStats(), spawned: 30, collisions: 12 };
  const first = newlyUnlocked(ctx({ stats }), {});
  assert.deepEqual(first.sort(), ["collisions-10", "first-collision", "first-spawn", "spawn-25"].sort());
  const done = Object.fromEntries(first.map((id) => [id, 1]));
  assert.deepEqual(newlyUnlocked(ctx({ stats }), done), []);
});

test("achievements: sandbox, star and mission conditions", () => {
  const live = { ...emptyLive(), escapeDist: 900, stars: 9, topRockMass: 6000, asteroidBelts: 1, kuiperBelts: 1 };
  const holds = { ...emptyHolds(), bound1: 9, bound3: 11, bound5: 3, binary: 12 };
  const got = new Set(
    newlyUnlocked(
      ctx({
        live,
        holds,
        collisionsRecent: 10,
        stats: { ...emptyStats(), supernovae: 5, holes: 1, neutrons: 1, novae: 1 },
        counts: { "stage:giant": 1 },
        missions: { completed: 5, stars: 11, threeStars: 1, maxPlays: 3, done: {} },
        chaptersDone: { basics: true },
      }),
      {},
    ),
  );
  for (const id of [
    "escape-velocity",
    "cluster-founder",
    "heavyweight",
    "two-belts",
    "first-orbit",
    "orbit-3",
    "binary-star",
    "kessler",
    "first-supernova",
    "supernova-5",
    "make-black-hole",
    "neutron-born",
    "first-nova",
    "red-giant",
    "mission-1",
    "mission-5",
    "stars-10",
    "three-stars",
    "replay",
    "chapter-basics",
  ]) {
    assert.ok(got.has(id), `${id} should unlock`);
  }
  assert.ok(!got.has("orbit-5"), "5 bound for 3s is not enough");
  assert.ok(!got.has("mission-12"));
  assert.ok(!got.has("chapter-stars"));
});

test("achievements: external events from other modules", () => {
  const counts = {
    launch: 2,
    "launch:voyager-1": 1,
    "find:sun": 1,
    "merge-galaxies": 1,
    "time-travel:heat-death": 1,
    relativity: 1,
    "scene-open:a": 1,
    "scene-open:b": 1,
    "scene-open:c": 1,
    "save-export": 1,
  };
  const got = new Set(newlyUnlocked(ctx({ counts }), {}));
  for (const id of ["liftoff", "grand-tour", "find-sun", "merge-galaxies", "heat-death", "time-dilation", "explorer-3", "save-export"]) assert.ok(got.has(id), id);
  assert.ok(!got.has("bookworm"));
  const two = new Set(newlyUnlocked(ctx({ counts: { "scene-open:a": 4, "scene-open:b": 1 } }), {}));
  assert.ok(!two.has("explorer-3"), "distinct scenes, not repeats");
});

test("achievements: daily streaks and trophy hunter cascade in one pass", () => {
  const got = new Set(newlyUnlocked(ctx({ streak: { current: 3, best: 3 } }), {}));
  assert.ok(got.has("daily-1") && got.has("daily-3") && !got.has("daily-7"));
  const already = Object.fromEntries(ACHIEVEMENTS.slice(0, 19).map((a) => [a.id, 1]));
  const ids = newlyUnlocked(ctx({ stats: { ...emptyStats(), playSeconds: 4000, sessions: 9 } }), already);
  assert.ok(ids.includes("trophy-hunter"), "20th unlock triggers Trophy Hunter");
});

// ---------- daily ----------
test("daily: rng is deterministic and spread out", () => {
  const a = mulberry32(5);
  const b = mulberry32(5);
  for (let i = 0; i < 20; i++) assert.equal(a(), b());
  const r = mulberry32(1);
  for (let i = 0; i < 100; i++) {
    const v = r();
    assert.ok(v >= 0 && v < 1);
  }
  assert.notEqual(hashSeed("a"), hashSeed("b"));
});

test("daily: date keys and day arithmetic", () => {
  assert.equal(dateKey(new Date(2026, 10, 30)), "2026-11-30");
  assert.equal(dateKey(new Date(2026, 0, 5)), "2026-01-05");
  assert.equal(addDays("2026-11-30", 1), "2026-12-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("daily: same day gives the same challenge, other days differ", () => {
  const a = makeDaily("2026-11-30");
  const b = makeDaily("2026-11-30");
  assert.deepEqual(a, b);
  const titles = new Set<string>();
  const goals = new Set<string>();
  let key = "2026-01-01";
  for (let i = 0; i < 90; i++) {
    const d = makeDaily(key);
    titles.add(d.title);
    goals.add(d.goal.type);
    key = addDays(key, 1);
  }
  assert.ok(titles.size >= 40, `titles ${titles.size}`);
  assert.ok(goals.size >= 4, `goal types ${[...goals]}`);
});

test("daily: every generated challenge builds, fits the field and is not already solved", () => {
  let key = "2026-01-01";
  for (let i = 0; i < 120; i++) {
    const spec = makeDaily(key);
    const level = dailyLevel(spec);
    assert.equal(level.id, `campaign:daily-${key}`);
    const engine = new Engine();
    setupDaily(engine, spec);
    assert.ok(engine.bodies.length >= 3 && engine.bodies.length <= 7, `${key}: ${engine.bodies.length} bodies`);
    assert.equal(engine.bodies.filter((b) => b.kind === "star").length, 1);
    assert.ok(spec.planets.every((p, j, arr) => j === 0 || p.r > arr[j - 1]!.r + 40), `${key}: planets spaced`);
    const state = freshMission();
    for (let f = 0; f < 120; f++) {
      engine.frame(1 / 60, 1, spec.epoch);
      evaluate(engine, level, state, 1 / 60);
    }
    assert.equal(state.done, false, `${key} (${spec.goal.type}) must not be solved at the start`);
    if (spec.goal.type === "orbit") {
      assert.ok(spec.goal.count > spec.planets.length, `${key}: needs at least one addition`);
      assert.ok(spec.goal.count <= 7);
    }
    key = addDays(key, 1);
  }
});

test("daily: the brief matches the goal numbers", () => {
  let key = "2026-02-01";
  for (let i = 0; i < 60; i++) {
    const { goal, brief } = makeDaily(key);
    if (goal.type === "orbit") assert.ok(brief.includes(`${goal.count} bodies`) && brief.includes(`${goal.seconds} seconds`));
    if (goal.type === "mass") assert.ok(brief.includes(String(goal.mass)));
    if (goal.type === "escape") assert.ok(brief.includes(String(goal.distance)));
    if (goal.type === "binary") assert.ok(brief.includes(`${goal.seconds} seconds`));
    key = addDays(key, 1);
  }
});

test("daily: streak counts consecutive days and survives until a whole day is missed", () => {
  const d = (...days: string[]) => Object.fromEntries(days.map((k) => [k, { done: true, stars: 1, bestTime: 1, plays: 1 }]));
  assert.deepEqual(streakOf({}, "2026-11-30"), { current: 0, best: 0 });
  assert.deepEqual(streakOf(d("2026-11-30"), "2026-11-30"), { current: 1, best: 1 });
  assert.equal(streakOf(d("2026-11-28", "2026-11-29"), "2026-11-30").current, 2, "today not done yet, streak alive");
  assert.equal(streakOf(d("2026-11-27", "2026-11-28"), "2026-11-30").current, 0, "a missed day breaks it");
  const mixed = streakOf(d("2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-29", "2026-11-30"), "2026-11-30");
  assert.deepEqual(mixed, { current: 2, best: 4 });
  const notDone = { "2026-11-30": { done: false, stars: 0, bestTime: null, plays: 2 } };
  assert.equal(streakOf(notDone, "2026-11-30").current, 0);
});
