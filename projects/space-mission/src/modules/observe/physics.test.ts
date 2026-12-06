import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as P from "./physics.ts";
import * as S from "./spectra.ts";
import * as M from "./missions.ts";

const near = (a: number, b: number, rel = 0.02) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, `${a} not within ${rel * 100}% of ${b}`);

describe("blackbody", () => {
  it("Wien peak of the Sun is ~502 nm and of the CMB ~1.06 mm", () => {
    near(P.wienPeak(5772) * 1e9, 502, 0.005);
    near(P.wienPeak(2.725), 1.063e-3, 0.005);
  });
  it("Planck peaks where Wien says", () => {
    const T = 8000;
    let best = 0, bl = 0;
    for (let l = 100e-9; l < 3000e-9; l += 1e-9) {
      const b = P.planckRadiance(l, T);
      if (b > best) { best = b; bl = l; }
    }
    near(bl, P.wienPeak(T), 0.01);
  });
  it("Stefan-Boltzmann: Sun luminosity from R and T", () => {
    const L = 4 * Math.PI * P.R_SUN ** 2 * P.surfaceFlux(P.T_SUN);
    near(L, P.L_SUN, 0.01);
    near(P.luminositySolar(1, P.T_SUN), 1, 1e-9);
    near(P.luminositySolar(1, 2 * P.T_SUN), 16, 1e-9);
  });
  it("B-V to temperature gives the Sun's ~5780 K at 0.65", () => near(P.bvToTemp(0.65), 5778, 0.01));
  it("colour goes red -> blue with temperature", () => {
    const cool = P.blackbodyRGB(3000), hot = P.blackbodyRGB(20000);
    assert.ok(cool[0] > cool[2]);
    assert.ok(hot[2] >= hot[0]);
  });
});

describe("Doppler and cosmology", () => {
  it("Doppler small-v limit and inverse", () => {
    near(P.dopplerWavelength(656.28, 3e6), 656.28 * (1 + 0.01), 0.001);
    near(P.velocityFromZ(0.01), 2.98e6, 0.01);
    near(P.velocityFromZ(P.redshift(P.dopplerWavelength(500, 1e7), 500)), 1e7, 1e-9);
  });
  it("Hubble law", () => {
    assert.equal(P.hubbleVelocity(100, 70), 7000);
    near(P.distanceLowZ(0.01, 70), 42.8, 0.01);
  });
  it("comoving distance at z=1 (H0=70, Om=0.3) is ~3300 Mpc and lookback ~7.7 Gyr", () => {
    near(P.comovingDistanceMpc(1, 70, 0.3), 3303, 0.01);
    near(P.lookbackTimeGyr(1, 70, 0.3), 7.9, 0.04);
    near(P.luminosityDistanceMpc(1, 70, 0.3), 6606, 0.01);
  });
});

describe("distance ladder", () => {
  it("parallax: Proxima 0.7687 arcsec -> 1.30 pc", () => near(P.parallaxToPc(0.7687), 1.301, 0.001));
  it("parallax error grows as d^2", () => near(P.parallaxDistanceError(0.01, 0.0001), 1, 1e-9));
  it("distance modulus roundtrip", () => near(P.distanceFromModulus(P.modulusFromDistance(1234) + 0, 0), 10 ** (P.modulusFromDistance(1234) / 5 + 1), 1e-9));
  it("Cepheid: delta Cep (P=5.37 d, V~3.95) is ~290 pc", () => {
    near(P.cepheidAbsMag(10), -4.05, 1e-9);
    const d = P.distanceFromModulus(3.95, P.cepheidAbsMag(5.37));
    assert.ok(d > 250 && d < 330, String(d));
  });
  it("0.1 mag error -> 4.6% distance error", () => near(P.fracDistErrFromMag(0.1), 0.046, 0.01));
});

describe("exoplanet detection", () => {
  it("Earth transit depth, probability and duration", () => {
    near(P.transitDepth(P.R_EARTH, P.R_SUN), 8.4e-5, 0.02);
    near(P.transitProbability(1, 1), 0.00465, 0.01);
    near(P.transitDurationHours(365.25, 1, 1, 0), 12.98, 0.02);
  });
  it("Jupiter depth ~1%", () => near(P.transitDepth(P.R_JUP, P.R_SUN), 0.0106, 0.03));
  it("transit light curve is flat outside and at depth inside", () => {
    assert.equal(P.transitFlux(0.1, 1, 3, 0.2, 0.01, 0.1), 1);
    near(P.transitFlux(1, 1, 3, 0.2, 0.01, 0.1), 0.99, 1e-9);
    near(P.transitFlux(4, 1, 3, 0.2, 0.01, 0.1), 0.99, 1e-9); // second transit
  });
  it("RV: Jupiter 12.5 m/s, Earth 0.09 m/s, 51 Peg b ~56 m/s", () => {
    near(P.rvSemiAmplitude(1, 1, 4332.6), 12.5, 0.02);
    near(P.rvSemiAmplitude(P.M_EARTH / P.M_JUP, 1, 365.25), 0.0895, 0.02);
    near(P.rvSemiAmplitude(0.47, 1.1, 4.23), 55.9, 0.03);
  });
  it("RV inversion roundtrips", () => {
    const K = P.rvSemiAmplitude(2.3, 0.9, 40, 0.1);
    near(P.minMassFromK(K, 0.9, 40, 0.1), 2.3, 1e-4);
  });
  it("astrometry: Jupiter around Sun at 10 pc ~0.5 mas", () => near(P.astrometricSignatureMas(1, 1, 5.2, 10), 0.497, 0.01));
  it("microlensing Einstein angle and magnification", () => {
    near(P.einsteinAngleMas(0.3, 4, 8), 0.553, 0.01);
    near(P.microlensMagnification(1), 1.342, 0.001);
    assert.ok(P.microlensMagnification(0.1) > 10);
  });
});

describe("binaries, resolution, GW", () => {
  it("Sirius A+B ~3.0 solar masses", () => near(P.binaryTotalMass(7.5, 0.3792, 50.1), 3.08, 0.03));
  it("mass split satisfies m1 a1 = m2 a2", () => {
    const [m1, m2] = P.binaryMasses(3, 0.6, 1.2);
    near(m1 * 0.6, m2 * 1.2, 1e-9);
    near(m1 + m2, 3, 1e-9);
  });
  it("diffraction limits", () => {
    near(P.radToArcsec(P.diffractionLimitRad(550e-9, 2.4)), 0.0576, 0.02);
    near(P.radToArcsec(P.diffractionLimitRad(1.3e-3, 1.07e7)) * 1e6, 30.8, 0.03); // 1.22 factor; lambda/B gives ~25 uas
  });
  it("GW150914: chirp mass ~28 and ~0.2 s from 35 Hz", () => {
    near(P.chirpMass(36, 29), 28.1, 0.02);
    near(P.timeToMerger(35, 28.3), 0.185, 0.05);
    near(P.gwFrequency(P.timeToMerger(35, 28.3), 28.3), 35, 1e-6);
  });
  it("ISCO frequency of 65 Msun ~68 Hz; chirp rises monotonically", () => {
    near(P.fIsco(65), 67.7, 0.02);
    const w = P.chirpWaveform(36, 29, 30, 800);
    for (let i = 1; i < w.f.length; i++) assert.ok(w.f[i] >= w.f[i - 1]);
    assert.ok(Math.max(...w.h) <= 1.0000001);
  });
});

describe("spectra", () => {
  it("class thresholds", () => {
    assert.equal(S.classFromTemp(5772), "G");
    assert.equal(S.classFromTemp(3300), "M");
    assert.equal(S.classFromTemp(9500), "A");
    assert.equal(S.classFromTemp(40000), "O");
  });
  it("Balmer strongest in A, He II only in O, TiO only in M", () => {
    assert.ok(S.lineStrength("H", 9500) > S.lineStrength("H", 5800));
    assert.ok(S.lineStrength("H", 9500) > S.lineStrength("H", 30000));
    assert.ok(S.lineStrength("He+", 38000) > 0.3 && S.lineStrength("He+", 5800) < 0.01);
    assert.ok(S.lineStrength("TiO", 3200) > 0.4 && S.lineStrength("TiO", 6000) < 0.02);
  });
  it("identifier finds Ca, Na and H in a solar spectrum", () => {
    const f = S.absorptionSpectrum(5800, 1100);
    const ids = S.identifyElements(S.findDips(f)).map((x) => x.el);
    assert.ok(ids.includes("Ca+"), ids.join());
    assert.ok(ids.includes("H"), ids.join());
  });
  it("identifier needs the redshift", () => {
    const f = S.absorptionSpectrum(9500, 1100, 0.01);
    const dips = S.findDips(f);
    const hits0 = S.identifyElements(dips, 0, 1).find((x) => x.el === "H")?.hits ?? 0;
    const hits1 = S.identifyElements(dips, 0.01, 1).find((x) => x.el === "H")?.hits ?? 0;
    assert.ok(hits1 > hits0);
  });
  it("emission spectrum peaks at [O III] 500.7 or Hα", () => {
    const e = S.emissionSpectrum(1100);
    const i = e.indexOf(Math.max(...e));
    const nm = S.SPEC_MIN + ((S.SPEC_MAX - S.SPEC_MIN) * i) / 1099;
    assert.ok(Math.abs(nm - 500.68) < 2 || Math.abs(nm - 656.28) < 2 || Math.abs(nm - 658.34) < 2 || Math.abs(nm - 486.13) < 2);
  });
});

describe("missions", () => {
  it("identify case is deterministic and its class matches the temperature", () => {
    const a = M.makeIdentify(42), b = M.makeIdentify(42);
    assert.deepEqual(a, b);
    assert.equal(S.classFromTemp(a.T), a.cls);
  });
  it("cepheid truth recovers from m and period", () => {
    const c = M.makeCepheid(7);
    near(P.distanceFromModulus(c.m, P.cepheidAbsMag(c.period)), c.trueDistPc, 1e-9);
    assert.ok(M.checkDistance(c.trueDistPc * 1.1, c.trueDistPc));
    assert.ok(!M.checkDistance(c.trueDistPc * 1.3, c.trueDistPc));
  });
  it("transit case: dip depth equals (Rp/Rs)^2 and checker accepts the truth", () => {
    const c = M.makeTransit(11);
    const min = Math.min(...c.flux);
    assert.ok(1 - min > (c.rpOverRs ** 2) * 0.5);
    const r = M.checkTransit(c.period, M.checkTransit(1, 1, c).truthRp, c);
    assert.ok(r.ok);
  });
  it("binary answer matches the hidden masses to rounding", () => {
    const c = M.makeBinary(5);
    const a = M.binaryAnswer(c);
    near(a.total, c.total, 0.05);
    near(a.m1 / a.m2, c.m1 / c.m2, 0.08);
  });
});

describe("optics", () => {
  it("Airy pattern: peak 1, first zero at x = 3.8317 (theta = 1.22 lambda/D)", () => {
    near(P.airy(0), 1, 1e-9);
    assert.ok(P.airy(3.8317) < 1e-6);
    near(3.8317 / Math.PI, 1.2197, 0.001);
    assert.ok(P.airy(5.1356) > 0 && P.airy(5.1356) < 0.02); // first ring is ~1.7%
  });
});
