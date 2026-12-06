import test from "node:test";
import assert from "node:assert/strict";
import * as P from "./physics.ts";
import * as N from "./nbody.ts";

const close = (a: number, b: number, rel = 1e-3, msg?: string) =>
  assert.ok(Math.abs(a - b) <= rel * Math.max(Math.abs(b), 1e-30), `${msg ?? ""} got ${a}, want ${b}`);
const { sun, earth, jupiter } = P.BODIES;

test("circular and escape speed: Earth surface and LEO", () => {
  close(P.circularSpeed(earth.mu, earth.r), 7905, 2e-3);
  close(P.escapeSpeed(earth.mu, earth.r), 11186, 2e-3);
  close(P.escapeSpeed(earth.mu, 1e7), Math.SQRT2 * P.circularSpeed(earth.mu, 1e7), 1e-12);
});
test("vis-viva reduces to circular speed when a = r, 0 at apoapsis of degenerate", () => {
  close(P.visViva(sun.mu, P.AU, P.AU), 29784.7, 1e-3);
  assert.equal(P.visViva(sun.mu, 1, 0.5), 0);
});
test("conic classification from speed at a point", () => {
  const r = 7e6;
  const vc = P.circularSpeed(earth.mu, r);
  const ve = P.escapeSpeed(earth.mu, r);
  assert.equal(P.classifyConic(P.eccentricity(earth.mu, r, vc)), "circle");
  assert.equal(P.classifyConic(P.eccentricity(earth.mu, r, vc * 1.1)), "ellipse");
  assert.equal(P.classifyConic(P.eccentricity(earth.mu, r, ve)), "parabola");
  assert.equal(P.classifyConic(P.eccentricity(earth.mu, r, ve * 1.1)), "hyperbola");
  assert.ok(P.semiMajorFromState(earth.mu, r, ve * 1.2) < 0);
  assert.equal(P.semiMajorFromState(earth.mu, r, ve), Infinity);
  // e consistent with periapsis: launching tangentially at 1.2 vc -> rp = r
  const a = P.semiMajorFromState(earth.mu, r, vc * 1.1);
  close(P.periapsis(a, P.eccentricity(earth.mu, r, vc * 1.1)), r, 1e-9);
});
test("Kepler III: Earth ~365.25 d, Mars ~687 d, constant T^2/a^3", () => {
  close(P.period(sun.mu, P.AU) / 86400, 365.25, 2e-3);
  close(P.period(sun.mu, 1.523679 * P.AU) / 86400, 686.98, 2e-3);
  const k = (a: number) => P.period(sun.mu, a) ** 2 / a ** 3;
  close(k(P.AU), k(5.2 * P.AU), 1e-12);
  close(k(P.AU), P.keplerConstant(sun.mu), 1e-12);
});
test("Kepler II: equal areas — numeric sweep over equal time intervals", () => {
  const e = 0.6;
  const a = 1;
  const mu = 1;
  const T = P.period(mu, a);
  const area = (t0: number, t1: number) => {
    let A = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const ta = t0 + ((t1 - t0) * i) / N;
      const tb = t0 + ((t1 - t0) * (i + 1)) / N;
      const nu = (t: number) => P.trueFromEccentric(P.solveKepler((2 * Math.PI * t) / T, e), e);
      const na = nu(ta);
      const nb = nu(tb);
      const ra = P.radiusAt(a, e, na);
      const rb = P.radiusAt(a, e, nb);
      A += 0.5 * ra * rb * Math.sin(nb - na);
    }
    return A;
  };
  const dt = T / 20;
  const near = area(-dt / 2, dt / 2);
  const far = area(T / 2 - dt / 2, T / 2 + dt / 2);
  close(near, far, 1e-4);
  close(near / dt, P.arealVelocity(P.angularMomentum(mu, a, e)), 1e-4);
});
test("Kepler equation solver round trip", () => {
  for (const e of [0, 0.3, 0.9, 0.99]) {
    for (const M of [0.1, 1, 3, 5.5]) {
      const E = P.solveKepler(M, e);
      close(E - e * Math.sin(E), M, 1e-10);
    }
  }
});
test("Hohmann Earth->Mars: dv ~2.94+2.65 km/s, 259 d", () => {
  const h = P.hohmann(sun.mu, P.AU, 1.523679 * P.AU);
  close(h.dv1, 2945, 5e-3);
  close(h.dv2, 2649, 5e-3);
  close(h.time / 86400, 258.9, 3e-3);
  close(P.hohmannLeadAngle(P.AU, 1.523679 * P.AU) * 180 / Math.PI, 44.3, 5e-3);
});
test("Hohmann 300 km LEO->GEO ~3.89 km/s total, 5.3 h", () => {
  const h = P.hohmann(earth.mu, 6.678e6, 4.2164e7);
  close(h.dv1, 2426, 1e-2);
  close(h.dv2, 1467, 1e-2);
  close(h.total, 3893, 5e-3);
  close(h.time / 3600, 5.27, 1e-2);
});
test("bi-elliptic: infinite-apoapsis crossover at r2/r1 = 11.94; any rb > r2 wins above 15.58", () => {
  for (const [ratio, better] of [[8, false], [11, false], [12.5, true], [20, true], [100, true]] as const) {
    const h = P.hohmann(1, 1, ratio).total;
    const b = P.biElliptic(1, 1, ratio, 1e7).total;
    assert.equal(b < h, better, `ratio ${ratio}: hohmann ${h} bielliptic ${b}`);
  }
  for (const ratio of [16, 25, 60]) assert.ok(P.biElliptic(1, 1, ratio, ratio * 1.2).total < P.hohmann(1, 1, ratio).total);
  // between 11.94 and 15.58 a modest rb loses while a huge one wins
  assert.ok(P.biElliptic(1, 1, 13, 15).total > P.hohmann(1, 1, 13).total);
  // bi-elliptic with rb = r2 is Hohmann
  close(P.biElliptic(1, 1, 5, 5).total, P.hohmann(1, 1, 5).total, 1e-12);
});
test("plane change: 28.5 deg at LEO speed, and 60 deg costs v", () => {
  close(P.planeChange(7660, (28.5 * Math.PI) / 180), 3773, 2e-3);
  close(P.planeChange(1000, Math.PI / 3), 1000, 1e-12);
});
test("rocket equation and staging", () => {
  close(P.rocketDv(450, 100, 10), 450 * P.G0 * Math.log(10), 1e-12);
  close(P.massRatioFor(P.rocketDv(320, 5, 1), 320), 5, 1e-12);
  const one = P.stagingDv([{ dry: 9, prop: 90, isp: 350 }], 1);
  const two = P.stagingDv([{ dry: 6, prop: 60, isp: 300 }, { dry: 3, prop: 30, isp: 350 }], 1);
  assert.ok(two.total > one.total * 1.0);
  close(two.m0, 100, 1e-12);
  assert.equal(two.perStage.length, 2);
  // staging adds up: second stage sees only payload on top
  close(two.perStage[1], P.rocketDv(350, 1 + 3 + 30, 1 + 3), 1e-12);
});
test("Oberth: same dv gives more energy at higher speed; v_inf from periapsis burn", () => {
  assert.ok(P.oberthEnergyGain(11000, 1000) > P.oberthEnergyGain(1000, 1000) * 5);
  const rp = jupiter.r * 1.5; // deep in the well
  const vpar = P.escapeSpeed(jupiter.mu, rp);
  const high = P.vInfAfterBurn(jupiter.mu, rp, vpar, 1000);
  const rfar = jupiter.r * 50;
  const vfar = P.escapeSpeed(jupiter.mu, rfar);
  const low = P.vInfAfterBurn(jupiter.mu, rfar, vfar, 1000);
  assert.ok(high > low);
  close(high * high, 2 * 1000 * vpar + 1000 * 1000, 1e-9);
});
test("gravity assist: |v_inf| preserved in planet frame, Jupiter turn angle sane; Voyager-like gain", () => {
  const vJ = 13060;
  const vs: [number, number] = [-9000, 0]; // spacecraft heading against planet motion (head-on)
  const vp: [number, number] = [0, vJ];
  const vinf0 = Math.hypot(vs[0] - vp[0], vs[1] - vp[1]);
  const delta = P.flybyTurnAngle(jupiter.mu, jupiter.r * 5, vinf0);
  const out = P.gravityAssist(vs, vp, delta, 1);
  close(Math.hypot(out[0] - vp[0], out[1] - vp[1]), vinf0, 1e-12);
  assert.ok(delta > 0 && delta < Math.PI);
  // Closer flyby bends more
  assert.ok(P.flybyTurnAngle(jupiter.mu, jupiter.r * 2, vinf0) > delta);
  // A 180 degree turn of a head-on approach gains 2*vp in speed
  const full = P.gravityAssist([0, -5000], [0, 13000], Math.PI, 1);
  // v_inf = 18 km/s reversed -> speed = 13 + 18 = 31 km/s: gain of exactly 2 v_planet
  close(Math.hypot(full[0], full[1]), 31000, 1e-12);
});
test("Lagrange points: Earth-Moon and Sun-Earth", () => {
  const mu = 0.01215058560962404; // Earth-Moon
  const L = P.lagrangeCollinear(mu);
  close(L.L1, 0.8369, 1e-3);
  close(L.L2, 1.1557, 1e-3);
  close(L.L3, -1.0051, 1e-3);
  const se = P.lagrangeApprox(P.AU, 1.989e30, 5.972e24);
  close(se / 1e9, 1.5, 0.02); // ~1.5 million km
});
test("Routh stability criterion for Trojans", () => {
  close(P.ROUTH_MU, 0.0385209, 1e-4);
  assert.ok(P.trojanStable(1.989e30, 1.898e27)); // Sun-Jupiter
  assert.ok(P.trojanStable(5.972e24, 7.342e22)); // Earth-Moon (81:1)
  assert.ok(!P.trojanStable(1, 0.5));
});
test("Hill sphere: Earth ~1.5 million km; Moon orbit inside", () => {
  close(P.hillRadius(P.AU, 5.972e24, 1.989e30) / 1e9, 1.5, 0.02);
  assert.ok(P.hillRadius(P.AU, 5.972e24, 1.989e30) > 3.844e8);
});
test("Roche limit: Earth-Moon-density fluid ~ 18 400 km; rigid smaller", () => {
  const f = P.rocheLimit(6.371e6, 5514, 3344, true);
  close(f / 1e3, 18470, 0.02);
  assert.ok(P.rocheLimit(6.371e6, 5514, 3344, false) < f);
});
test("Roche lobe (Eggleton): q=1 -> 0.38", () => {
  close(P.rocheLobeRadius(1), 0.3789, 2e-3);
  assert.ok(P.rocheLobeRadius(10) > P.rocheLobeRadius(1));
});
test("tidal acceleration: Moon on Earth ~1.1e-6 m/s^2", () => {
  close(P.tidalAccel(7.342e22, 6.371e6, 3.844e8), 1.1e-6, 0.05);
});
test("tidal heating of Io ~1e14 W order", () => {
  const p = P.tidalHeating(1.898e27, 1.8216e6, 4.218e8, 0.0041, 0.015 / 1);
  assert.ok(p > 1e13 && p < 1e15, `P=${p}`);
});
test("tidal locking time: Moon locks fast, far moons slowly", () => {
  const t = P.lockingTimescale(2 * Math.PI / 36000, 3.844e8, 7.342e22, 5.972e24, 1.737e6, 100, 0.03);
  assert.ok(t > 1e6 && t < 1e11);
  const far = P.lockingTimescale(2 * Math.PI / 36000, 2 * 3.844e8, 7.342e22, 5.972e24, 1.737e6, 100, 0.03);
  close(far / t, 64, 1e-9);
});
test("GR precession of Mercury ~43 arcsec/century", () => {
  const a = 5.7909e10;
  const e = 0.2056;
  const perOrbit = P.gr1Precession(sun.mu, a, e);
  const orbitsPerCentury = (100 * 365.25 * 86400) / P.period(sun.mu, a);
  close((perOrbit * orbitsPerCentury * 180 / Math.PI) * 3600, 43, 0.02);
});
test("Kozai: critical inclination 39.2 deg; e_max formula", () => {
  close((P.KOZAI_CRIT * 180) / Math.PI, 39.2315, 1e-4);
  assert.ok(P.kozaiActive(60 * Math.PI / 180));
  assert.ok(!P.kozaiActive(20 * Math.PI / 180));
  close(P.kozaiMaxEcc(85 * Math.PI / 180), Math.sqrt(1 - (5 / 3) * Math.cos(85 * Math.PI / 180) ** 2), 1e-12);
  assert.equal(P.kozaiMaxEcc(20 * Math.PI / 180), 0);
});
test("resonances: Kirkwood 3:1 at 2.50 AU, 2:1 at 3.28, Pluto 3:2 at 39.4 AU", () => {
  close(P.resonanceA(5.2026, 3, 1), 2.5, 5e-3 + 0.01);
  close(P.resonanceA(5.2026, 2, 1), 3.28, 5e-3);
  close(P.resonanceA(5.2026, 5, 2), 2.82, 5e-3);
  close(P.resonanceA(30.07, 2, 3) , 39.4, 5e-3); // Pluto inner? 3 Neptune orbits : 2 Pluto orbits
});
test("Laplace resonance of Io-Europa-Ganymede: mean motions combine to ~0", () => {
  const n = P.GALILEAN.map((g) => 360 / g.periodDays);
  const combo = P.laplaceCombo(n[0], n[1], n[2]);
  assert.ok(Math.abs(combo) < 1e-3, `combo ${combo} deg/day`);
  close(P.GALILEAN[1].periodDays / P.GALILEAN[0].periodDays, 2, 3e-2);
  close(P.GALILEAN[2].periodDays / P.GALILEAN[1].periodDays, 2, 1.5e-2);
});
test("Kepler III on Galilean moons from Jupiter mu", () => {
  for (const g of P.GALILEAN) close(P.period(jupiter.mu, g.a) / 86400, g.periodDays, 5e-3, g.name);
});
test("figure-eight: closes after one period, E and L conserved, momentum zero", () => {
  const b = N.figureEight();
  const e0 = N.energy(b);
  const s0 = Float64Array.from(b.s);
  const steps = 6000;
  for (let i = 0; i < steps; i++) N.step(b, N.FIGURE8_PERIOD / steps, "rk4");
  let d = 0;
  for (let i = 0; i < s0.length; i++) d = Math.max(d, Math.abs(b.s[i] - s0[i]));
  // bodies chase each other so the full configuration is permuted by a third of a period; after T it returns
  assert.ok(d < 1e-5, `closure ${d}`);
  close(N.energy(b), e0, 1e-8);
  assert.ok(Math.abs(N.angularMomentumZ(b)) < 1e-6);
  const [px, py] = N.momentum(b);
  assert.ok(Math.hypot(px, py) < 1e-9);
});
test("integrators: RK4 << leapfrog << Euler energy drift (Kepler orbit e=0.5)", () => {
  const mk = () => N.makeSystem([1, 1e-9], [[0, 0], [1, 0]], [[0, 0], [0, Math.sqrt(0.5)]]);
  const T = 40 * Math.PI;
  const dt = 0.01;
  const eu = N.energyDrift(mk(), dt, T, "euler");
  const lf = N.energyDrift(mk(), dt, T, "leapfrog");
  const rk = N.energyDrift(mk(), dt, T, "rk4");
  assert.ok(eu > 100 * lf, `euler ${eu} leapfrog ${lf}`);
  assert.ok(rk < 1e-4, `rk4 ${rk}`);
  assert.ok(lf < 5e-2, `lf ${lf}`);
});
test("leapfrog is bounded (symplectic) while Euler grows", () => {
  const mk = () => N.makeSystem([1, 1e-9], [[0, 0], [1, 0]], [[0, 0], [0, 1]]);
  const a = N.energyDrift(mk(), 0.02, 200, "leapfrog");
  const b = N.energyDrift(mk(), 0.02, 2000, "leapfrog");
  assert.ok(b < 3 * a + 1e-9, `short ${a} long ${b}`);
  const c = N.energyDrift(mk(), 0.02, 2, "euler");
  const d = N.energyDrift(mk(), 0.02, 12, "euler");
  assert.ok(d > 3 * c, `euler short ${c} long ${d}`);
  assert.ok(d > 1e5 * b, `euler ${d} vs leapfrog ${b}`);
});
test("three-body chaos: generic trio diverges exponentially, figure-eight does not", () => {
  const lyChaos = N.lyapunov(N.chaoticTrio(), 0.001, 20);
  const lyEight = N.lyapunov(N.figureEight(), 0.002, 20);
  assert.ok(lyChaos > 0.2, `chaos ${lyChaos}`);
  assert.ok(lyEight < lyChaos, `eight ${lyEight}`);
});

import * as C from "./cr3bp.ts";
test("combined burn is cheaper than separate plane change + circularisation", () => {
  const di = (28.5 * Math.PI) / 180;
  const combined = P.combinedBurn(1500, 3000, di);
  assert.ok(combined < Math.abs(3000 - 1500) + P.planeChange(1500, di));
  close(P.combinedBurn(1000, 1000, Math.PI / 3), 1000, 1e-12);
  assert.equal(P.combinedBurn(1000, 2000, 0), 1000);
});
test("J2: Sun-synchronous inclination at 800 km ~98.6 deg; ISS regresses ~ -5 deg/day", () => {
  const a = 6.371e6 + 8e5;
  close((P.sunSyncInclination(earth.mu, 6.378137e6, P.EARTH_J2, a) * 180) / Math.PI, 98.6, 3e-3);
  const rate = P.j2NodalRate(earth.mu, 6.378137e6, P.EARTH_J2, 6.371e6 + 4.2e5, 0, (51.6 * Math.PI) / 180);
  close((rate * 86400 * 180) / Math.PI, -5.0, 0.03);
});
test("Kozai secular equations conserve sqrt(1-e^2) cos i and reach e_max = sqrt(1 - 5/3 cos^2 i0)", () => {
  const i0 = (65 * Math.PI) / 180;
  const run = P.kozaiRun(0.02, i0, Math.PI / 4, 8, 0.002);
  close(run.maxE, P.kozaiMaxEcc(i0), 0.03);
  const q = (e: number, i: number) => Math.sqrt(1 - e * e) * Math.cos(i);
  const q0 = q(run.e[0], run.i[0]);
  for (let k = 0; k < run.e.length; k++) close(q(run.e[k], run.i[k]), q0, 5e-3);
  // below the critical inclination eccentricity does not grow
  const low = P.kozaiRun(0.02, (25 * Math.PI) / 180, Math.PI / 4, 8, 0.002);
  assert.ok(low.maxE < 0.05);
});
test("Pluto: Keplerian 3:2 phasing keeps Neptune >~ 17 AU away; wrong phase can bring them close", () => {
  const sep = P.minPlutoNeptuneSeparation(Math.PI);
  assert.ok(sep > 14 && sep < 22, `sep ${sep}`);
  let worst = Infinity;
  for (let k = 0; k < 24; k++) worst = Math.min(worst, P.minPlutoNeptuneSeparation((k * Math.PI) / 12));
  assert.ok(worst < 2, `worst ${worst}`);
  // Pluto period 3/2 of Neptune's
  close(P.PLUTO.period / P.NEPTUNE.period, 1.5, 3e-3);
});
test("pendulum resonance model: separatrix, break kick and Delta a scale", () => {
  const w0 = (2 * Math.PI) / 20000;
  const amp = (82 * Math.PI) / 180;
  assert.ok(!P.isCirculating(0, Math.sqrt(2 * (1 - Math.cos(amp))) * w0, w0));
  const k = P.kickToBreak(w0, amp);
  const vmax = Math.sqrt(2 * (1 - Math.cos(amp))) * w0;
  assert.ok(P.isCirculating(0, vmax + k * 1.001, w0));
  assert.ok(!P.isCirculating(0, vmax + k * 0.99, w0));
  const nP = (2 * Math.PI) / P.PLUTO.period;
  const da = Math.abs(P.deltaAForPhiRate(P.PLUTO.a, nP, k));
  assert.ok(da > 0.01 && da < 0.5, `da ${da}`);
});
test("CR3BP: Jacobi constant conserved, Lagrange points are equilibria", () => {
  const mu = 0.01215;
  const s: C.CR = { x: 0.5, y: 0.2, vx: -0.1, vy: 0.3 };
  const c0 = C.jacobi(mu, s);
  for (let i = 0; i < 5000; i++) C.stepCR(mu, s, 1e-3);
  close(C.jacobi(mu, s), c0, 1e-8);
  const eq = C.equilibria(mu);
  const out: [number, number] = [0, 0];
  for (const k of ["L1", "L2", "L3", "L4", "L5"] as const) {
    C.accel(mu, eq[k][0], eq[k][1], 0, 0, out);
    assert.ok(Math.hypot(out[0], out[1]) < 1e-8, `${k} ${out}`);
  }
  close(eq.L1[0], 0.8369, 1e-3);
  close(eq.L2[0], 1.1557, 1e-3);
});
test("CR3BP L4 stability: stays near L4 for Sun-Jupiter, escapes for mu = 0.2", () => {
  const run = (mu: number) => {
    const eq = C.equilibria(mu);
    const s: C.CR = { x: eq.L4[0] + 0.002, y: eq.L4[1], vx: 0, vy: 0 };
    let maxd = 0;
    for (let i = 0; i < 60000; i++) {
      C.stepCR(mu, s, 2e-3);
      maxd = Math.max(maxd, Math.hypot(s.x - eq.L4[0], s.y - eq.L4[1]));
    }
    return maxd;
  };
  assert.ok(C.l4Stable(9.5e-4) && !C.l4Stable(0.2));
  assert.ok(run(9.5e-4) < 0.2, `jupiter ${run(9.5e-4)}`);
  assert.ok(run(0.2) > 0.5, `mu0.2 ${run(0.2)}`);
  close(C.l4Stable(P.ROUTH_MU - 1e-6) ? 1 : 0, 1, 0);
  assert.ok(!C.l4Stable(P.ROUTH_MU + 1e-6));
});
test("CR3BP planar Lyapunov orbit about Earth-Moon L1 closes", () => {
  const mu = 0.01215058560962404;
  const L = C.equilibria(mu);
  const o = C.lyapunov(mu, L.L1[0], -0.02);
  assert.ok(o !== null);
  if (!o) return;
  const s: C.CR = { x: L.L1[0] - 0.02, y: 0, vx: 0, vy: o.vy };
  const n = Math.round(o.period / 1e-3);
  for (let i = 0; i < n; i++) C.stepCR(mu, s, o.period / n);
  assert.ok(Math.hypot(s.x - (L.L1[0] - 0.02), s.y, s.vx, s.vy - o.vy) < 5e-3, `closure ${s.x} ${s.y} ${s.vx} ${s.vy}`);
  assert.ok(o.period > 2.5 && o.period < 3.8, `period ${o.period}`);
});

import * as M from "./missions.ts";
test("mission: Hohmann to Mars succeeds at the textbook phase/speed and fails with wrong phase or low speed", () => {
  const good = M.marsSuccess(44.3, 2.945);
  assert.ok(good.ok, `miss ${good.res.minDist}`);
  assert.ok(good.res.minDist < 0.01);
  close(good.res.tMin * 365.25, 259, 0.03);
  assert.ok(!M.marsSuccess(100, 2.945).ok);
  assert.ok(!M.marsSuccess(44.3, 2.0).ok);
  assert.ok(!M.marsSuccess(44.3, 4.5).ok); // misses and over-budget
  // LEO departure dv ~3.6 km/s
  close(good.leoDv, 3600, 0.03);
});
test("mission: L2 station-keeping is feasible within the fuel budget (bot) and drifts away without control", () => {
  const bot = M.l2BotRun(1, 0.05);
  assert.ok(bot.maxDist < M.L2_RADIUS_LIMIT, `maxDist ${bot.maxDist}`);
  assert.ok(bot.dv < M.L2_FUEL_BUDGET, `dv ${bot.dv}`);
  const { s, xL } = M.l2Start();
  let maxd = 0;
  for (let i = 0; i < 3200; i++) {
    C.stepCR(M.SE_MU, s, 0.002);
    maxd = Math.max(maxd, Math.hypot(s.x - xL, s.y));
  }
  assert.ok(maxd > M.L2_RADIUS_LIMIT, `uncontrolled ${maxd}`);
});
test("mission: breaking the resonance needs a well-timed kick", () => {
  // kick at the fast part of the swing succeeds
  const p = M.pendStart();
  let guard = 0;
  while (Math.abs(p.phi) > 0.02 && guard++ < 1e6) M.pendStep(p, 5);
  assert.ok(Math.abs(p.dphi) > 0);
  const best = P.kickToBreak(M.RES_W0, M.RES_AMP) * Math.sign(p.dphi);
  const q = { ...p };
  M.pendKick(q, best * 1.02);
  assert.ok(M.pendBroken(q));
  // the same kick at the turning point does nothing
  const t = M.pendStart();
  M.pendKick(t, best * 1.02);
  assert.ok(!M.pendBroken(t));
  // no kick: stays librating for 10 libration periods
  const u = M.pendStart();
  for (let i = 0; i < 4000; i++) M.pendStep(u, 50);
  assert.ok(!M.pendBroken(u));
  close(M.pendEnergyNorm(u), -Math.cos(M.RES_AMP), 1e-5);
});
test("mission: figure-eight balance error is smallest when trim cancels the hidden error", () => {
  const eps = M.eightHiddenError(3);
  assert.ok(Math.abs(eps) >= 0.04 && Math.abs(eps) <= 0.14);
  const perfect = M.eightError(0);
  assert.ok(perfect < 1e-4, `perfect ${perfect}`);
  const wrong = M.eightError(eps);
  assert.ok(wrong > M.EIGHT_TOLERANCE, `wrong ${wrong}`);
  assert.ok(M.eightError(0.002) < M.EIGHT_TOLERANCE);
  assert.ok(M.eightError(0.04) > M.EIGHT_TOLERANCE);
});
