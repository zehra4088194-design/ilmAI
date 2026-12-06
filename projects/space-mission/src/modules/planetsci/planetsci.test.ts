import test from "node:test";
import assert from "node:assert/strict";
import * as P from "./physics.ts";
import { nextEclipses, evaluate, SAROS_DAYS, sarosNext } from "./eclipses.ts";
import { WORLDS, worldGravity, worldEscapeKms, daysToPeak, SHOWERS } from "./data.ts";
import { CODEX } from "./codex.ts";
import { eclipseMission, eclipseMissionStart, stopAsteroidWins, runawayWins, warmMarsWins } from "./missions.ts";

const close = (a: number, b: number, rel: number, msg?: string) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${msg ?? ""} ${a} vs ${b}`);

test("gravity and escape velocity match published values", () => {
  const E = WORLDS.find((w) => w.id === "earth")!;
  close(worldGravity(E), 9.80, 0.01);
  close(worldEscapeKms(E), 11.19, 0.01);
  close(worldEscapeKms(WORLDS.find((w) => w.id === "moon")!), 2.38, 0.02);
  close(worldEscapeKms(WORLDS.find((w) => w.id === "mars")!), 5.03, 0.02);
  close(worldEscapeKms(WORLDS.find((w) => w.id === "jupiter")!), 59.5, 0.02);
  close(worldGravity(WORLDS.find((w) => w.id === "mars")!), 3.71, 0.01);
});
test("layer boundaries increase and end at 1", () => {
  for (const w of WORLDS) {
    let prev = 0;
    for (const l of w.layers) { assert.ok(l.to > prev, `${w.id}:${l.name}`); prev = l.to; }
    assert.equal(w.layers[w.layers.length - 1].to, 1);
    close(w.gases.reduce((s, g) => s + g.pct, 0), 100, 0.02, w.id + " gases");
  }
});
test("Jeans: Mars keeps CO2 thermally but loses hydrogen", () => {
  const v = P.escapeVelocity(6.417e23, 3.3895e6);
  assert.equal(P.retention(P.jeansParameter(v, 44, 200)), "thermally retained");
  assert.equal(P.retention(P.jeansParameter(v, 1, 200)), "escapes quickly");
});
test("Earth, Venus and Mars energy balance", () => {
  const earthTe = P.equilibriumTemp(P.S0, 0.3);
  close(earthTe, 254.6, 0.005);
  const tau = P.tauForSurface(earthTe, 288);
  close(P.surfaceTemp(earthTe, tau), 288, 1e-9);
  const venusTe = P.equilibriumTemp(P.solarFlux(1, 0.723), 0.77);
  close(venusTe, 227, 0.01);
  assert.ok(P.surfaceTemp(venusTe, 148) > 700 && P.surfaceTemp(venusTe, 148) < 760);
  const mars = P.marsClimate({ co2Mbar: 6.1, superGasPpm: 0, albedo: 0.25 });
  close(mars.ts, 214, 0.02);
});
test("ice-albedo feedback gives a snowball and a warm stable state at today's Sun", () => {
  const eq = P.equilibria({ flux: P.S0, tau: P.tauForSurface(254.6, 288) });
  const stable = eq.filter((e) => e.stable);
  assert.equal(stable.length, 2);
  assert.ok(stable[0].T < 255 && stable[1].T > 280);
  assert.ok(eq.some((e) => !e.stable));
});
test("snowball escapes with enough CO2 and relaxes dynamically", () => {
  const cold = { flux: P.S0, tau: 0.85 };
  let T = 230;
  for (let i = 0; i < 400; i++) T = P.stepClimate(T, cold, P.YEAR);
  assert.ok(T < 255, "stays frozen at Earth's tau");
  const hot = { flux: P.S0, tau: 5 };
  for (let i = 0; i < 400; i++) T = P.stepClimate(T, hot, P.YEAR);
  assert.ok(T > 285, "high CO2 melts it, got " + T);
});
test("habitable zone and Sun brightening", () => {
  const hz = P.habitableZone(1);
  close(hz.runawayInner, 0.97, 1e-9);
  assert.ok(hz.outer > 1.6 && hz.outer < 1.8);
  close(P.sunLuminosity(4.57), 1, 1e-9);
  close(P.sunLuminosity(0), 0.7143, 0.01);
  assert.ok(P.habitableZone(1.2).outer > hz.outer);
});
test("runaway greenhouse threshold", () => {
  assert.equal(P.classifyClimate(288, 238), "temperate");
  assert.equal(P.classifyClimate(300, 290), "runaway");
  assert.equal(P.classifyClimate(240, 130), "snowball");
  assert.ok(!runawayWins(1, 1, 0.85, 288));
  assert.ok(runawayWins(1, 0.8, 0.85, 300));
  assert.ok(runawayWins(1.2, 1, 0.85, 300));
});
test("Mars toy: today no, with ~0.45 bar CO2 + dark ice yes", () => {
  assert.ok(!warmMarsWins({ co2Mbar: 6.1, superGasPpm: 0, albedo: 0.25 }));
  assert.ok(!warmMarsWins({ co2Mbar: 20, superGasPpm: 0, albedo: 0.15 }));
  assert.ok(warmMarsWins({ co2Mbar: 450, superGasPpm: 0, albedo: 0.15 }));
  assert.ok(warmMarsWins({ co2Mbar: 20, superGasPpm: 70, albedo: 0.15 }));
  close(P.co2Tau(92), 148, 0.2);
});
test("impact energy units", () => {
  const m = P.sphereMass(100, 3000);
  close(m, 1.5708e9, 1e-3);
  close(P.toMegatons(P.kineticEnergy(m, 20000)), 75.1, 0.01);
  close(P.MEGATON, 4.184e15, 1e-12);
});
test("famous impacts land in the right regime", () => {
  const chely = P.impact({ diameterM: 19, speedKms: 19, density: 3300, angleDeg: 18 });
  assert.equal(chely.outcome, "airburst");
  assert.ok(chely.burstAltitudeKm! > 20 && chely.burstAltitudeKm! < 45);
  assert.ok(chely.megatons > 0.3 && chely.megatons < 0.7);
  const tung = P.impact({ diameterM: 50, speedKms: 15, density: 3000, angleDeg: 35 });
  assert.equal(tung.outcome, "airburst");
  assert.ok(tung.burstAltitudeKm! > 4 && tung.burstAltitudeKm! < 12);
  const barr = P.impact({ diameterM: 50, speedKms: 13, density: 7800, angleDeg: 45, targetDensity: 2400 });
  assert.equal(barr.outcome, "ground impact");
  close(barr.craterDiameterKm!, 1.2, 0.2);
  const moon = P.impact({ diameterM: 7000, speedKms: 20, density: 2700, gravity: 1.62, atmosphere: false });
  assert.equal(moon.outcome, "no atmosphere");
  assert.ok(moon.complex && moon.craterDiameterKm! > 60 && moon.craterDiameterKm! < 130);
});
test("bigger or faster means bigger crater; no airburst for big bodies", () => {
  const a = P.impact({ diameterM: 200, speedKms: 15, density: 3000 });
  const b = P.impact({ diameterM: 400, speedKms: 15, density: 3000 });
  const c = P.impact({ diameterM: 200, speedKms: 30, density: 3000 });
  assert.equal(a.outcome, "ground impact");
  assert.ok(b.craterDiameterKm! > a.craterDiameterKm! && c.craterDiameterKm! > a.craterDiameterKm!);
});
test("Torino scale is monotonic in probability and energy", () => {
  assert.equal(P.torino(0.01, 1), 0);
  assert.equal(P.torino(500, 1e-9), 0);
  assert.equal(P.torino(50, 0.02), 3);
  assert.equal(P.torino(1e4, 0.02), 4);
  assert.equal(P.torino(1e4, 1), 9);
  assert.equal(P.torino(1e6, 1), 10);
  assert.ok(P.torino(1e4, 0.9) >= P.torino(1e4, 0.02));
  assert.ok(P.torino(1e6, 0.3) >= P.torino(1e4, 0.3));
});
test("DART numbers: ~3 mm/s and tractor numbers sensible", () => {
  const dv = P.kineticDv(3.6, 580, 6140, 4.3e9);
  close(dv, 2.98e-3, 0.02);
  close(P.tractorAccel(20000, 250), 2.1e-11, 0.03);
  close(P.requiredDv(P.captureRadius(12000), 10), 0.0092, 0.1);
  assert.ok(P.captureRadius(12000) > P.R_EARTH * 1.3);
});
test("Stop the asteroid: a sensible fleet wins, a single DART does not", () => {
  const base = { diameterM: 300, density: 2600, approachKms: 12, warningYears: 10, impactors: 1, impactorKg: 580, impactorKms: 6.1, beta: 3.6, tractorKg: 0, tractorYears: 0 };
  assert.ok(!stopAsteroidWins(base));
  assert.ok(stopAsteroidWins({ ...base, impactors: 4, impactorKg: 10000, impactorKms: 8 }));
  assert.ok(!stopAsteroidWins({ ...base, impactors: 4, impactorKg: 10000, impactorKms: 8, warningYears: 2.3 }));
  assert.ok(!stopAsteroidWins({ ...base, impactors: 4, impactorKg: 10000, impactorKms: 8, beta: 1 }));
});
test("tides: Moon ~2.2x the Sun", () => close(P.moonToSunTide(), 2.18, 0.03));
test("recession and angular size", () => {
  close(P.recededDistanceKm(1e6) - P.MOON_DIST_KM, 38.2, 0.01);
  close(P.angularSizeDeg(1737.4, 384400), 0.518, 0.01);
  assert.ok(P.angularSizeDeg(1737.4, 384400 + 38200 * 15) < 0.52);
  assert.equal(P.phaseName(0), "New Moon");
  assert.equal(P.phaseName(P.SYNODIC_MONTH / 2), "Full Moon");
  close(P.illumination(P.SYNODIC_MONTH / 2), 1, 1e-9);
});
test("seasons: tilt zero has flat curve; Earth tilt gives bigger summer", () => {
  const flat = P.seasonCurve(45, 0);
  assert.ok(Math.max(...flat) - Math.min(...flat) < 1e-6);
  const earth = P.seasonCurve(45, 23.44);
  assert.ok(Math.max(...earth) / Math.min(...earth) > 2);
  close(P.dailyInsolation(0, 0), P.S0 / Math.PI, 1e-9);
});
test("Milankovitch series stays in physical bounds, 41 kyr obliquity period", () => {
  for (let t = -800; t <= 100; t += 5) {
    const e = P.orbitalElements(t);
    assert.ok(e.obliq > 22 && e.obliq < 24.6 && e.ecc >= 0 && e.ecc <= 0.06);
  }
  close(P.orbitalElements(0).obliq, P.orbitalElements(41).obliq, 1e-6);
  const vals = Array.from({ length: 100 }, (_, i) => P.solsticeInsolation(-i * 5));
  assert.ok(Math.max(...vals) - Math.min(...vals) > 20);
});
test("Drake equation", () => {
  close(P.drake({ R: 1.5, fp: 1, ne: 0.2, fl: 0.1, fi: 0.1, fc: 0.1, L: 10000 }), 3, 1e-9);
  close(P.probAlone(0), 1, 1e-12);
});
test("eclipses match real events", () => {
  const iso = (e: { date: Date }) => e.date.toISOString().slice(0, 10);
  const list = nextEclipses(new Date("2026-01-01T00:00:00Z"), 8);
  const find = (d: string) => list.find((e) => iso(e) === d);
  assert.equal(find("2026-02-17")?.kind, "annular solar");
  assert.equal(find("2026-03-03")?.kind, "total lunar");
  assert.equal(find("2026-08-12")?.kind, "total solar");
  assert.equal(find("2026-08-28")?.kind, "partial lunar");
  assert.equal(find("2027-02-06")?.kind, "annular solar");
  const t = nextEclipses(new Date("2024-01-01T00:00:00Z"), 1, "total solar")[0];
  assert.equal(iso(t), "2024-04-08");
  assert.ok(Math.abs(t.date.getUTCHours() + t.date.getUTCMinutes() / 60 - 18.3) < 0.5);
  assert.equal(nextEclipses(new Date("2026-12-02T00:00:00Z"), 1, "total solar").map(iso)[0], "2027-08-02");
  assert.equal(evaluate(1)?.kind, "partial solar"); // 5 Feb 2000 partial solar eclipse
  assert.ok(Array.from({ length: 12 }, (_, i) => evaluate(300 + i)).some((e) => e === null));
});
test("saros is 223 synodic months and eclipses repeat", () => {
  close(SAROS_DAYS, 223 * P.SYNODIC_MONTH, 1e-4);
  const e = nextEclipses(new Date("2024-01-01T00:00:00Z"), 1, "total solar")[0];
  const later = nextEclipses(sarosNext(e), 1, "solar")[0];
  assert.ok(Math.abs(later.jd - (e.jd + SAROS_DAYS)) < 1.5);
});
test("eclipse mission has exactly one correct answer within the list", () => {
  for (const seed of [1, 7, 23, 99]) {
    const m = eclipseMission(eclipseMissionStart(seed));
    assert.ok(m.answer >= 0, "answer inside window " + seed);
    assert.equal(m.list.filter((l) => l.eclipse?.kind === "total solar").length >= 1, true);
    assert.equal(m.list.findIndex((l) => l.eclipse?.kind === "total solar"), m.answer);
  }
});
test("data and codex integrity", () => {
  const ids = new Set(CODEX.map((c) => c.id));
  assert.equal(ids.size, CODEX.length);
  for (const c of CODEX) assert.ok(c.id.startsWith("planetsci:") && c.body.length > 40);
  for (const s of SHOWERS) assert.ok(daysToPeak(s, new Date("2026-12-02T00:00:00Z")) >= 0);
  assert.equal(daysToPeak(SHOWERS.find((s) => s.id === "gem")!, new Date("2026-12-02T00:00:00Z")), 12);
});
