// Orbital mechanics formulas (SI units unless stated). Pure functions, no DOM.
export const G = 6.6743e-11; // m^3 kg^-1 s^-2 (CODATA 2018)
export const AU = 1.495978707e11; // m
export const G0 = 9.80665; // m/s^2 standard gravity

export const BODIES = {
  sun: { mu: 1.32712440018e20, r: 6.957e8 },
  earth: { mu: 3.986004418e14, r: 6.371e6 },
  mars: { mu: 4.282837e13, r: 3.3895e6 },
  jupiter: { mu: 1.26686534e17, r: 7.1492e7 },
  moon: { mu: 4.9028e12, r: 1.7374e6 },
} as const;

/** Vis-viva: v^2 = mu (2/r - 1/a). a<0 for hyperbolas. */
export function visViva(mu: number, r: number, a: number): number {
  return Math.sqrt(Math.max(0, mu * (2 / r - 1 / a)));
}
export const circularSpeed = (mu: number, r: number): number => Math.sqrt(mu / r);
export const escapeSpeed = (mu: number, r: number): number => Math.sqrt((2 * mu) / r);
/** Specific orbital energy (J/kg). */
export const specificEnergy = (mu: number, r: number, v: number): number => (v * v) / 2 - mu / r;
/** Semi-major axis from r and v (Infinity for parabola, negative for hyperbola). */
export function semiMajorFromState(mu: number, r: number, v: number): number {
  const e = specificEnergy(mu, r, v);
  return Math.abs(e) < 1e-12 * (mu / r) ? Infinity : -mu / (2 * e);
}
/** Eccentricity for launch at radius r with speed v tangential (flight-path angle gamma from local horizontal). */
export function eccentricity(mu: number, r: number, v: number, gamma = 0): number {
  const h = r * v * Math.cos(gamma);
  const eps = specificEnergy(mu, r, v);
  return Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (mu * mu)));
}
export type ConicKind = "circle" | "ellipse" | "parabola" | "hyperbola";
export function classifyConic(e: number, tol = 1e-3): ConicKind {
  if (e < tol) return "circle";
  if (Math.abs(e - 1) < tol) return "parabola";
  return e < 1 ? "ellipse" : "hyperbola";
}
/** Orbital period T = 2 pi sqrt(a^3/mu). */
export const period = (mu: number, a: number): number => 2 * Math.PI * Math.sqrt((a * a * a) / mu);
/** Kepler's 3rd law ratio T^2/a^3 = 4 pi^2/mu (constant for a given central body). */
export const keplerConstant = (mu: number): number => (4 * Math.PI * Math.PI) / mu;
export const periapsis = (a: number, e: number): number => a * (1 - e);
export const apoapsis = (a: number, e: number): number => a * (1 + e);
/** Specific angular momentum h = sqrt(mu a (1-e^2)). */
export const angularMomentum = (mu: number, a: number, e: number): number => Math.sqrt(mu * a * (1 - e * e));
/** Areal velocity dA/dt = h/2 (Kepler's 2nd law). */
export const arealVelocity = (h: number): number => h / 2;

/** Solve Kepler's equation M = E - e sin E (elliptic). Newton with safe start. */
export function solveKepler(M: number, e: number): number {
  const TAU = 2 * Math.PI;
  let m = M % TAU;
  if (m < 0) m += TAU;
  let E = e < 0.8 ? m : Math.PI;
  for (let i = 0; i < 50; i++) {
    const d = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= d;
    if (Math.abs(d) < 1e-14) break;
  }
  return E;
}
export const trueFromEccentric = (E: number, e: number): number =>
  2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
export const radiusAt = (a: number, e: number, nu: number): number => (a * (1 - e * e)) / (1 + e * Math.cos(nu));

// ---- Transfers ----
export type Transfer = { dv1: number; dv2: number; dv3?: number; total: number; time: number; aT: number };
/** Hohmann between circular coplanar orbits r1 -> r2 about mu. */
export function hohmann(mu: number, r1: number, r2: number): Transfer {
  const aT = (r1 + r2) / 2;
  const dv1 = Math.abs(visViva(mu, r1, aT) - circularSpeed(mu, r1));
  const dv2 = Math.abs(circularSpeed(mu, r2) - visViva(mu, r2, aT));
  return { dv1, dv2, total: dv1 + dv2, time: Math.PI * Math.sqrt((aT * aT * aT) / mu), aT };
}
/** Bi-elliptic: r1 -> apoapsis rb -> r2. */
export function biElliptic(mu: number, r1: number, r2: number, rb: number): Transfer {
  const a1 = (r1 + rb) / 2;
  const a2 = (r2 + rb) / 2;
  const dv1 = visViva(mu, r1, a1) - circularSpeed(mu, r1);
  const dv2 = Math.abs(visViva(mu, rb, a2) - visViva(mu, rb, a1));
  const dv3 = Math.abs(circularSpeed(mu, r2) - visViva(mu, r2, a2));
  const time = Math.PI * (Math.sqrt(a1 ** 3 / mu) + Math.sqrt(a2 ** 3 / mu));
  return { dv1, dv2, dv3, total: dv1 + dv2 + dv3, time, aT: a1 };
}
/** Plane change by angle di (rad) at speed v: dv = 2 v sin(di/2). */
export const planeChange = (v: number, di: number): number => 2 * v * Math.sin(di / 2);
/** Hohmann phase angle (rad) target leads chaser at departure: pi (1 - ((r1+r2)/(2 r2))^1.5). */
export function hohmannLeadAngle(r1: number, r2: number): number {
  return Math.PI * (1 - Math.pow((r1 + r2) / (2 * r2), 1.5));
}
/** Synodic period of two orbits. */
export const synodicPeriod = (t1: number, t2: number): number => Math.abs((t1 * t2) / (t1 - t2));
/** Hyperbolic excess speed from a departure burn from circular orbit r: v_inf = sqrt(v_esc^2 ... ). dv to reach v_inf. */
export function departureDv(mu: number, r: number, vInf: number): number {
  return Math.sqrt(vInf * vInf + (2 * mu) / r) - circularSpeed(mu, r);
}
/** Oberth: burning dv at speed v adds energy dv*v + dv^2/2 (per unit mass). */
export const oberthEnergyGain = (v: number, dv: number): number => v * dv + (dv * dv) / 2;
/** Resulting v_inf after burning dv at periapsis of a parabolic-ish orbit with speed vp (vp^2 = vEsc^2 for parabola). */
export function vInfAfterBurn(mu: number, rp: number, vp: number, dv: number): number {
  const v = vp + dv;
  const e = v * v - (2 * mu) / rp;
  return e > 0 ? Math.sqrt(e) : 0;
}
/** Gravity assist: turn angle delta = 2 asin(1/(1+ rp v_inf^2/mu)); returns heliocentric speed change for a flyby with
 * given planet speed and incoming v_inf direction angle. 2D vector maths. */
export function flybyTurnAngle(mu: number, rp: number, vInf: number): number {
  return 2 * Math.asin(1 / (1 + (rp * vInf * vInf) / mu));
}
/** Slingshot in sun frame. Planet velocity vp (2D), spacecraft velocity vs (2D); rotate v_inf by +/-delta. */
export function gravityAssist(
  vs: [number, number],
  vp: [number, number],
  delta: number,
  sign: 1 | -1 = 1,
): [number, number] {
  const ix = vs[0] - vp[0];
  const iy = vs[1] - vp[1];
  const c = Math.cos(sign * delta);
  const s = Math.sin(sign * delta);
  return [vp[0] + ix * c - iy * s, vp[1] + ix * s + iy * c];
}

// ---- Rocket equation ----
/** Tsiolkovsky: dv = ve ln(m0/mf), ve = Isp g0. */
export const rocketDv = (isp: number, m0: number, mf: number): number => isp * G0 * Math.log(m0 / mf);
export const massRatioFor = (dv: number, isp: number): number => Math.exp(dv / (isp * G0));
export type Stage = { dry: number; prop: number; isp: number };
/** Multi-stage dv. Stages listed first-to-fire first; payload is carried on top. */
export function stagingDv(stages: Stage[], payload: number): { perStage: number[]; total: number; m0: number } {
  let above = payload;
  const masses: number[] = [];
  for (let i = stages.length - 1; i >= 0; i--) {
    masses[i] = above;
    above += stages[i].dry + stages[i].prop;
  }
  const perStage = stages.map((s, i) => {
    const m0 = masses[i] + s.dry + s.prop;
    const mf = masses[i] + s.dry;
    return rocketDv(s.isp, m0, mf);
  });
  return { perStage, total: perStage.reduce((a, b) => a + b, 0), m0: above };
}

// ---- Three-body / Lagrange ----
/** Collinear Lagrange points of mass ratio mu = m2/(m1+m2) in units of separation, from the primary barycentre (x). */
export function lagrangeCollinear(mu: number): { L1: number; L2: number; L3: number } {
  const f = (x: number): number => x - (1 - mu) / Math.pow(Math.abs(x + mu), 3) * (x + mu) - (mu / Math.pow(Math.abs(x - 1 + mu), 3)) * (x - 1 + mu);
  const root = (lo: number, hi: number): number => {
    let a = lo;
    let b = hi;
    let fa = f(a);
    for (let i = 0; i < 200; i++) {
      const m = (a + b) / 2;
      const fm = f(m);
      if (fa * fm <= 0) b = m;
      else {
        a = m;
        fa = fm;
      }
    }
    return (a + b) / 2;
  };
  const eps = 1e-9;
  return {
    L1: root(-mu + 1e-6, 1 - mu - eps),
    L2: root(1 - mu + eps, 2),
    L3: root(-2, -mu - eps),
  };
}
/** Gascon-like check: L4/L5 stable iff m1/m2 > 24.96 (Routh): mu < 0.0385209. */
export const ROUTH_MU = (1 - Math.sqrt(23 / 27)) / 2;
export const trojanStable = (m1: number, m2: number): boolean => m2 / (m1 + m2) < ROUTH_MU;
/** Approx L1/L2 distance from secondary: r (m2/(3 m1))^(1/3). */
export const lagrangeApprox = (sep: number, m1: number, m2: number): number => sep * Math.cbrt(m2 / (3 * m1));
/** Hill radius: a (m/(3M))^(1/3) (circular orbit approx). */
export const hillRadius = (a: number, m: number, M: number, e = 0): number => a * (1 - e) * Math.cbrt(m / (3 * M));
/** Roche limit for a fluid satellite: 2.44 R_M (rhoM/rhom)^(1/3); rigid: 1.26. */
export const rocheLimit = (Rprimary: number, rhoPrimary: number, rhoSat: number, fluid = true): number =>
  (fluid ? 2.44 : 1.26) * Rprimary * Math.cbrt(rhoPrimary / rhoSat);
/** Eggleton Roche-lobe radius / separation for mass ratio q = m_donor/m_accretor. */
export const rocheLobeRadius = (q: number): number => (0.49 * Math.pow(q, 2 / 3)) / (0.6 * Math.pow(q, 2 / 3) + Math.log(1 + Math.cbrt(q)));
/** Tidal acceleration difference across body radius R at distance d from mass M: 2GM R/d^3. */
export const tidalAccel = (M: number, R: number, d: number): number => (2 * G * M * R) / (d * d * d);
/** Tidal locking timescale (yr), Gladman et al. 1996 approx: w a^6 I Q /(3 G m_p^2 k2 R^5), I = 0.4 m R^2. */
export function lockingTimescale(omega0: number, a: number, m: number, mp: number, R: number, Q = 100, k2 = 0.3): number {
  const I = 0.4 * m * R * R;
  return (omega0 * Math.pow(a, 6) * I * Q) / (3 * G * mp * mp * k2 * Math.pow(R, 5)) / 3.15576e7;
}
/** Io tidal heating (Peale): P = 21/2 * k2/Q * G M^2 R^5 n e^2 / a^6. */
export function tidalHeating(Mp: number, R: number, a: number, e: number, k2OverQ: number): number {
  const n = Math.sqrt((G * Mp) / (a * a * a));
  return ((21 / 2) * k2OverQ * G * Mp * Mp * Math.pow(R, 5) * n * e * e) / Math.pow(a, 6);
}
/** General-relativistic perihelion advance per orbit (rad): 6 pi mu/(c^2 a (1-e^2)). */
export const C_LIGHT = 299792458;
export const gr1Precession = (mu: number, a: number, e: number): number => (6 * Math.PI * mu) / (C_LIGHT ** 2 * a * (1 - e * e));
/** Kozai-Lidov invariant: sqrt(1-e^2) cos i conserved. Max eccentricity from initial inclination (e0 ~ 0): sqrt(1 - 5/3 cos^2 i0). */
export const kozaiMaxEcc = (i0: number): number => {
  const c = Math.cos(i0);
  const v = 1 - (5 / 3) * c * c;
  return v > 0 ? Math.sqrt(v) : 0;
};
/** Kozai critical window: inclination between 39.23 and 140.77 degrees. */
export const KOZAI_CRIT = Math.acos(Math.sqrt(3 / 5));
export const kozaiActive = (i0: number): boolean => Math.abs(Math.cos(i0)) < Math.sqrt(3 / 5);

// ---- Resonance ----
/** Semi-major axis of the p:q interior mean-motion resonance with a perturber at aP (planet orbits q times per p of asteroid... ). Asteroid period = (q/p) * Tp -> a = aP (q/p)^(2/3). */
export const resonanceA = (aPerturber: number, pOuter: number, qInner: number): number => aPerturber * Math.pow(qInner / pOuter, 2 / 3);
/** Ratio of period for given a ratio. */
export const periodRatio = (a1: number, a2: number): number => Math.pow(a2 / a1, 1.5);
/** Laplace resonance: n1 - 3 n2 + 2 n3 = 0 (Io, Europa, Ganymede: 4:2:1). */
export const laplaceCombo = (n1: number, n2: number, n3: number): number => n1 - 3 * n2 + 2 * n3;
export const GALILEAN = [
  { name: "Io", a: 4.218e8, periodDays: 1.769138, mass: 8.9319e22 },
  { name: "Europa", a: 6.711e8, periodDays: 3.551181, mass: 4.7998e22 },
  { name: "Ganymede", a: 1.0704e9, periodDays: 7.154553, mass: 1.4819e23 },
  { name: "Callisto", a: 1.8827e9, periodDays: 16.689018, mass: 1.0759e23 },
] as const;

/** Escape/orbit helpers. */
export function hyperbolicElements(mu: number, rp: number, vInf: number): { a: number; e: number } {
  const a = -mu / (vInf * vInf);
  return { a, e: 1 - rp / a };
}

// ---- Extras ----
/** Combined plane change + circularisation: dv = sqrt(v1^2 + v2^2 - 2 v1 v2 cos di). */
export const combinedBurn = (v1: number, v2: number, di: number): number => Math.sqrt(v1 * v1 + v2 * v2 - 2 * v1 * v2 * Math.cos(di));
/** J2 nodal regression rate (rad/s): dOmega/dt = -1.5 n J2 (R/p)^2 cos i. */
export function j2NodalRate(mu: number, R: number, J2: number, a: number, e: number, inc: number): number {
  const n = Math.sqrt(mu / (a * a * a));
  const p = a * (1 - e * e);
  return -1.5 * n * J2 * (R / p) ** 2 * Math.cos(inc);
}
export const EARTH_J2 = 1.08263e-3;
/** Inclination (rad) of a Sun-synchronous orbit: nodal rate = +360 deg/365.2422 d. */
export function sunSyncInclination(mu: number, R: number, J2: number, a: number, e = 0): number {
  const target = (2 * Math.PI) / (365.2422 * 86400);
  const c = j2NodalRate(mu, R, J2, a, e, 0); // negative at i = 0
  return Math.acos(target / c);
}
/** Kozai-Lidov secular quadrupole equations (test particle, circular perturber), time in units of t_K.
 * state = [e, i, omega]; writes derivatives into out. */
export function kozaiDeriv(s: [number, number, number], out: [number, number, number]): void {
  const [e, i, w] = s;
  const sq = Math.sqrt(1 - e * e);
  const si = Math.sin(i);
  out[0] = (15 / 8) * e * sq * Math.sin(2 * w) * si * si;
  out[1] = (-15 / 16) * ((e * e) / sq) * Math.sin(2 * w) * Math.sin(2 * i);
  out[2] = (3 / 4 / sq) * (2 * (1 - e * e) + 5 * Math.sin(w) ** 2 * (e * e - si * si));
}
export function kozaiRun(e0: number, i0: number, w0: number, tEnd: number, dt = 0.002): { t: number[]; e: number[]; i: number[]; maxE: number } {
  const s: [number, number, number] = [e0, i0, w0];
  const k = [0, 1, 2, 3].map(() => [0, 0, 0] as [number, number, number]);
  const tmp: [number, number, number] = [0, 0, 0];
  const t: number[] = [];
  const e: number[] = [];
  const inc: number[] = [];
  let maxE = e0;
  const n = Math.round(tEnd / dt);
  const every = Math.max(1, Math.floor(n / 400));
  for (let step = 0; step <= n; step++) {
    if (step % every === 0) {
      t.push(step * dt);
      e.push(s[0]);
      inc.push(s[1]);
    }
    if (s[0] > maxE) maxE = s[0];
    kozaiDeriv(s, k[0]);
    for (let q = 0; q < 3; q++) tmp[q] = s[q] + 0.5 * dt * k[0][q];
    kozaiDeriv(tmp, k[1]);
    for (let q = 0; q < 3; q++) tmp[q] = s[q] + 0.5 * dt * k[1][q];
    kozaiDeriv(tmp, k[2]);
    for (let q = 0; q < 3; q++) tmp[q] = s[q] + dt * k[2][q];
    kozaiDeriv(tmp, k[3]);
    for (let q = 0; q < 3; q++) s[q] += (dt / 6) * (k[0][q] + 2 * k[1][q] + 2 * k[2][q] + k[3][q]);
    if (s[0] > 0.9999) s[0] = 0.9999;
  }
  return { t, e, i: inc, maxE };
}

// ---- Neptune-Pluto 3:2 (Keplerian geometry with resonant angle phi = 3 lP - 2 lN - varpiP) ----
// Mean elements; Pluto's a/period set to the exact 3:2 value for the model (osculating values wander slightly).
export const NEPTUNE = { a: 30.06, period: 164.79 };
export const PLUTO = { a: 39.4, e: 0.2488, period: 1.5 * 164.79 };
/** Positions (AU) of Neptune (circular) and Pluto (Kepler) at time t (yr) for resonant angle phi0 at t=0 and varpi = 0. */
export function plutoNeptune(t: number, phi0 = Math.PI): { nep: [number, number]; plu: [number, number]; nuP: number } {
  // Choose Pluto perihelion at t=0 (lP=varpi=0) => phi0 = -2 lN0  => lN0 = -phi0/2 ... general: phi = 3lP - 2lN - varpi.
  const nN = (2 * Math.PI) / NEPTUNE.period;
  const nP = (2 * Math.PI) / PLUTO.period;
  const lN0 = (-phi0) / 2; // with lP0 = varpi = 0
  const lN = lN0 + nN * t;
  const E = solveKepler(nP * t, PLUTO.e);
  const nu = trueFromEccentric(E, PLUTO.e);
  const r = radiusAt(PLUTO.a, PLUTO.e, nu);
  return { nep: [NEPTUNE.a * Math.cos(lN), NEPTUNE.a * Math.sin(lN)], plu: [r * Math.cos(nu), r * Math.sin(nu)], nuP: nu };
}
export function minPlutoNeptuneSeparation(phi0 = Math.PI): number {
  let m = Infinity;
  for (let t = 0; t < 3 * PLUTO.period; t += 0.05) {
    const { nep, plu } = plutoNeptune(t, phi0);
    m = Math.min(m, Math.hypot(nep[0] - plu[0], nep[1] - plu[1]));
  }
  return m;
}
/** Pendulum ("second fundamental model") of a resonance: phi'' = -w0^2 sin(phi). Energy E = phi'^2/2 - w0^2 cos(phi); separatrix E = w0^2. */
export const pendulumEnergy = (phi: number, dphi: number, w0: number): number => 0.5 * dphi * dphi - w0 * w0 * Math.cos(phi);
export const isCirculating = (phi: number, dphi: number, w0: number): boolean => pendulumEnergy(phi, dphi, w0) > w0 * w0;
/** Minimal dphi kick at phi = 0 to cross the separatrix from a libration of amplitude A. */
export const kickToBreak = (w0: number, amp: number): number => w0 * (2 - Math.sqrt(2 * (1 - Math.cos(amp))));
/** Semi-major axis change for a change in resonant-angle rate: da/a = -(2/3) dn/n, dphi' = q * dn with q=3 for Pluto. */
export const deltaAForPhiRate = (a: number, n: number, dphiDot: number, q = 3): number => ((-2 / 3) * (dphiDot / q / n)) * a;
/** Last two fully sampled equal-time wedges; never read the unfinished wedge. */
export function completedSweptAreas(points: Float32Array, count: number, perWedge: number): [number, number] {
  const complete = Math.floor((Math.min(count, points.length / 2) - 1) / perWedge);
  if (complete < 2 || perWedge < 1) return [0, 0];
  const area = (start: number) => {
    let sum = 0;
    for (let i = start; i < start + perWedge; i++) sum += points[2 * i] * points[2 * i + 3] - points[2 * i + 1] * points[2 * i + 2];
    return Math.abs(sum) / 2;
  };
  const first = (complete - 2) * perWedge;
  return [area(first), area(first + perWedge)];
}
