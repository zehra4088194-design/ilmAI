import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { CODEX_ENTRIES, CATEGORY_ORDER } from "./entries.ts";
import { buildCatalog, categoriesOf, isEntryUnlocked, parseDate, progressByCategory, shareText } from "./catalog.ts";
import * as ev from "./events.ts";
import { buildIndex, editDistance, search } from "./search.ts";
import { generateQuiz, mulberry } from "./quiz.ts";
import { isBound, scan } from "./detect.ts";
import { SPECTRAL, CLASS_ORDER } from "../../lib/sim/stars.ts";
import { PRESETS } from "../../lib/sim/constants.ts";
import { Engine } from "../../lib/sim/engine.ts";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
let store = mem();
beforeEach(() => {
  store = mem();
  ev.__resetForTests(store);
});

test("entries: unique ids, prefixed, non-empty, known categories", () => {
  const ids = new Set<string>();
  for (const e of CODEX_ENTRIES) {
    assert.ok(e.id.startsWith("codex:"), e.id);
    assert.ok(!ids.has(e.id), `dup ${e.id}`);
    ids.add(e.id);
    assert.ok(e.title && e.body.length > 30, e.id);
    assert.ok(CATEGORY_ORDER.includes(e.category), `${e.id} ${e.category}`);
    assert.ok((e.facts?.length ?? 0) >= 2, e.id);
  }
  assert.ok(CODEX_ENTRIES.length >= 70);
  for (const e of CODEX_ENTRIES) for (const v of e.via ?? []) assert.ok(ids.has(v) || v === "codex:start", `${e.id} via ${v}`);
});

test("entries cover every spectral class and every base preset concept", () => {
  const ids = new Set(CODEX_ENTRIES.map((e) => e.id));
  for (const c of CLASS_ORDER) assert.ok(ids.has(`codex:class-${c}`));
  for (const c of CLASS_ORDER) assert.ok(CODEX_ENTRIES.find((e) => e.id === `codex:class-${c}`)!.facts!.some((f) => f.includes(SPECTRAL[c].temp)));
  for (const id of ["protostar", "main-sequence", "red-giant", "red-supergiant", "planetary-nebula", "white-dwarf", "supernova", "neutron-star", "black-hole", "brown-dwarf", "comet", "asteroid", "moon", "rocky-planet", "ocean-world", "gas-giant", "ice-giant", "dwarf-planet", "asteroid-belt", "kuiper-belt", "binary-star", "triple-star", "star-cluster"]) {
    assert.ok(ids.has(`codex:${id}`), id);
  }
});

test("every spawnable preset maps to a codex entry through scan()", () => {
  const ids = new Set(CODEX_ENTRIES.map((e) => e.id));
  for (const p of PRESETS) {
    if (p.system || p.belt) continue;
    const found = scan({
      bodies: [{ x: 0, y: 0, vx: 0, vy: 0, mass: p.mass, form: p.form ?? (p.kind === "star" ? "ms" : "rock"), cls: p.cls ?? "G", planet: p.planet ?? null }],
      belts: [],
      stats: { supernova: 0, nova: 0, hole: 0 },
    });
    assert.ok(found.length > 0, p.id);
    for (const f of found) assert.ok(ids.has(f), `${p.id} -> ${f}`);
  }
});

test("scan: belts, stats, systems from a real engine", () => {
  const e = new Engine();
  e.spawnSystem("binary", 0, 0, 0, 0);
  e.spawnBelt("asteroid", 300, 0);
  const found = scan(e as never);
  assert.ok(found.includes("codex:binary-star"));
  assert.ok(found.includes("codex:asteroid-belt"));
  assert.ok(found.includes("codex:orbit"));
  const c = new Engine();
  c.spawnSystem("cluster", 0, 0, 0, 0);
  assert.ok(scan(c as never).includes("codex:star-cluster"));
  const t = new Engine();
  t.spawnSystem("triple", 0, 0, 0, 0);
  assert.ok(scan(t as never).includes("codex:triple-star"));
  const s = { bodies: [], belts: [], stats: { supernova: 1, nova: 1, hole: 1 } };
  const r = scan(s);
  for (const id of ["codex:supernova", "codex:planetary-nebula", "codex:black-hole"]) assert.ok(r.includes(id));
});

test("isBound: fast fly-by is not bound, slow pair is", () => {
  assert.equal(isBound(0, 0, 0, 0, 18000, 200, 0, 0, 0, 100, 900), true);
  assert.equal(isBound(0, 0, 0, 0, 18000, 200, 0, 0, 2000, 100, 900), false);
  assert.equal(isBound(0, 0, 0, 0, 18000, 2000, 0, 0, 0, 100, 900), false);
});

test("store: discover persists, dedupes, notifies and survives reload", () => {
  let calls = 0;
  ev.subscribe(() => calls++);
  assert.equal(ev.discover("codex:comet"), true);
  assert.equal(ev.discover("codex:comet"), false);
  assert.equal(ev.discoverMany(["codex:comet", "codex:moon", "codex:moon"]), 1);
  assert.equal(calls, 2);
  ev.__resetForTests(store);
  assert.ok("codex:comet" in ev.getState().unlocked);
  assert.deepEqual(ev.getState().fresh.sort(), ["codex:comet", "codex:moon"]);
  ev.markSeen("codex:comet");
  assert.deepEqual(ev.getState().fresh, ["codex:moon"]);
});

test("store: corrupt storage is ignored, missing storage still works", () => {
  store.setItem(ev.STORAGE_KEY, "{not json");
  ev.__resetForTests(store);
  assert.deepEqual(ev.getState().unlocked, {});
  ev.__resetForTests(null);
  assert.equal(ev.discover("codex:x"), true);
});

test("store: malformed fields cannot unlock entries or produce impossible quiz scores", () => {
  store.setItem(ev.STORAGE_KEY, '{"unlocked":{"codex:moon":"yesterday","codex:comet":123,"__proto__":99},"favourites":["codex:comet","codex:comet",null],"fresh":["codex:moon","codex:comet","codex:comet"],"quizBest":999,"quizPlayed":-2}');
  ev.__resetForTests(store);
  const state = ev.getState();
  assert.deepEqual(state.unlocked, { "codex:comet": 123 });
  assert.deepEqual(state.favourites, ["codex:comet"]);
  assert.deepEqual(state.fresh, ["codex:comet"]);
  assert.equal(state.quizBest, 10);
  assert.equal(state.quizPlayed, 0);
  assert.equal(ev.discoverMany(["", "__proto__", null as never]), 0);
  assert.equal(ev.discoverMany({} as never), 0);
  ev.recordQuiz(Infinity);
  assert.equal(ev.getState().quizPlayed, 0);
});

test("store: blocked storage retains discover, favourite and reset state in memory", () => {
  ev.__resetForTests({ getItem() { throw Error("blocked"); }, setItem() { throw Error("blocked"); }, removeItem() {} });
  assert.equal(ev.discover("codex:moon"), true);
  ev.toggleFavourite("codex:moon");
  ev.recordQuiz(7);
  ev.resetProgress();
  assert.deepEqual(ev.getState().unlocked, {});
  assert.deepEqual(ev.getState().favourites, ["codex:moon"]);
  assert.equal(ev.getState().quizBest, 7);
});

test("unlock rules: native locked, foreign open unless lockable, via, revealAll", () => {
  const cat = buildCatalog([
    ...CODEX_ENTRIES,
    { id: "solar:jupiter", title: "Jupiter", category: "Planets", body: "Big planet with many moons and storms." },
    { id: "gal:m31", title: "Andromeda", category: "Galaxies", body: "Nearest large galaxy to the Milky Way." },
  ]);
  const get = (id: string) => cat.find((c) => c.item.id === id)!;
  assert.equal(isEntryUnlocked(get("codex:comet"), ev.getState()), false);
  assert.equal(isEntryUnlocked(get("solar:jupiter"), ev.getState()), true);
  ev.declareLockable(["gal:m31"]);
  assert.equal(isEntryUnlocked(get("gal:m31"), ev.getState()), false);
  ev.discover("gal:m31");
  assert.equal(isEntryUnlocked(get("gal:m31"), ev.getState()), true);
  assert.equal(isEntryUnlocked(get("codex:halleys-comet"), ev.getState()), false);
  ev.discover("codex:comet");
  assert.equal(isEntryUnlocked(get("codex:halleys-comet"), ev.getState()), true);
  assert.equal(isEntryUnlocked(get("codex:nova"), ev.getState()), false);
  ev.setRevealAll(true);
  assert.equal(isEntryUnlocked(get("codex:nova"), ev.getState()), true);
  ev.resetProgress();
  assert.equal(ev.getState().revealAll, true);
  assert.deepEqual(ev.getState().unlocked, {});
});

test("progress per category counts correctly; works with zero other modules", () => {
  const cat = buildCatalog(CODEX_ENTRIES);
  const p0 = progressByCategory(cat, ev.getState());
  assert.equal(p0.all.total, cat.length);
  assert.ok(p0.all.unlocked >= 0 && p0.all.unlocked < cat.length);
  ev.discover("codex:nova");
  const p1 = progressByCategory(cat, ev.getState());
  assert.equal(p1.all.unlocked, p0.all.unlocked + 1);
  assert.equal(p1.byCategory.get("Life cycle")!.unlocked, p0.byCategory.get("Life cycle")!.unlocked + 1);
  assert.deepEqual(categoriesOf(buildCatalog([])), []);
  const empty = progressByCategory([], ev.getState());
  assert.equal(empty.all.total, 0);
});

test("catalog de-duplicates ids and ignores junk", () => {
  const cat = buildCatalog([CODEX_ENTRIES[0]!, CODEX_ENTRIES[0]!, null as never, { id: "x:1", title: "A", category: "Zed", body: "b" }, { id: "x:2", title: "B", category: "Alpha", body: "b" }]);
  assert.equal(cat.length, 3);
  assert.deepEqual(categoriesOf(cat).slice(-2), ["Alpha", "Zed"].filter((c) => c !== "Stars"));
});

test("date parsing from facts and field", () => {
  const d = parseDate({ id: "a", title: "A", category: "c", body: "b", facts: ["Mass: 1", "Launched: 1957-10-04 by the USSR"] })!;
  assert.equal(d.year, 1957);
  assert.equal(d.text, "4 Oct 1957");
  assert.ok(d.value > 1957.7 && d.value < 1957.8);
  assert.equal(parseDate({ id: "a", title: "A", category: "c", body: "b", date: "2001-03" })!.text, "Mar 2001");
  assert.equal(parseDate({ id: "a", title: "A", category: "c", body: "b", facts: ["Mass: 1"] }), null);
  const sputnik = buildCatalog(CODEX_ENTRIES).find((c) => c.item.id === "codex:sputnik-1")!;
  assert.equal(sputnik.date!.year, 1957);
  const dated = buildCatalog(CODEX_ENTRIES).filter((c) => c.date && c.date.year >= 1957);
  assert.ok(dated.length >= 20);
});

test("fuzzy search: typos, prefix, category, AND of words, no results", () => {
  const idx = buildIndex(buildCatalog(CODEX_ENTRIES));
  const top = (q: string) => search(idx, q)[0]?.item.id;
  assert.equal(top("black hole"), "codex:black-hole");
  assert.equal(top("blak hole"), "codex:black-hole");
  assert.equal(top("neutrn"), "codex:neutron-star");
  assert.equal(top("voyger 1"), "codex:voyager-1");
  assert.equal(top("sputnk"), "codex:sputnik-1");
  assert.equal(top("jwst"), "codex:jwst");
  assert.equal(top("hubble"), "codex:hubble");
  assert.ok(search(idx, "kuiper").slice(0, 2).some((c) => c.item.id === "codex:kuiper-belt"));
  assert.equal(search(idx, "zzzzqqq").length, 0);
  assert.equal(search(idx, "").length, idx.length);
  assert.ok(search(idx, "missions").length >= 10);
  assert.equal(editDistance("kitten", "sitting", 5), 3);
  assert.equal(editDistance("ab", "ba", 1), 1);
});

test("quiz: 10 valid questions, one correct option, no duplicate entries", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const qs = generateQuiz(CODEX_ENTRIES, mulberry(seed), 10, 2026);
    assert.equal(qs.length, 10, `seed ${seed}`);
    const seen = new Set<string>();
    for (const q of qs) {
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4, q.id);
      assert.ok(q.answer >= 0 && q.answer < 4);
      assert.ok(!seen.has(q.entryId));
      seen.add(q.entryId);
      if (q.kind === "clue") {
        const e = CODEX_ENTRIES.find((x) => x.id === q.entryId)!;
        assert.equal(q.options[q.answer], e.title);
        assert.ok(q.clue && e.facts!.includes(q.clue));
      }
      if (q.kind === "year") assert.ok(q.options.every((o) => Number(o) <= 2026));
    }
  }
});

test("quiz: deterministic with a seed, empty on tiny pools", () => {
  const a = generateQuiz(CODEX_ENTRIES, mulberry(7));
  const b = generateQuiz(CODEX_ENTRIES, mulberry(7));
  assert.deepEqual(a, b);
  assert.deepEqual(generateQuiz(CODEX_ENTRIES.slice(0, 3), mulberry(1)), []);
  const small = generateQuiz(CODEX_ENTRIES.slice(0, 8), mulberry(2));
  assert.ok(small.length > 0 && small.length <= 8);
});

test("share text includes title, body and facts", () => {
  const t = shareText(CODEX_ENTRIES.find((e) => e.id === "codex:black-hole")!);
  assert.match(t, /^Black hole\nRemnants/);
  assert.match(t, /• Horizon size/);
  assert.match(t, /Apsis Codex$/);
});
