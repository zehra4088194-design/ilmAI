import test from "node:test";
import assert from "node:assert/strict";
import {
  keplerA,
  keplerPeriodDays,
  habitableZone,
  hzStatus,
  insolation,
  equilibriumTempK,
  rocheLimit,
  tidalLockYears,
  planetLockYears,
  nearestResonance,
  snowLineAU,
  estimateRadiusEarth,
  classifyPlanet,
  isHotJupiter,
  hillRadius,
  densityGcc,
  luminosity,
  M_EARTH_KG,
  R_EARTH_KM,
  AU_KM,
} from "./physics.ts";
import { habitability, fluxFactor, sizeFactor } from "./habitability.ts";
import { drake, DRAKE_PRESETS, drakeMonteCarlo } from "./drake.ts";
import { SYSTEMS, planetA, orbitedMass, systemLum, systemById } from "./data/systems.ts";
import { STARS, NEBULAE } from "./data/stars.ts";
import { PHENOMENA } from "./data/phenomena.ts";
import { createRoche, stepRoche, metrics, rocheDistance, moonMassRatio, nudgeInward } from "./roche-sim.ts";
import { runMigration, defaultDisc, gapParameter, MJ, stepMig, createMig, sigma, R_INNER } from "./disc-sim.ts";

const near = (a: number, b: number, pct: number, msg?: string) => assert.ok(Math.abs(a - b) / Math.abs(b) <= pct / 100, `${msg ?? ""} ${a} vs ${b} (±${pct}%)`);

test("Kepler's third law round-trips and matches Earth", () => {
  near(keplerA(1, 365.25), 1, 0.01);
  near(keplerPeriodDays(1, 1), 365.25, 0.01);
  // Same orbit around a lighter star takes longer: P scales as 1/sqrt(M).
  near(keplerPeriodDays(1, keplerA(1.3, 100)), 100 * Math.sqrt(1.3), 0.5);
});

test("Habitable zone of the Sun matches Kopparapu 2013", () => {
  const hz = habitableZone(1, 5772);
  near(hz.conservativeInner, 0.95, 2);
  near(hz.conservativeOuter, 1.68, 2);
  near(hz.optimisticInner, 0.75, 2);
  near(hz.optimisticOuter, 1.77, 2);
  assert.ok(hz.optimisticInner < hz.conservativeInner && hz.conservativeInner < hz.conservativeOuter && hz.conservativeOuter < hz.optimisticOuter);
});

test("HZ classification of the Solar System", () => {
  assert.equal(hzStatus(1, 5772, 0.723), "too-hot"); // Venus
  assert.equal(hzStatus(1, 5772, 1), "conservative");
  assert.equal(hzStatus(1, 5772, 5.2), "too-cold");
});

test("HZ edges move outward with luminosity and in step with Teff, and stay ordered across the valid range", () => {
  for (const teff of [2600, 3000, 3800, 4500, 5200, 5772, 6500, 7200]) {
    const hz = habitableZone(1, teff);
    assert.ok(hz.optimisticInner < hz.conservativeInner, `inner order at ${teff}`);
    assert.ok(hz.conservativeInner < hz.conservativeOuter, `zone order at ${teff}`);
    assert.ok(hz.conservativeOuter < hz.optimisticOuter, `outer order at ${teff}`);
  }
  near(habitableZone(4, 5772).conservativeInner / habitableZone(1, 5772).conservativeInner, 2, 0.1);
});

test("Equilibrium temperature: Earth ~255 K with albedo 0.3, ~278 K black body", () => {
  near(equilibriumTempK(1, 1), 254.6, 1);
  near(equilibriumTempK(1, 1, 0), 278.3, 0.1);
  near(insolation(0.25, 0.5), 1, 0.001);
});

test("Catalogue semi-major axes (derived from period + mass) match published values", () => {
  const a = (sysId: string, planetId: string) => {
    const sys = systemById(sysId);
    return planetA(sys, sys.planets.find((p) => p.id === planetId)!);
  };
  near(a("trappist1", "t1-b"), 0.01154, 2, "TRAPPIST-1 b");
  near(a("trappist1", "t1-g"), 0.0468, 2, "TRAPPIST-1 g");
  near(a("trappist1", "t1-h"), 0.0619, 2, "TRAPPIST-1 h");
  near(a("51peg", "51peg-b"), 0.0527, 2, "51 Peg b");
  near(a("proxima", "proxima-b"), 0.0485, 3, "Proxima b");
  near(a("kepler16", "k16-b"), 0.7048, 1, "Kepler-16 b");
  near(a("hd209458", "hd209-b"), 0.0475, 3, "HD 209458 b");
  near(a("wasp12", "wasp12-b"), 0.0234, 3, "WASP-12 b");
  near(a("55cnc", "55cnc-e"), 0.0154, 3, "55 Cnc e");
  near(a("kepler452", "k452-b"), 1.046, 3, "Kepler-452 b");
  near(a("toi700", "toi700-d"), 0.163, 3, "TOI-700 d");
});

test("TRAPPIST-1 habitable zone: e, f, g inside; b, c too hot; h too cold", () => {
  const sys = systemById("trappist1");
  const st = Object.fromEntries(sys.planets.map((p) => [p.letter, hzStatus(systemLum(sys), sys.host!.teffK, planetA(sys, p))]));
  assert.equal(st.b, "too-hot");
  assert.equal(st.c, "too-hot");
  assert.equal(st.d, "optimistic-hot");
  assert.equal(st.e, "conservative");
  assert.equal(st.f, "conservative");
  assert.equal(st.g, "conservative");
  assert.equal(st.h, "too-cold");
});

test("Other famous planets land where the literature says", () => {
  const status = (sysId: string, planetId: string) => {
    const sys = systemById(sysId);
    return hzStatus(systemLum(sys), sys.host!.teffK, planetA(sys, sys.planets.find((p) => p.id === planetId)!));
  };
  assert.equal(status("proxima", "proxima-b"), "conservative");
  assert.equal(status("51peg", "51peg-b"), "too-hot");
  assert.equal(status("55cnc", "55cnc-e"), "too-hot");
  assert.equal(status("kepler186", "k186-f"), "conservative");
  assert.ok(["conservative", "optimistic-hot", "optimistic-cold"].includes(status("toi700", "toi700-d")));
});

test("TRAPPIST-1 period ratios form the known resonant chain", () => {
  const ps = systemById("trappist1").planets;
  const want: Array<[number, number]> = [[8, 5], [5, 3], [3, 2], [3, 2], [4, 3], [3, 2]];
  for (let i = 0; i < ps.length - 1; i++) {
    const r = nearestResonance(ps[i + 1]!.periodDays / ps[i]!.periodDays);
    assert.deepEqual([r.p, r.q], want[i], `pair ${i}`);
    assert.ok(r.errorPct < 1.5, `pair ${i} error ${r.errorPct}`);
  }
});

test("Roche limit: Earth fluid limit for the Moon ~18,400 km; Saturn's rings lie mostly inside it", () => {
  const km = rocheLimit(R_EARTH_KM, 5.51, 3.34, true);
  near(km, 18400, 2);
  assert.ok(km < 384400);
  const saturnFluid = rocheLimit(58232, 0.687, 1.0, true);
  assert.ok(saturnFluid > 74500 && saturnFluid < 140000);
  assert.ok(rocheLimit(1, 5, 1, false) < rocheLimit(1, 5, 1, true));
});

test("Tidal locking: Earth is not locked to the Sun in 4.6 Gyr, hot planets lock quickly", () => {
  const sun = 1.989e30;
  assert.ok(tidalLockYears(1.496e11, 6.371e6, M_EARTH_KG, sun) > 4.6e9);
  const proxima = planetLockYears(0.0485, 0.122, 1.07, 1.0);
  assert.ok(proxima < 1e9, `Proxima b ${proxima}`);
  const t1b = planetLockYears(0.01154, 0.0898, 1.374, 1.116);
  assert.ok(t1b < proxima);
  assert.ok(planetLockYears(0.1, 1, 1, 1) < planetLockYears(0.2, 1, 1, 1));
});

test("Snow line, hot-Jupiter test, mass-radius, density", () => {
  near(snowLineAU(1), 2.7, 0.1);
  assert.ok(snowLineAU(4) > snowLineAU(1));
  assert.ok(isHotJupiter(0.47, 4.23));
  assert.ok(!isHotJupiter(0.47, 40));
  assert.ok(!isHotJupiter(0.01, 3));
  near(estimateRadiusEarth(1), 1.008, 1);
  // Population median (includes inflated hot Jupiters), so a Jupiter-mass planet comes out ~1.2 R_J.
  const jr = estimateRadiusEarth(317.8) / 11.209;
  assert.ok(jr > 1.0 && jr < 1.4, `Jupiter-mass radius ${jr} R_J`);
  assert.equal(classifyPlanet(1.0), "rocky");
  assert.equal(classifyPlanet(2.6), "mini-Neptune");
  assert.equal(classifyPlanet(11), "gas giant");
  near(densityGcc(1, 1), 5.51, 0.1);
  near(luminosity(1, 5772), 1, 0.01);
  near(hillRadius(1, 3e-6, 1), 0.01, 5);
});

test("Habitability score: Earth ~100, ordering sensible, never above 100", () => {
  const earth = habitability({ hostKind: "main-sequence", teffK: 5772, lumSolar: 1, aAU: 1, radiusEarth: 1, massEarth: 1 });
  near(earth.score, 100, 0.5);
  const t1 = systemById("trappist1");
  const e = t1.planets.find((p) => p.letter === "e")!;
  const t1e = habitability({ hostKind: "main-sequence", teffK: t1.host!.teffK, lumSolar: systemLum(t1), aAU: planetA(t1, e), radiusEarth: e.radiusEarth, massEarth: e.massEarth });
  assert.ok(t1e.score < earth.score && t1e.score > 40, `T1e ${t1e.score}`);
  const peg = systemById("51peg");
  const pegB = habitability({ hostKind: "main-sequence", teffK: peg.host!.teffK, lumSolar: systemLum(peg), aAU: planetA(peg, peg.planets[0]!), massEarth: peg.planets[0]!.massEarth });
  assert.ok(pegB.score < 5, `51 Peg b ${pegB.score}`);
  assert.ok(pegB.notes.some((n) => n.includes("estimated")));
  const psr = habitability({ hostKind: "pulsar", teffK: 28000, lumSolar: 0.0001, aAU: 0.36, radiusEarth: 1.5, massEarth: 4 });
  assert.ok(psr.score < 10);
  const rogue = habitability({ hostKind: "none", teffK: 0, lumSolar: 0, aAU: 1, massEarth: 2000 });
  assert.ok(rogue.score < 5);
  for (const sys of SYSTEMS) {
    for (const p of sys.planets) {
      const b = habitability({ hostKind: sys.hostKind, teffK: sys.host?.teffK ?? 0, lumSolar: systemLum(sys), aAU: planetA(sys, p) || 1, radiusEarth: p.radiusEarth, massEarth: p.massEarth });
      assert.ok(b.score >= 0 && b.score <= 100, `${p.name} ${b.score}`);
    }
  }
});

test("Habitability factors are monotone where they should be", () => {
  const teff = 5772;
  assert.equal(fluxFactor(1, teff), 1);
  assert.ok(fluxFactor(3, teff) < fluxFactor(1.5, teff));
  assert.ok(fluxFactor(0.1, teff) < fluxFactor(0.3, teff));
  assert.ok(sizeFactor(3) < sizeFactor(1.7) && sizeFactor(1.7) < sizeFactor(1.1));
  assert.ok(sizeFactor(0.3) < sizeFactor(0.7));
});

test("Drake equation: 1961 numbers give N = 10; Monte Carlo is deterministic", () => {
  assert.equal(drake(DRAKE_PRESETS[0]!.params), 10);
  assert.ok(drake(DRAKE_PRESETS[1]!.params) > drake(DRAKE_PRESETS[2]!.params));
  const a = drakeMonteCarlo(undefined, 2000, 5);
  const b = drakeMonteCarlo(undefined, 2000, 5);
  assert.deepEqual(a, b);
  assert.ok(a.probBelowOne > 0 && a.probBelowOne < 1);
  assert.ok(a.p10 <= a.median && a.median <= a.p90);
});

test("Catalogue sanity: unique ids, positive values, hosts and counts", () => {
  const ids = new Set<string>();
  for (const sys of SYSTEMS) {
    assert.ok(!ids.has(sys.id));
    ids.add(sys.id);
    assert.ok(sys.planets.length > 0);
    for (const p of sys.planets) {
      assert.ok(!ids.has(p.id), p.id);
      ids.add(p.id);
      if (sys.hostKind !== "none") assert.ok(p.periodDays > 0, p.name);
      if (p.radiusEarth !== undefined) assert.ok(p.radiusEarth > 0.1 && p.radiusEarth < 30);
    }
  }
  assert.equal(systemById("trappist1").planets.length, 7);
  assert.equal(systemById("psr1257").planets.length, 3);
  assert.ok(systemById("kepler16").companion);
  assert.ok(near(orbitedMass(systemById("kepler16")), 0.8923, 0.1) === undefined);
  assert.ok(SYSTEMS.some((s) => s.hostKind === "none"));
  assert.ok(STARS.length >= 17 && NEBULAE.length >= 7);
  assert.equal(PHENOMENA.length, 11);
  const types = new Set(NEBULAE.map((n) => n.type));
  for (const t of ["emission", "reflection", "dark", "planetary", "remnant"]) assert.ok(types.has(t as never), t);
  for (const s of STARS) assert.ok(s.radiusSolar > 0 && s.teffK > 1000, s.name);
});

test("Roche sim: moon outside the limit stays intact; mass ratio matches density/size", () => {
  near(moonMassRatio(0.27, 1.65), 0.0119, 2);
  const s = createRoche({ densityRatio: 6, moonRadius: 0.27, startDist: 7, strength: 0.3 });
  for (let i = 0; i < 4000; i++) stepRoche(s);
  const m = metrics(s);
  assert.equal(m.stage, "intact");
  assert.ok(s.coherence > 0.95);
  assert.ok(Number.isNaN(s.firstBreak));
  assert.ok(Math.abs(m.distance - 7) < 0.5, `orbit holds ${m.distance}`);
});

test("Roche sim: a rubble moon pushed inward breaks up near the Roche limit and makes a ring", { timeout: 60000 }, () => {
  const s = createRoche({ densityRatio: 6, moonRadius: 0.27, startDist: 7, strength: 0 });
  s.drag = 0.006;
  let stage = "intact";
  for (let i = 0; i < 90000 && stage !== "ring" && stage !== "accreted"; i++) {
    stepRoche(s);
    if (i % 400 === 0) stage = metrics(s).stage;
  }
  assert.ok(!Number.isNaN(s.firstBreak), "should disrupt");
  const rigid = rocheDistance(6, false);
  const fluid = rocheDistance(6, true);
  assert.ok(s.firstBreak > rigid * 0.7 && s.firstBreak < fluid, `first break ${s.firstBreak} (rigid ${rigid}, fluid ${fluid})`);
  assert.equal(stage, "ring");
  assert.ok(metrics(s).survive > 0.5);
});

test("Roche sim: nudgeInward lowers the orbit and particles are conserved when not accreted", () => {
  const s = createRoche({ densityRatio: 6, moonRadius: 0.27, startDist: 7, strength: 0.3 });
  const n0 = s.alive;
  nudgeInward(s, 0.1);
  for (let i = 0; i < 3000; i++) stepRoche(s);
  assert.equal(s.alive, n0);
});

test("Migration: calm thin disc strands a Jupiter far out; a massive disc delivers a hot Jupiter", () => {
  const thin = runMigration(5, 1, { ...defaultDisc(), discMass: 0.3, alpha: 1e-4 });
  assert.ok(thin.a > 1, `thin disc stalls at ${thin.a}`);
  const mmsn = runMigration(5, 1, defaultDisc());
  assert.equal(mmsn.mode, "parked");
  near(mmsn.a, R_INNER, 0.1);
  assert.ok(mmsn.tYr / 1e6 < 3);
  const heavy = runMigration(5, 1, { ...defaultDisc(), discMass: 3, alpha: 1e-4 });
  assert.ok(heavy.a < thin.a);
});

test("Migration: a run always ends within ~3.5 disc lifetimes (the UI must never trap the player in a long run)", () => {
  for (const alpha of [1e-4, 1e-3, 1e-2]) for (const disc of [0.03, 0.3, 1, 3]) for (const mj of [0.054, 0.3, 1, 3]) {
    const d = { ...defaultDisc(), alpha, discMass: disc };
    const f = runMigration(5, mj, d);
    assert.ok(f.mode === "parked" || f.mode === "stalled", `${alpha}/${disc}/${mj}: ${f.mode}`);
    assert.ok(f.tYr <= d.lifetimeMyr * 1e6 * 3.6 + 2e5, `run too long: ${f.tYr / 1e6} Myr (${alpha}/${disc}/${mj})`);
  }
});

test("Migration: terminal results keep their completion time and cannot drift after finishing", () => {
  for (const params of [defaultDisc(), { ...defaultDisc(), discMass: 0.3, alpha: 1e-4 }]) {
    const result = runMigration(5, 1, params);
    const snapshot = { ...result };
    stepMig(result, params, 1e6);
    stepMig(result, params, 1e6);
    assert.deepEqual(result, snapshot);
  }
});

test("Migration: invalid elapsed time cannot corrupt a fresh experiment", () => {
  for (const elapsed of [-100, NaN, Infinity, 0]) {
    const state = createMig(5, 1);
    const snapshot = { ...state };
    stepMig(state, defaultDisc(), elapsed);
    assert.deepEqual(state, snapshot);
  }
});

test("Gap criterion: Jupiter opens a gap at 5 AU, an Earth-mass planet does not (Type I)", () => {
  const d = defaultDisc();
  assert.ok(gapParameter(5, MJ, d) < 1);
  assert.ok(gapParameter(5, 3e-6, d) > 1);
  const earth = runMigration(1, 3e-6 / MJ, d);
  assert.ok(earth.a < 1, "Earth-mass planet migrates inward");
});

test("Type I rate for 10 Earth masses at 5 AU is ~10^4-10^5 years", () => {
  const d = defaultDisc();
  const s = createMig(5, (3e-5) / MJ);
  stepMig(s, d, 1000);
  // after 1000 yr it should have moved a small fraction inward
  assert.ok(s.a < 5 && s.a > 4.5, `${s.a}`);
  assert.ok(sigma(5, 0, d) > 0);
});

test("AU constant sanity", () => {
  near(AU_KM, 149597870.7, 0.001);
});

// ---------------------------------------------------------------- missions
import { checkTrappist, realTrappistRatios, periodsFromRatios, TRAPPIST_CHAIN, HAB_TARGETS, checkHabOrbit } from "./missions.ts";
import { habitableZone as hzFn } from "./physics.ts";

test("Build TRAPPIST-1: the real ratios solve the mission; a repeated 3:2 chain does not", () => {
  const real = realTrappistRatios();
  assert.equal(real.length, 6);
  const ok = checkTrappist(real);
  assert.ok(ok.solved, JSON.stringify(ok.errorsPct));
  assert.ok(ok.locked.every(Boolean));
  near(ok.periods[6]!, 18.772866, 0.5);
  const wrong = checkTrappist([1.5, 1.5, 1.5, 1.5, 1.5, 1.5]);
  assert.ok(!wrong.solved);
  assert.deepEqual(wrong.locked, [false, false, true, true, false, true]);
});

test("Build TRAPPIST-1: tolerance edges and period chain arithmetic", () => {
  const target = TRAPPIST_CHAIN.map(([p, q]) => p / q);
  assert.ok(checkTrappist(target).solved);
  assert.ok(!checkTrappist(target.map((r, i) => (i === 2 ? r * 1.03 : r))).solved);
  assert.ok(checkTrappist(target.map((r, i) => (i === 2 ? r * 1.01 : r))).solved);
  const ps = periodsFromRatios([2, 2]);
  assert.deepEqual(ps.map((p) => Math.round(p * 1000) / 1000), [1.511, 3.022, 6.043]);
});

test("Find a habitable orbit: each target has a solution, inside zone and outside it", () => {
  for (const t of HAB_TARGETS) {
    const hz = hzFn(t.lumSolar, t.teffK);
    const mid = (hz.conservativeInner + hz.conservativeOuter) / 2;
    assert.ok(checkHabOrbit(t, mid).ok, `${t.id} mid-zone`);
    assert.ok(!checkHabOrbit(t, hz.conservativeInner * 0.5).ok, `${t.id} too hot`);
    assert.ok(!checkHabOrbit(t, hz.conservativeOuter * 2).ok, `${t.id} too cold`);
    assert.ok(checkHabOrbit(t, mid).score > 60, `${t.id} score ${checkHabOrbit(t, mid).score}`);
  }
  // Design property: a mid-zone planet scores lower around flaring, tide-locking red dwarfs than around Sun-like stars.
  const score = (id: string) => {
    const t = HAB_TARGETS.find((x) => x.id === id)!;
    const hz = hzFn(t.lumSolar, t.teffK);
    return checkHabOrbit(t, (hz.conservativeInner + hz.conservativeOuter) / 2).score;
  };
  assert.ok(score("sun") > score("m") && score("m") > score("t1"));
});

test("Find a habitable orbit: red-dwarf zones are tidally locked, Sun-like zone is not", () => {
  const find = (id: string) => HAB_TARGETS.find((t) => t.id === id)!;
  const mid = (id: string) => {
    const t = find(id);
    const hz = hzFn(t.lumSolar, t.teffK);
    return (hz.conservativeInner + hz.conservativeOuter) / 2;
  };
  assert.ok(checkHabOrbit(find("m"), mid("m")).locked);
  assert.ok(checkHabOrbit(find("t1"), mid("t1")).locked);
  assert.ok(!checkHabOrbit(find("sun"), mid("sun")).locked);
  const sun = checkHabOrbit(find("sun"), 1);
  near(sun.fluxS, 1, 0.01);
  near(sun.periodDays, 365.25, 0.5);
});


// ---------------------------------------------------------------- codex
import { DEEP_CODEX } from "./codex.ts";

test("Codex: unique prefixed ids, real content, covers every planet, star, nebula and phenomenon", () => {
  const ids = new Set<string>();
  for (const e of DEEP_CODEX) {
    assert.ok(e.id.startsWith("deep:"), e.id);
    assert.ok(!ids.has(e.id), `duplicate ${e.id}`);
    ids.add(e.id);
    assert.ok(e.title.length > 1 && e.body.length > 30 && e.category.length > 2, e.id);
    for (const f of e.facts ?? []) assert.ok(f.length > 8 && !f.includes("undefined") && !f.includes("NaN"), `${e.id}: ${f}`);
  }
  for (const s of SYSTEMS) {
    assert.ok(ids.has(`deep:system-${s.id}`));
    for (const p of s.planets) assert.ok(ids.has(`deep:planet-${p.id}`), p.id);
  }
  for (const s of STARS) assert.ok(ids.has(`deep:star-${s.id}`));
  for (const n of NEBULAE) assert.ok(ids.has(`deep:nebula-${n.id}`));
  for (const p of PHENOMENA) assert.ok(ids.has(`deep:phenomenon-${p.id}`));
  for (const k of ["habitable-zone", "snow-line", "roche-limit", "tidal-locking", "planet-migration", "drake-equation", "fermi-paradox", "wow-signal", "seti", "habitability-score"]) assert.ok(ids.has(`deep:${k}`), k);
  assert.ok(DEEP_CODEX.length > 100);
});
