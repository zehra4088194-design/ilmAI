import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEG, OMEGA_EARTH, R_EARTH, SIDEREAL_DAY, MU_EARTH } from "./constants.ts";
import { formatDuration, orbit2D, orbitalPeriod, solveKepler, sunSyncInclination, semiMajorFromPeriod } from "./kepler.ts";
import { OrbitSet } from "./orbitset.ts";
import { ORBIT_TYPES, earthMoonLagrange, sunEarthLagrangeKm } from "./orbit-types.ts";
import { buildCatalog, CONSTELLATIONS, GEO_A, STARLINK_FULL } from "./constellations.ts";
import { gmst, julianDate, moonPosition, sunDirection } from "./astro.ts";

const near = (a: number, b: number, tol: number, msg = "") =>
  assert.ok(Math.abs(a - b) <= tol, `${msg} expected ${b} ± ${tol}, got ${a}`);

describe("periods", () => {
  it("GEO period is one sidereal day (23h56m) at 42,164 km", () => {
    near(GEO_A, 42164, 2);
    near(orbitalPeriod(GEO_A), SIDEREAL_DAY, 0.5);
    assert.equal(formatDuration(orbitalPeriod(GEO_A)), "23 h 56 min");
  });
  it("ISS at 420 km is ~93 minutes", () => {
    const T = orbitalPeriod(R_EARTH + 420) / 60;
    assert.ok(T > 92 && T < 94, `ISS period ${T}`);
  });
  it("GPS (a=26,560 km) is ~11h58m", () => {
    near(orbitalPeriod(26560) / 3600, 11.967, 0.02);
  });
  it("Moon distance gives ~27.3 d", () => {
    near(orbitalPeriod(384400) / 86400, 27.4, 0.2);
  });
});

describe("kepler", () => {
  it("solves Kepler's equation to 1e-10", () => {
    for (const e of [0, 0.1, 0.5, 0.74, 0.95]) {
      for (let M = -3; M <= 3; M += 0.37) {
        const E = solveKepler(M, e);
        near(E - e * Math.sin(E), M, 1e-10, `e=${e} M=${M}`);
      }
    }
  });
  it("orbit2D recovers a circular orbit", () => {
    const r = 7000;
    const v = Math.sqrt(MU_EARTH / r);
    const o = orbit2D(r, 0, 0, v, MU_EARTH);
    near(o.e, 0, 1e-9);
    near(o.periapsis, r, 1e-6);
    near(o.apoapsis, r, 1e-6);
  });
  it("sun-synchronous inclination is ~98.2° at 700 km and ~98.7° at 830 km", () => {
    near(sunSyncInclination(R_EARTH + 700), 98.2, 0.15);
    near(sunSyncInclination(R_EARTH + 830), 98.7, 0.15);
  });
});

describe("OrbitSet", () => {
  it("position/velocity are consistent with vis-viva and round-trip through a state vector", () => {
    const s = new OrbitSet(8);
    const i = s.add(20000, 0.3, 40 * DEG, 25 * DEG, 70 * DEG, 1.1);
    const p = new Float64Array(3),
      v = new Float64Array(3);
    s.position(i, 5000, p);
    s.velocity(i, 5000, v);
    const r = Math.hypot(p[0], p[1], p[2]);
    const sp = Math.hypot(v[0], v[1], v[2]);
    near(sp, Math.sqrt(MU_EARTH * (2 / r - 1 / 20000)), 1e-6);
    const j = s.addFromState(p[0], p[1], p[2], v[0], v[1], v[2], 5000);
    assert.ok(j >= 0);
    near(s.a[j], 20000, 1e-4);
    near(s.e[j], 0.3, 1e-8);
    const q = new Float64Array(3);
    s.position(j, 5000, q);
    near(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), 0, 1e-5);
    s.position(i, 9000, p);
    s.position(j, 9000, q);
    near(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), 0, 1e-3);
  });
  it("circular orbits keep constant radius", () => {
    const s = new OrbitSet(2);
    const i = s.add(7000, 0, 1, 2, 0, 0.3);
    const p = new Float64Array(3);
    for (let t = 0; t < 20000; t += 1313) {
      s.position(i, t, p);
      near(Math.hypot(p[0], p[1], p[2]), 7000, 1e-6);
    }
  });
});

describe("orbit catalog", () => {
  const cat = buildCatalog({ gmst0: 1.0, starlinkDensity: 1 });
  const count = (id: (typeof CONSTELLATIONS)[number]["id"]) => cat.range[id][1] - cat.range[id][0];
  it("has the advertised constellation sizes", () => {
    assert.equal(count("gps"), 31);
    assert.equal(count("galileo"), 27);
    assert.equal(count("glonass"), 24);
    assert.equal(count("beidou"), 30);
    assert.equal(count("iridium"), 66);
    assert.equal(count("geo"), 540);
    assert.equal(count("starlink"), STARLINK_FULL);
    assert.ok(STARLINK_FULL > 5000);
  });
  it("GEO satellites stay fixed over the ground", () => {
    const i = cat.range.geo[0];
    const p = new Float64Array(3),
      q = new Float64Array(3);
    cat.set.position(i, 0, p);
    cat.set.position(i, 40000, q);
    // longitude = atan2 - gmst
    const lon0 = Math.atan2(p[1], p[0]) - 1.0;
    const lon1 = Math.atan2(q[1], q[0]) - (1.0 + OMEGA_EARTH * 40000);
    near(Math.cos(lon0), Math.cos(lon1), 1e-3);
    near(Math.sin(lon0), Math.sin(lon1), 1e-3);
  });
  it("GPS period ≈ 11h58m", () => {
    near(cat.set.period(cat.range.gps[0]) / 3600, 11.97, 0.05);
  });
  it("density slider thins the swarm", () => {
    const thin = buildCatalog({ gmst0: 0, starlinkDensity: 0.25 });
    const n = thin.range.starlink[1] - thin.range.starlink[0];
    assert.ok(n > 1000 && n < STARLINK_FULL / 2, `thin ${n}`);
  });
});

describe("orbit types", () => {
  it("Molniya is ~12 h and Tundra ~24 h at 63.4°", () => {
    const m = ORBIT_TYPES.find((o) => o.id === "molniya")!;
    const t = ORBIT_TYPES.find((o) => o.id === "tundra")!;
    near(m.period / 3600, 11.97, 0.4);
    near(t.period / 3600, 23.9, 0.5);
    near(m.incDeg, 63.4, 1e-9);
  });
  it("SSO inclination is retrograde ~98°", () => {
    const s = ORBIT_TYPES.find((o) => o.id === "sso")!;
    assert.ok(s.incDeg > 97.5 && s.incDeg < 99);
  });
  it("GTO apogee speed is ~1.6 km/s and needs ~1.5 km/s to circularise", () => {
    const g = ORBIT_TYPES.find((o) => o.id === "gto")!;
    near(g.apogeeSpeed, 1.6, 0.05);
  });
});

describe("Lagrange points", () => {
  it("Earth–Moon L1/L2 are ~326,000 / ~449,000 km from Earth", () => {
    const L = earthMoonLagrange(384400);
    const l1 = L.find((p) => p.id === "L1")!;
    const l2 = L.find((p) => p.id === "L2")!;
    const l3 = L.find((p) => p.id === "L3")!;
    near(l1.along, 326400, 1500);
    near(l2.along, 448900, 1500);
    near(Math.abs(l3.along), 381700, 1500);
  });
  it("Sun–Earth L1/L2 are ~1.5 million km from Earth", () => {
    const L = sunEarthLagrangeKm();
    near(L.L1, 1.5e6, 0.02e6);
    near(L.L2, 1.5e6, 0.02e6);
  });
});

describe("astro", () => {
  it("sun direction is a unit vector and equinox is near +x", () => {
    const jd = julianDate(Date.UTC(2026, 2, 20, 12));
    const s = new Float64Array(3);
    sunDirection(jd, s);
    near(Math.hypot(s[0], s[1], s[2]), 1, 1e-9);
    assert.ok(s[0] > 0.99);
  });
  it("Moon distance stays within 356,000-407,000 km", () => {
    const m = new Float64Array(3);
    for (let d = 0; d < 60; d += 3) {
      moonPosition(2461000 + d, m);
      const r = Math.hypot(m[0], m[1], m[2]);
      assert.ok(r > 355000 && r < 407500, `${r}`);
    }
  });
  it("gmst is in [0, 2π)", () => {
    const g = gmst(julianDate(Date.now()));
    assert.ok(g >= 0 && g < 2 * Math.PI);
  });
  it("semiMajorFromPeriod inverts orbitalPeriod", () => {
    near(semiMajorFromPeriod(orbitalPeriod(12345)), 12345, 1e-6);
  });
});
