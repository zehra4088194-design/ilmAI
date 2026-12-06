// Pure mission logic (UI-independent, unit-tested).
import { BODIES, departureDv, isCirculating, pendulumEnergy } from "./physics.ts";
import * as N from "./nbody.ts";
import * as C from "./cr3bp.ts";

export type MissionInfo = { id: string; title: string; brief: string; hint: string };
export const MISSIONS: MissionInfo[] = [
  {
    id: "orbmech:hohmann-mars",
    title: "Hohmann to Mars",
    brief: "Wait for the right phase angle, then burn prograde to graze Mars's orbit at arrival. Stay within 15% of the ideal departure speed.",
    hint: "Mars must lead Earth by about 44° at departure; the burn adds about 2.9 km/s of excess speed.",
  },
  {
    id: "orbmech:park-l2",
    title: "Park at L2",
    brief: "Keep the probe within 0.015 AU (2.2 million km) of Sun-Earth L2 for one year using under 20 m/s of thruster delta-v.",
    hint: "L2 is unstable. Match your velocity to the green reference orbit every few days; thrusting early costs far less than thrusting late.",
  },
  {
    id: "orbmech:break-resonance",
    title: "Break the 3:2 resonance",
    brief: "Pluto librates in a 3:2 resonance with Neptune. Kick its orbit with up to three burns so the resonant angle circulates.",
    hint: "Kick when the angle crosses zero (fastest motion). Burns at the turning points are nearly useless.",
  },
  {
    id: "orbmech:balance-eight",
    title: "Balance the figure-eight",
    brief: "One body started with a hidden velocity error. Trim it until the three bodies still trace the eight after three periods.",
    hint: "Watch the closure error; it falls as the trim approaches the opposite of the hidden error.",
  },
];

// ---- Hohmann to Mars ----
const MU_AUYR = 4 * Math.PI * Math.PI; // GM_sun in AU^3/yr^2
const KMS_TO_AUYR = 3.15576e7 / 1.495978707e11 * 1000; // 1 km/s in AU/yr
export const MARS_A = 1.523679;
export const MARS_PERIOD = Math.pow(MARS_A, 1.5);
export type MarsResult = { minDist: number; tMin: number; arrivalVinfKms: number; path: Float32Array; steps: number };
/** Launch from Earth (circular, 1 AU) with extra prograde heliocentric speed vInf; Mars (circular, coplanar) leads by phaseDeg at t=0. */
export function marsLaunch(phaseDeg: number, vInfKms: number, tMax = 1.6, wantPath = false): MarsResult {
  let x = 1;
  let y = 0;
  let vx = 0;
  let vy = 2 * Math.PI + vInfKms * KMS_TO_AUYR;
  const ph = (phaseDeg * Math.PI) / 180;
  const nM = (2 * Math.PI) / MARS_PERIOD;
  const dt = 0.0005;
  const n = Math.round(tMax / dt);
  let minD = Infinity;
  let tMin = 0;
  let relV = 0;
  const path = wantPath ? new Float32Array(2 * (Math.floor(n / 10) + 1)) : new Float32Array(0);
  const acc = (px: number, py: number): [number, number] => {
    const r = Math.hypot(px, py);
    const k = -MU_AUYR / (r * r * r);
    return [k * px, k * py];
  };
  for (let i = 0; i <= n; i++) {
    const t = i * dt;
    const ma = ph + nM * t;
    const mx = MARS_A * Math.cos(ma);
    const my = MARS_A * Math.sin(ma);
    const d = Math.hypot(x - mx, y - my);
    if (d < minD) {
      minD = d;
      tMin = t;
      const mvx = -MARS_A * nM * Math.sin(ma);
      const mvy = MARS_A * nM * Math.cos(ma);
      relV = Math.hypot(vx - mvx, vy - mvy);
    }
    if (wantPath && i % 10 === 0) {
      path[2 * (i / 10)] = x;
      path[2 * (i / 10) + 1] = y;
    }
    const [a1x, a1y] = acc(x, y);
    const x2 = x + 0.5 * dt * vx, y2 = y + 0.5 * dt * vy, vx2 = vx + 0.5 * dt * a1x, vy2 = vy + 0.5 * dt * a1y;
    const [a2x, a2y] = acc(x2, y2);
    const x3 = x + 0.5 * dt * vx2, y3 = y + 0.5 * dt * vy2, vx3 = vx + 0.5 * dt * a2x, vy3 = vy + 0.5 * dt * a2y;
    const [a3x, a3y] = acc(x3, y3);
    const x4 = x + dt * vx3, y4 = y + dt * vy3, vx4 = vx + dt * a3x, vy4 = vy + dt * a3y;
    const [a4x, a4y] = acc(x4, y4);
    x += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4);
    y += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
    vx += (dt / 6) * (a1x + 2 * a2x + 2 * a3x + a4x);
    vy += (dt / 6) * (a1y + 2 * a2y + 2 * a3y + a4y);
  }
  return { minDist: minD, tMin, arrivalVinfKms: relV / KMS_TO_AUYR, path, steps: wantPath ? Math.floor(n / 10) + 1 : 0 };
}
export const MARS_CAPTURE_AU = 0.015; // exaggerated "capture window" (Mars' real sphere of influence is ~0.004 AU)
export const MARS_OPTIMAL_VINF = 2.945; // km/s, Hohmann
export function marsSuccess(phaseDeg: number, vInfKms: number): { ok: boolean; res: MarsResult; leoDv: number } {
  const res = marsLaunch(phaseDeg, vInfKms);
  const ok = res.minDist < MARS_CAPTURE_AU && vInfKms <= MARS_OPTIMAL_VINF * 1.15;
  return { ok, res, leoDv: departureDv(BODIES.earth.mu, 6.678e6, vInfKms * 1000) };
}

// ---- Park at L2 (Sun-Earth, real mass ratio) ----
export const SE_MU = 3.00348e-6;
export const L2_UNIT_V = 29784.7; // m/s: one velocity unit (Earth's orbital speed)
export const L2_UNIT_T_DAYS = 365.25636 / (2 * Math.PI);
export const L2_YEAR = 2 * Math.PI; // one year in time units
export const L2_RADIUS_LIMIT = 0.015; // AU (about 2.2 million km)
export const L2_FUEL_BUDGET = 20; // m/s
let l2Cache: { xL: number; vy: number } | null = null;
export function l2Start(): { s: C.CR; xL: number } {
  if (!l2Cache) {
    const xL = C.equilibria(SE_MU).L2[0];
    const o = C.lyapunov(SE_MU, xL, 0.0015); // planar Lyapunov orbit, ~0.006 AU amplitude, ~half-year period
    l2Cache = { xL, vy: o ? o.vy : 0 };
  }
  const { xL, vy } = l2Cache;
  return { s: { x: xL + 0.0015, y: 0, vx: 0, vy: vy * 1.02 }, xL }; // 2% insertion error (~7 m/s): the player has to clean it up
}
/** Reference (ghost) orbit: the exact planar Lyapunov orbit, with no insertion error. */
export function l2Ghost(): C.CR {
  const { s } = l2Start();
  const { vy } = l2Cache as { xL: number; vy: number };
  return { x: s.x, y: 0, vx: 0, vy };
}
/** Automatic station-keeper used by tests: every `every` time units, match velocity to the ghost orbit. Returns max distance (AU) and delta-v (m/s). */
export function l2BotRun(years = 1, every = 0.25): { maxDist: number; dv: number } {
  const { s, xL } = l2Start();
  const g = l2Ghost();
  const dt = 0.0025;
  let dv = 0;
  let maxD = 0;
  const n = Math.round((years * L2_YEAR) / dt);
  const per = Math.round(every / dt);
  for (let i = 0; i < n; i++) {
    C.stepCR(SE_MU, s, dt);
    C.stepCR(SE_MU, g, dt);
    if (i % per === per - 1) {
      dv += Math.hypot(s.vx - g.vx, s.vy - g.vy);
      s.vx = g.vx;
      s.vy = g.vy;
    }
    maxD = Math.max(maxD, Math.hypot(s.x - xL, s.y));
  }
  return { maxDist: maxD, dv: dv * L2_UNIT_V };
}

// ---- Break the 3:2 resonance (pendulum model) ----
export const RES_W0 = (2 * Math.PI) / 20000; // rad/yr, small-amplitude libration period ~20 kyr
export const RES_AMP = (82 * Math.PI) / 180; // Pluto's libration amplitude is about 80 degrees
export type Pend = { phi: number; dphi: number; kicks: number };
export function pendStart(): Pend {
  // start at the turning point (phi = amp, dphi = 0) so the player must wait for the fast part of the swing
  return { phi: RES_AMP, dphi: 0, kicks: 0 };
}
export function pendStep(p: Pend, dt: number): void {
  const w2 = RES_W0 * RES_W0;
  const f = (ph: number): number => -w2 * Math.sin(ph);
  const k1p = p.dphi, k1v = f(p.phi);
  const k2p = p.dphi + 0.5 * dt * k1v, k2v = f(p.phi + 0.5 * dt * k1p);
  const k3p = p.dphi + 0.5 * dt * k2v, k3v = f(p.phi + 0.5 * dt * k2p);
  const k4p = p.dphi + dt * k3v, k4v = f(p.phi + dt * k3p);
  p.phi += (dt / 6) * (k1p + 2 * k2p + 2 * k3p + k4p);
  p.dphi += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
}
export function pendKick(p: Pend, dphi: number): void {
  p.dphi += dphi;
  p.kicks++;
}
export const pendBroken = (p: Pend): boolean => isCirculating(p.phi, p.dphi, RES_W0);
export const pendEnergyNorm = (p: Pend): number => pendulumEnergy(p.phi, p.dphi, RES_W0) / (RES_W0 * RES_W0);

// ---- Balance the figure-eight ----
export const EIGHT_PERIODS = 3;
export const EIGHT_TOLERANCE = 0.05;
export function eightHiddenError(seed: number): number {
  const r = Math.sin(seed * 12.9898) * 43758.5453;
  const u = r - Math.floor(r);
  return (u < 0.5 ? -1 : 1) * (0.04 + 0.1 * ((u * 7.31) % 1)); // 4% .. 14%, either sign
}
/** Phase-space distance from the ideal eight after `periods` periods for total velocity error (hidden + trim). */
export function eightError(total: number, periods = EIGHT_PERIODS, stepsPerPeriod = 400): number {
  const a = N.figureEight(total);
  const b = N.figureEight(0);
  const dt = N.FIGURE8_PERIOD / stepsPerPeriod;
  for (let i = 0; i < periods * stepsPerPeriod; i++) {
    N.step(a, dt, "rk4");
    N.step(b, dt, "rk4");
  }
  return N.phaseDistance(a, b);
}
