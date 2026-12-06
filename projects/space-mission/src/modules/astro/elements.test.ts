import { test } from "node:test";
import assert from "node:assert/strict";
import { ELEMENTS, ORIGINS, originCounts, type Origin } from "./elements.ts";
import * as M from "./missions.ts";

test("118 elements, unique symbols, valid origins and unique grid cells", () => {
  assert.equal(ELEMENTS.length, 118);
  assert.equal(new Set(ELEMENTS.map((e) => e.sym)).size, 118);
  const cells = new Set<string>();
  for (const e of ELEMENTS) { assert.ok(e.origin in ORIGINS); const k = `${e.period}:${e.group}`; assert.ok(!cells.has(k), `collision ${e.sym} ${k}`); cells.add(k); }
});
test("known origins", () => {
  const o = (s: string) => ELEMENTS.find((e) => e.sym === s)!.origin;
  const checks: Record<string, Origin> = { H: "bigbang", He: "bigbang", Li: "cosmic", C: "agb", O: "ccsn", Fe: "snia", Au: "nsm", Eu: "nsm", Ba: "agb", Pb: "agb", Tc: "synth", U: "nsm", Og: "synth" };
  for (const [s, v] of Object.entries(checks)) assert.equal(o(s), v, s);
  assert.equal(ELEMENTS[25].sym, "Fe"); assert.equal(ELEMENTS[78].sym, "Au"); assert.equal(ELEMENTS[91].sym, "U");
});
test("layout: period/group of anchor elements", () => {
  const e = (s: string) => ELEMENTS.find((x) => x.sym === s)!;
  assert.deepEqual([e("H").period, e("H").group], [1, 1]);
  assert.deepEqual([e("He").period, e("He").group], [1, 18]);
  assert.deepEqual([e("Fe").period, e("Fe").group], [4, 8]);
  assert.deepEqual([e("Au").period, e("Au").group], [6, 11]);
  assert.deepEqual([e("La").period, e("La").group], [9, 3]);
  assert.deepEqual([e("U").period, e("U").group], [10, 6]);
  assert.deepEqual([e("Og").period, e("Og").group], [7, 18]);
  assert.deepEqual([e("Lu").period, e("Lu").group], [6, 3]);
});
test("counts sum to 118", () => {
  assert.equal(Object.values(originCounts()).reduce((a, b) => a + b, 0), 118);
});
test("missions: HR walk needs every phase and a light star", () => {
  assert.ok(!M.hrWalkComplete(["ms", "rgb"], 1));
  assert.ok(M.hrWalkComplete(["ms", "rgb", "hb", "agb", "wd", "pn"], 1));
  assert.ok(!M.hrWalkComplete(["ms", "rgb", "hb", "agb", "wd"], 15));
});
test("missions: make iron needs >=10 Msun and all six stages", () => {
  assert.ok(!M.ironComplete(5, 6));
  assert.ok(!M.ironComplete(25, 5));
  assert.ok(M.ironComplete(25, 6));
});
test("missions: Chandrasekhar", () => {
  assert.ok(!M.chandraComplete(1.2, false));
  assert.ok(M.chandraComplete(1.4, true));
  assert.ok(!M.chandraComplete(1.2, true));
});
test("flare game is deterministic and probabilities respect class", () => {
  const a = M.generateRegions(7), b = M.generateRegions(7);
  assert.deepEqual(a, b);
  assert.equal(a.length, 5);
  assert.notDeepEqual(M.generateRegions(8), a);
  assert.ok(M.flareProbability("beta-gamma-delta", 400, "M") > M.flareProbability("alpha", 400, "M"));
  assert.ok(M.flareProbability("beta", 400, "C") > M.flareProbability("beta", 400, "M"));
  assert.ok(M.scoreGuess("C", "none") && !M.scoreGuess("M", "C") && M.scoreGuess("X", "X"));
});
test("flare outcomes follow climatology over many seeds", () => {
  let x = 0, n = 0;
  for (let s = 1; s <= 400; s++) for (const r of M.generateRegions(s)) { n++; if (r.outcome === "X") x++; }
  assert.ok(x / n < 0.12, `X fraction ${x / n}`);
});
test("evaluate", () => {
  const s = M.initialMissionState();
  assert.ok(!Object.values(M.evaluateMissions(s)).some(Boolean));
  s.flareCorrect = 3; s.flareAnswered = 5;
  assert.ok(M.evaluateMissions(s)["astro:predict-flare"]);
});
