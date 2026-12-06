import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "./physics.ts";

test("main sequence: Sun is ~1 Lsun, ~5772 K, ~10 Gyr", () => {
  assert.equal(P.msLuminosity(1), 1);
  assert.ok(Math.abs(P.teffFromLR(1, 1) - 5772) < 1);
  assert.ok(Math.abs(P.msLifetimeMyr(1) - 1e4) < 1);
  assert.ok(P.msLifetimeMyr(25) < 10 && P.msLifetimeMyr(25) > 1);
});
test("mass-luminosity is continuous-ish and increasing", () => {
  let prev = 0;
  for (let m = 0.1; m < 100; m *= 1.1) { const l = P.msLuminosity(m); assert.ok(l > prev * 0.8); prev = Math.max(prev, l); }
});
test("spectral classes", () => {
  assert.equal(P.spectralClass(5772), "G");
  assert.equal(P.spectralClass(40000), "O");
  assert.equal(P.spectralClass(3000), "M");
});
test("tracks: Sun goes MS -> RGB -> HB -> AGB -> PN -> WD with the sun-like numbers", () => {
  const t = P.buildTrack(1);
  const phases = new Set(t.waypoints.map((w) => w.phase));
  for (const p of ["pms", "ms", "sg", "rgb", "hb", "agb", "pn", "wd"]) assert.ok(phases.has(p as P.PhaseId), p);
  assert.equal(t.fate, "co-wd");
  const ages = t.waypoints.map((w) => w.ageMyr);
  for (let i = 1; i < ages.length; i++) assert.ok(ages[i] >= ages[i - 1], `age monotonic at ${i}`);
  const tip = t.waypoints.find((w) => w.phase === "rgb" && w.label?.includes("helium flash"))!;
  assert.ok(tip.logL > 3 && tip.logL < 3.8);
});
test("fates by mass", () => {
  assert.equal(P.buildTrack(0.3).fate, "he-wd");
  assert.equal(P.buildTrack(3).fate, "co-wd");
  assert.equal(P.buildTrack(15).fate, "neutron star");
  assert.equal(P.buildTrack(40).fate, "black hole");
  assert.equal(P.buildTrack(0.05).fate, "brown dwarf");
});
test("track position interpolates and clamps", () => {
  const t = P.buildTrack(2);
  const a = P.trackPosition(t, 0), b = P.trackPosition(t, 1);
  assert.ok(a.ageMyr < b.ageMyr);
  assert.equal(P.trackPosition(t, -5).logT, a.logT);
});
test("instability strip", () => {
  assert.ok(P.inInstabilityStrip(3.85, 3));
  assert.ok(!P.inInstabilityStrip(3.5, 3));
  assert.ok(!P.inInstabilityStrip(3.85, 0));
});
test("Jeans mass: cold dense core ~ few Msun; hotter / thinner is bigger", () => {
  const cold = P.jeansMass(10, 1e4);
  assert.ok(cold > 1 && cold < 20, `got ${cold}`);
  assert.ok(P.jeansMass(100, 1e4) > cold * 10);
  assert.ok(P.jeansMass(10, 1e2) > cold);
});
test("Eddington luminosity ~3.2e4 Lsun per Msun; MS luminosity approaches it for the heaviest stars", () => {
  const l = P.eddingtonLuminosity(1);
  assert.ok(l > 3.1e4 && l < 3.4e4, `got ${l}`);
  assert.ok(P.eddingtonRatioMS(1) < 1e-3);
  assert.ok(P.eddingtonRatioMS(20) < P.eddingtonRatioMS(80));
  assert.ok(P.eddingtonRatioMS(100) < 1.01 && P.eddingtonRatioMS(100) > 0.9);
});
test("Chandrasekhar", () => {
  assert.ok(Math.abs(P.chandrasekharMass(2) - 1.4558) < 1e-3);
  assert.ok(P.chandrasekharMass(2.15) < 1.3); // iron white-dwarf-like electron fraction is lower
});
test("WD radius shrinks with mass and vanishes at Chandrasekhar", () => {
  assert.ok(P.wdRadius(0.6) > P.wdRadius(1.0));
  assert.ok(P.wdRadius(1.0) > P.wdRadius(1.4));
  assert.ok(P.wdRadius(1.44) < 1e-6);
  const r = P.wdRadius(0.6);
  assert.ok(r > 0.01 && r < 0.02, `0.6 Msun WD is about Earth-sized: ${r}`);
});
test("remnants", () => {
  assert.equal(P.remnantTypeForCore(1.0), "wd");
  assert.equal(P.remnantTypeForCore(1.8), "neutron star");
  assert.equal(P.remnantTypeForCore(5), "black hole");
});
test("object classes", () => {
  assert.equal(P.objectClass(0.001), "planet");
  assert.equal(P.objectClass(0.04), "brown dwarf");
  assert.equal(P.objectClass(0.2), "star");
  assert.ok(Math.abs(P.DEUTERIUM_LIMIT_MSUN * 1047.57 - 13) < 1e-6);
});
test("supernova neutrino burst ~3e46 J = 3e53 erg and ~1e58 neutrinos", () => {
  const e = P.neutrinoBurstEnergy();
  assert.ok(e > 1.5e46 && e < 6e46, `got ${e}`);
  const n = P.neutrinoCount(e);
  assert.ok(n > 5e57 && n < 5e58, `got ${n}`);
});
test("IMF: normalised sampling, few massive stars", () => {
  const rnd = P.mulberry32(42);
  let heavy = 0, sum = 0; const N = 20000;
  for (let i = 0; i < N; i++) { const m = P.sampleImf(rnd()); assert.ok(m >= 0.01 && m <= 150); if (m > 8) heavy++; sum += m; }
  const frac = heavy / N;
  assert.ok(frac < 0.01 && frac > 0.0005, `massive fraction ${frac}`);
  assert.ok(sum / N < 1, "mean mass below 1 Msun");
  assert.ok(P.imfFractionAbove(8) < 0.01);
  assert.ok(P.imfFractionAbove(0.08) > 0.99);
  assert.ok(Math.abs(P.imf(0.08 - 1e-9) / P.imf(0.08) - 1) < 1e-3, "continuous at break");
  assert.ok(Math.abs(P.imf(0.5 - 1e-9) / P.imf(0.5) - 1) < 1e-3);
});
test("binding energy peaks in the iron group", () => {
  let best = 0, bestA = 0;
  for (let a = 4; a <= 250; a++) { const b = P.bindingPerNucleon(a); if (b > best) { best = b; bestA = a; } }
  assert.ok(bestA >= 52 && bestA <= 66, `peak at A=${bestA}`);
  assert.ok(best > 8.4 && best < 9.0);
  assert.ok(P.bindingPerNucleon(238) < P.bindingPerNucleon(56));
  assert.ok(P.bindingPerNucleon(2) < P.bindingPerNucleon(56));
});
test("burning ladder by mass", () => {
  assert.equal(P.maxBurnStage(0.05), -1);
  assert.equal(P.maxBurnStage(0.2), 0);
  assert.equal(P.maxBurnStage(1), 1);
  assert.equal(P.maxBurnStage(9), 2);
  assert.ok(P.makesIron(25));
  assert.ok(!P.makesIron(5));
});
test("Sun: mass-to-energy ~4.3 million tonnes per second", () => {
  const t = P.SUN.massConvertedTonnesPerS;
  assert.ok(t > 4.2e6 && t < 4.4e6, `got ${t}`);
});
test("flare probabilities increase with complexity", () => {
  const order: P.MagClass[] = ["alpha", "beta", "beta-gamma", "beta-gamma-delta"];
  for (let i = 1; i < order.length; i++) for (const k of ["C", "M", "X"] as const) assert.ok(P.FLARE_PROB[order[i]][k] > P.FLARE_PROB[order[i - 1]][k]);
});
test("sunspot cycle peaks ~ a third of the way in and is low at the ends", () => {
  assert.ok(P.sunspotCycle(0.36) > P.sunspotCycle(0.05));
  assert.ok(P.sunspotCycle(0.36) > P.sunspotCycle(0.9));
  assert.ok(P.sunspotCycle(0) < 10 && P.sunspotCycle(1) < 10);
});
test("CME transit: Carrington-class 2400 km/s ~17 h; 400 km/s ~4 days", () => {
  assert.ok(Math.abs(P.cmeTransitHours(2400) - 17.3) < 1);
  assert.ok(Math.abs(P.cmeTransitHours(400) / 24 - 4.3) < 0.3);
});
test("detector events scale as 1/d^2 (SN 1987A distance gives a few hundred in a Super-K-class detector)", () => {
  assert.ok(Math.abs(P.detectorEvents(32616) - 7000) < 1);
  const e = P.detectorEvents(168000);
  assert.ok(e > 150 && e < 400, `got ${e}`);
  assert.ok(Math.abs(P.detectorEvents(1000) / P.detectorEvents(2000) - 4) < 1e-9);
});
test("Sun-like star: total age at the end of the white-dwarf track is ~12 Gyr, not tens of Gyr", () => {
  const t = P.buildTrack(1);
  const end = t.waypoints[t.waypoints.length - 1].ageMyr;
  assert.ok(end > 11000 && end < 14000, `got ${end}`);
});
