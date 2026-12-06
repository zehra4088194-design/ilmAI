import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as P from "./physics.ts";

const near = (a: number, b: number, rel = 1e-3, msg?: string) =>
  assert.ok(Math.abs(a - b) <= Math.abs(b) * rel + 1e-300, msg ?? `${a} !~ ${b} (rel ${rel})`);

describe("special relativity", () => {
  it("Lorentz factor known values", () => {
    near(P.lorentzGamma(0), 1);
    near(P.lorentzGamma(0.6), 1.25);
    near(P.lorentzGamma(0.8), 5 / 3);
    near(P.lorentzGamma(0.99), 7.0888, 1e-4);
    near(P.betaFromGamma(P.lorentzGamma(0.9)), 0.9);
  });
  it("velocity addition never exceeds c and matches rapidity addition", () => {
    near(P.addVelocities(0.5, 0.5), 0.8);
    near(P.addVelocities(0.99, 0.99), 0.99995, 1e-5);
    assert.equal(P.addVelocities(1, 0.7), 1);
    near(Math.tanh(P.rapidity(0.6) + P.rapidity(0.7)), P.addVelocities(0.6, 0.7));
    near(P.addVelocities(0.3, 0), 0.3);
  });
  it("time dilation and length contraction invert each other", () => {
    near(P.dilatedTime(1, 0.6), 1.25);
    near(P.contractedLength(100, 0.6), 80);
    near(P.contractedLength(100, 0.99), 14.107, 1e-3);
  });
  it("Doppler", () => {
    near(P.dopplerFactor(0.6), 0.5);
    near(P.dopplerFactor(-0.6), 2);
    near(P.dopplerFactor(0.3) * P.dopplerFactor(-0.3), 1);
  });
  it("twin paradox: 4 ly at 0.8c -> Earth 10 yr, traveller 6 yr", () => {
    const t = P.twinParadox(4, 0.8);
    near(t.earthYears, 10);
    near(t.travelerYears, 6);
    near(t.difference, 4);
  });
  it("accelerated trip: 1 g to 4.24 ly takes ~3.5 yr proper (one-way, brachistochrone)", () => {
    const r = P.acceleratedTrip(4.24, 1);
    assert.ok(r.properYears > 3.3 && r.properYears < 3.7, String(r.properYears));
    assert.ok(r.earthYears > r.properYears && r.earthYears > 5.8 && r.earthYears < 6.2, String(r.earthYears));
  });
  it("interval is invariant under boosts", () => {
    const e = { t: 5, x: 3 };
    const b = P.boost(e.t, e.x, 0.7);
    near(P.interval2(b.t, b.x), P.interval2(e.t, e.x), 1e-12);
    assert.equal(P.interval2(1, 1), 0);
  });
});

describe("Schwarzschild geometry", () => {
  it("r_s of the Sun is 2.95 km and of the Earth 8.87 mm", () => {
    near(P.schwarzschildRadius(P.M_SUN), 2953.25, 1e-3);
    near(P.schwarzschildRadius(5.9722e24), 8.87e-3, 2e-3);
  });
  it("photon sphere, ISCO and shadow ratios", () => {
    const rs = 1000;
    assert.equal(P.photonSphereRadius(rs), 1500);
    assert.equal(P.iscoRadius(rs), 3000);
    near(P.shadowRadius(rs), 2598.076, 1e-6);
  });
  it("clock rates", () => {
    assert.equal(P.staticClockRate(1, 1), 0);
    near(P.staticClockRate(1, 2), Math.SQRT1_2);
    near(P.orbitingClockRate(1, 3), Math.sqrt(0.5)); // r=3rs: sqrt(1-1.5/3)
    assert.equal(P.orbitingClockRate(1, 1.5), 0);
  });
  it("Sun surface: ~2.1e-6 slower, ~67 s per year (neglecting Earth)", () => {
    const s = P.weakFieldShift(P.GM_SUN, P.R_SUN);
    near(s, 2.1223e-6, 1e-3);
    near(s * P.YEAR, 66.97, 5e-3);
  });
  it("neutron star surface (1.4 Msun, 12 km) runs ~19% slow", () => {
    const rs = P.schwarzschildRadius(1.4 * P.M_SUN);
    near(P.staticClockRate(rs, 12000), 0.809, 5e-3);
  });
  it("redshift diverges at the horizon, weak field matches GM/rc^2", () => {
    assert.equal(P.gravRedshift(1, 1), Infinity);
    near(P.gravRedshift(1e-6, 1), 0.5e-6, 1e-3);
  });
  it("circular speed in the lab force law diverges at the photon sphere", () => {
    assert.equal(P.circularSpeedGR(1, 1, 1.5), Infinity);
    near(P.circularSpeedGR(1, 0, 10), Math.sqrt(0.1));
    near(P.localCircularBeta(1, 3), Math.sqrt(1 / 4)); // sqrt(rs/(2(r-rs))) at r=3rs
  });
  it("free-fall proper time from r0 to horizon: Sun-mass hole from 10 rs ~ 0.33 ms... check cycloid formula", () => {
    const rs = P.schwarzschildRadius(P.M_SUN);
    const tau = P.freeFallProperTime(rs, 10 * rs);
    // tau = 0.5*sqrt(r0^3/(rs c^2)) (eta+sin eta); r0=10rs
    const k = 0.5 * Math.sqrt(1000 * rs * rs * rs / (rs * P.C * P.C));
    const eta = Math.acos(0.2 - 1);
    near(tau, k * (eta + Math.sin(eta)), 1e-12);
    assert.ok(tau > 1e-4 && tau < 1e-3, String(tau));
  });
});

describe("orbits, precession, light", () => {
  it("Mercury perihelion precession is ~43 arcsec per century", () => {
    const v = P.perihelionPerCentury(P.GM_SUN, P.MERCURY.a, P.MERCURY.e);
    assert.ok(v > 42.8 && v < 43.2, String(v));
  });
  it("Mercury per-orbit shift ~0.103 arcsec", () => {
    const v = P.perihelionShiftPerOrbit(P.GM_SUN, P.MERCURY.a, P.MERCURY.e) / P.ARCSEC;
    near(v, 0.1038, 5e-3);
  });
  it("Kepler period of Mercury ~87.97 d", () => {
    near(P.keplerPeriod(P.GM_SUN, P.MERCURY.a) / 86400, P.MERCURY.periodDays, 1e-3);
  });
  it("starlight grazing the Sun is deflected 1.75 arcsec", () => {
    near(P.lightDeflection(P.GM_SUN, P.R_SUN) / P.ARCSEC, 1.7512, 2e-3);
  });
  it("Einstein angle: Sun-mass lens at 4 kpc, source at 8 kpc ~ 1.0 mas", () => {
    const kpc = 3.0857e19;
    const t = P.einsteinAngle(P.GM_SUN, 4 * kpc, 8 * kpc) / P.ARCSEC * 1000;
    assert.ok(t > 0.95 && t < 1.05, String(t));
  });
  it("point lens images: u=1 total magnification 3/sqrt5; mu+ - |mu-| = 1; u->0 diverges", () => {
    const r = P.lensImages(1);
    near(r.total, 3 / Math.sqrt(5), 1e-9);
    near(Math.abs(r.mup) - Math.abs(r.mum), 1, 1e-9);
    near(r.xp - Math.abs(r.xm), 1, 1e-9);
    assert.ok(P.lensImages(0.01).total > 50);
    near(P.lensImages(0).xp, 1);
  });
  it("Shapiro delay for a Mars-like superior conjunction is of order 100 µs one-way", () => {
    const d = P.shapiroDelay(P.GM_SUN, 1 * P.AU, 1.52 * P.AU, 2 * P.R_SUN);
    assert.ok(d > 5e-5 && d < 3e-4, String(d));
  });
});

describe("tides", () => {
  it("2 m stretch at the horizon: 10 Msun >> Sgr A* (4.3e6 Msun)", () => {
    const small = P.tidalAtHorizon(10 * P.M_SUN, 2);
    const big = P.tidalAtHorizon(4.3e6 * P.M_SUN, 2);
    assert.ok(small > 1e8 && small < 3e8, String(small));
    assert.ok(big < 0.01, String(big));
    near(P.tidalStretch(10 * P.M_SUN, P.schwarzschildRadius(10 * P.M_SUN), 2), small, 1e-9);
  });
  it("radiusForTidal inverts tidalStretch", () => {
    const m = 10 * P.M_SUN;
    const r = P.radiusForTidal(m, 2, 98);
    near(P.tidalStretch(m, r, 2), 98, 1e-9);
  });
});

describe("Kerr", () => {
  it("horizon and ISCO limits", () => {
    near(P.kerrHorizon(0), 2);
    near(P.kerrHorizon(1), 1);
    near(P.kerrIsco(0), 6, 1e-9);
    near(P.kerrIsco(1, true), 1, 1e-6);
    near(P.kerrIsco(1, false), 9, 1e-6);
    near(P.kerrIsco(0.5, true), 4.233, 2e-3);
  });
  it("ZAMO frame dragging: far field -> 2a/r^3; equals Lense–Thirring", () => {
    near(P.zamoOmega(0.9, 1000), (2 * 0.9) / 1e9, 1e-3);
    assert.equal(P.zamoOmega(0, 5), 0);
    // J = a M^2 G/c: compare in SI for 10 Msun, a*=0.5, r = 1e6 m
    const M = 10 * P.M_SUN, a = 0.5;
    const J = (a * P.G * M * M) / P.C;
    const rg = (P.G * M) / (P.C * P.C);
    const omegaGeo = P.zamoOmega(a, 1e6 / rg) * (P.C / rg);
    near(P.lenseThirring(J, 1e6), omegaGeo, 2e-3);
  });
});

describe("gravitational waves", () => {
  it("GW150914: chirp mass ~28 Msun, f_ISCO ~ 67 Hz for 65 Msun, strain order 1e-21 at 410 Mpc", () => {
    const mc = P.chirpMass(36, 29);
    assert.ok(mc > 27.9 && mc < 28.4, String(mc));
    const fi = P.gwFreqAtIsco(65 * P.M_SUN);
    assert.ok(fi > 66 && fi < 69, String(fi));
    const Mpc = 3.0857e22;
    const h = P.gwStrain(mc * P.M_SUN, 150, 410 * Mpc);
    assert.ok(h > 5e-22 && h < 3e-21, String(h));
  });
  it("time to coalescence from 35 Hz is ~0.2 s for GW150914", () => {
    const t = P.timeToCoalescence(P.chirpMass(36, 29) * P.M_SUN, 35);
    assert.ok(t > 0.1 && t < 0.4, String(t));
  });
  it("Peters: Hulse–Taylor-like separation shrinks as (1-t/T)^(1/4); T scales as a^4", () => {
    near(P.petersSeparation(100, 0, 10), 100);
    assert.equal(P.petersSeparation(100, 10, 10), 0);
    near(P.petersSeparation(100, 5, 10), 100 * Math.pow(0.5, 0.25));
    near(P.petersLifetime(2e9, 30 * P.M_SUN, 30 * P.M_SUN) / P.petersLifetime(1e9, 30 * P.M_SUN, 30 * P.M_SUN), 16);
  });
  it("ringdown of a non-spinning 62 Msun hole: ~195 Hz (spin raises it to ~250), ~3.4 ms damping", () => {
    const r = P.ringdown(62 * P.M_SUN);
    assert.ok(r.fHz > 190 && r.fHz < 200, String(r.fHz));
    assert.ok(r.tauSec > 3e-3 && r.tauSec < 4e-3, String(r.tauSec));
  });
});

describe("light travel and formatting", () => {
  it("Sun–Earth light time is 499 s (8 min 19 s); Moon 1.28 s", () => {
    near(P.lightTime(P.AU), 499.0, 1e-3);
    near(P.lightTime(3.844e8), 1.282, 2e-3);
  });
  it("Voyager 1 is exactly one light-day away at the NASA reference epoch, and further later", () => {
    near(P.lightTime(P.voyager1DistanceM(P.VOYAGER1_REF.epochMs)), 86400, 2e-4);
    assert.ok(P.voyager1DistanceM(P.VOYAGER1_REF.epochMs + 86400e3) > P.VOYAGER1_REF.distM);
  });
  it("fmtDuration picks sensible units", () => {
    assert.equal(P.fmtDuration(499), "8 min 19 s");
    assert.equal(P.fmtDuration(1.282), "1.28 s");
    assert.equal(P.fmtDuration(86400), "24.00 h");
  });
});
