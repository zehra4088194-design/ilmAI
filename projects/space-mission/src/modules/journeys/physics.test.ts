import test from "node:test";
import assert from "node:assert/strict";
import { assessArrival, CAPTURE_ANGLE, DAY_S, DEG, DESTINATION_IDS, hohmannTransfer, journeyFor, MU_EARTH, nextLaunchWindow, orbitAngles, signedAngle, TAU, transferPointAtAngle, transferPosition, wrapAngle, YEAR_DAYS } from "./physics.ts";

const close = (actual: number, expected: number, tolerance: number, message?: string) => assert.ok(Math.abs(actual - expected) <= tolerance, message ?? `${actual} differs from ${expected}`);

test("independent published-scale transfer times agree to within 2%", () => {
  const days = { moon: 5, venus: 146, mars: 259, jupiter: 2.73 * YEAR_DAYS, saturn: 6.05 * YEAR_DAYS, uranus: 16 * YEAR_DAYS, neptune: 30.6 * YEAR_DAYS };
  for (const id of DESTINATION_IDS) close(journeyFor(id).durationDays, days[id], days[id] * 0.02, `${id} transfer time`);
});

test("departure is a 300 km Earth orbit for Moon and 1 AU solar orbit for planets", () => {
  const moon = journeyFor("moon");
  assert.equal(moon.r1Km, 6_678.137);
  assert.equal(moon.r2Km, 384_400);
  assert.equal(moon.mu, MU_EARTH);
  close(TAU / moon.targetMeanMotion / DAY_S, 27.32, 1e-12);
  assert.ok(TAU / moon.sourceMeanMotion / 60 > 90 && TAU / moon.sourceMeanMotion / 60 < 91);
  for (const id of DESTINATION_IDS.filter((id) => id !== "moon")) assert.equal(journeyFor(id).r1Km, 149_597_870.7);
});

test("analytical next windows hit for every target, both signs of relative motion, and different epochs", () => {
  for (const id of DESTINATION_IDS) {
    const journey = journeyFor(id);
    const period = TAU / Math.abs(journey.targetMeanMotion - journey.sourceMeanMotion) / DAY_S;
    for (const after of [0, 12.45, 300, 100_000]) {
      const window = nextLaunchWindow(journey, after);
      assert.ok(window.day >= after);
      assert.ok(window.waitDays >= 0 && window.waitDays < period + 1e-8);
      const result = assessArrival(journey, window.day);
      assert.equal(result.hit, true, `${id} at ${after}`);
      assert.equal(result.stars, 3);
      close(result.phaseErrorRad, 0, 1e-8);
    }
  }
});

test("waiting at an exact window does not skip to the next one", () => {
  const j = journeyFor("mars");
  const first = nextLaunchWindow(j, 0);
  assert.equal(nextLaunchWindow(j, first.day).waitDays, 0);
});

test("launching half a relative orbit after a good window misses by the target orbit diameter", () => {
  for (const id of DESTINATION_IDS) {
    const j = journeyFor(id);
    const good = nextLaunchWindow(j, 0).day;
    const wrong = good + Math.PI / Math.abs(j.targetMeanMotion - j.sourceMeanMotion) / DAY_S;
    const result = assessArrival(j, wrong);
    assert.equal(result.hit, false);
    assert.equal(result.stars, 0);
    close(result.missKm, 2 * j.r2Km, j.r2Km * 1e-9);
  }
});

test("friendly capture allowance and ratings use the actual angular miss", () => {
  const base = journeyFor("mars");
  const best = nextLaunchWindow(base, 0).day;
  for (const [degrees, expected] of [[0, 3], [1.99, 3], [2.01, 2], [4.99, 2], [5.01, 1], [7.99, 1], [8.01, 0], [-7.99, 1], [-10, 0]] as const) {
    const j = { ...base, targetPhase: base.targetPhase + degrees * DEG };
    const result = assessArrival(j, best);
    assert.equal(result.stars, expected, `${degrees} degrees`);
    assert.equal(result.hit, expected > 0);
    close(result.captureRadiusKm, 2 * j.r2Km * Math.sin(CAPTURE_ANGLE / 2), 1e-7);
  }
});

test("Kepler animation starts and ends at physical orbit tangencies, including inward Venus", () => {
  for (const id of DESTINATION_IDS) {
    const j = journeyFor(id);
    const day = 13.45;
    const start = transferPosition(j, day, 0);
    const end = transferPosition(j, day, 1);
    const source = orbitAngles(j, day).source;
    close(start.radiusKm, j.r1Km, j.r1Km * 1e-10);
    close(end.radiusKm, j.r2Km, j.r2Km * 1e-10);
    close(signedAngle(start.angle - source), 0, 1e-10);
    close(Math.abs(signedAngle(end.angle - source)), Math.PI, 1e-10);
    assert.equal(j.outward, id !== "venus");
    for (const fraction of [0.01, 0.1, 0.25, 0.5, 0.75, 0.99]) {
      const p = transferPosition(j, day, fraction);
      assert.ok(p.radiusKm >= Math.min(j.r1Km, j.r2Km) && p.radiusKm <= Math.max(j.r1Km, j.r2Km));
      close(Math.hypot(p.xKm, p.yKm), p.radiusKm, p.radiusKm * 1e-12);
      // The uncompressed position lies on the ellipse about its focus.
      const trueAnomaly = p.angle - source + (j.outward ? 0 : Math.PI);
      const expectedRadius = j.aKm * (1 - j.eccentricity ** 2) / (1 + j.eccentricity * Math.cos(trueAnomaly));
      close(p.radiusKm, expectedRadius, p.radiusKm * 1e-9);
    }
  }
});

test("a circular equal-radius transfer has zero burns; invalid physical inputs fail clearly", () => {
  const same = hohmannTransfer(7_000, 7_000, MU_EARTH);
  assert.equal(same.eccentricity, 0);
  close(same.totalDeltaVKmS, 0, 1e-12);
  for (const value of [0, -1, NaN, Infinity]) assert.throws(() => hohmannTransfer(value, 1, 1), RangeError);
  assert.throws(() => nextLaunchWindow(journeyFor("mars"), Infinity), RangeError);
});

test("the angle-sampled drawn route and Kepler-timed ship lie on exactly the same curve", () => {
  for (const id of DESTINATION_IDS) {
    const j = journeyFor(id);
    const day = 97.2;
    const departureAngle = orbitAngles(j, day).source;
    for (const fraction of [0.0001, 0.001, 0.01, 0.2, 0.5, 0.9, 0.999, 1]) {
      const timed = transferPosition(j, day, fraction);
      const swept = fraction === 1 ? Math.PI : wrapAngle(timed.angle - departureAngle);
      const drawn = transferPointAtAngle(j, day, swept);
      close(drawn.xKm, timed.xKm, j.r2Km * 1e-9);
      close(drawn.yKm, timed.yKm, j.r2Km * 1e-9);
    }
  }
});
