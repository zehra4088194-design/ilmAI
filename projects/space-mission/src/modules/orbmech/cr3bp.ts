// Planar circular restricted three-body problem in the rotating frame (units: separation = 1, G(m1+m2) = 1, period 2 pi).
// m1 at (-mu, 0), m2 at (1-mu, 0), mu = m2/(m1+m2).
export type CR = { x: number; y: number; vx: number; vy: number };
export function accel(mu: number, x: number, y: number, vx: number, vy: number, out: [number, number]): void {
  const r1 = Math.hypot(x + mu, y);
  const r2 = Math.hypot(x - 1 + mu, y);
  const i1 = (1 - mu) / (r1 * r1 * r1);
  const i2 = mu / (r2 * r2 * r2);
  out[0] = 2 * vy + x - i1 * (x + mu) - i2 * (x - 1 + mu);
  out[1] = -2 * vx + y - i1 * y - i2 * y;
}
export const potential = (mu: number, x: number, y: number): number =>
  0.5 * (x * x + y * y) + (1 - mu) / Math.hypot(x + mu, y) + mu / Math.hypot(x - 1 + mu, y);
/** Jacobi constant C = 2 Omega - v^2 (conserved). */
export const jacobi = (mu: number, s: CR): number => 2 * potential(mu, s.x, s.y) - (s.vx * s.vx + s.vy * s.vy);
const a1: [number, number] = [0, 0];
const a2: [number, number] = [0, 0];
const a3: [number, number] = [0, 0];
const a4: [number, number] = [0, 0];
/** RK4 step in place (no allocation). */
export function stepCR(mu: number, s: CR, dt: number): void {
  const { x, y, vx, vy } = s;
  accel(mu, x, y, vx, vy, a1);
  const x2 = x + 0.5 * dt * vx, y2 = y + 0.5 * dt * vy, vx2 = vx + 0.5 * dt * a1[0], vy2 = vy + 0.5 * dt * a1[1];
  accel(mu, x2, y2, vx2, vy2, a2);
  const x3 = x + 0.5 * dt * vx2, y3 = y + 0.5 * dt * vy2, vx3 = vx + 0.5 * dt * a2[0], vy3 = vy + 0.5 * dt * a2[1];
  accel(mu, x3, y3, vx3, vy3, a3);
  const x4 = x + dt * vx3, y4 = y + dt * vy3, vx4 = vx + dt * a3[0], vy4 = vy + dt * a3[1];
  accel(mu, x4, y4, vx4, vy4, a4);
  s.x += (dt / 6) * (vx + 2 * vx2 + 2 * vx3 + vx4);
  s.y += (dt / 6) * (vy + 2 * vy2 + 2 * vy3 + vy4);
  s.vx += (dt / 6) * (a1[0] + 2 * a2[0] + 2 * a3[0] + a4[0]);
  s.vy += (dt / 6) * (a1[1] + 2 * a2[1] + 2 * a3[1] + a4[1]);
}
/** Equilibria. Collinear by bisection on the axis force; L4/L5 at (1/2 - mu, +-sqrt(3)/2). */
export function equilibria(mu: number): { L1: [number, number]; L2: [number, number]; L3: [number, number]; L4: [number, number]; L5: [number, number] } {
  const f = (x: number): number => x - ((1 - mu) * (x + mu)) / Math.abs((x + mu) ** 3) - (mu * (x - 1 + mu)) / Math.abs((x - 1 + mu) ** 3);
  const root = (lo: number, hi: number): number => {
    let a = lo, b = hi;
    const fa0 = f(a);
    for (let i = 0; i < 200; i++) {
      const m = (a + b) / 2;
      if (f(m) * fa0 <= 0) b = m;
      else a = m;
    }
    return (a + b) / 2;
  };
  const d = 1e-9;
  return {
    L1: [root(-mu + d, 1 - mu - d), 0],
    L2: [root(1 - mu + d, 2), 0],
    L3: [root(-2, -mu - d), 0],
    L4: [0.5 - mu, Math.sqrt(3) / 2],
    L5: [0.5 - mu, -Math.sqrt(3) / 2],
  };
}
/** Planar Lyapunov orbit about a collinear point via single shooting: start (xL+dx, 0, 0, vy), find vy so that vx = 0 at the next y=0 crossing. */
export function lyapunov(mu: number, xL: number, dx: number): { vy: number; period: number; jacobi: number } | null {
  const half = (vy: number): { vx: number; t: number } => {
    const s: CR = { x: xL + dx, y: 0, vx: 0, vy };
    const dt = 1e-3;
    let t = 0;
    let prevY = s.y;
    for (let k = 0; k < 20000; k++) {
      const prev = { ...s };
      stepCR(mu, s, dt);
      t += dt;
      if (k > 10 && prevY * s.y <= 0) {
        // linear refine of crossing
        const f = prev.y / (prev.y - s.y);
        return { vx: prev.vx + f * (s.vx - prev.vx), t: t - dt + f * dt };
      }
      prevY = s.y;
    }
    return { vx: NaN, t: NaN };
  };
  // Scan vy geometrically (both signs) for a sign change of vx at the half-period crossing, then bisect.
  for (const sign of [1, -1]) {
    let lo = 0;
    let flo = NaN;
    let hi = 0;
    let found = false;
    for (let v = 1e-4; v < 0.5; v *= 1.08) {
      const r = half(sign * v);
      if (!Number.isFinite(r.vx)) continue;
      if (Number.isFinite(flo) && flo * r.vx < 0 && Math.abs(r.vx) < 0.5 && Math.abs(flo) < 0.5) {
        hi = sign * v;
        found = true;
        break;
      }
      lo = sign * v;
      flo = r.vx;
    }
    if (!found) continue;
    for (let i = 0; i < 40; i++) {
      const m = (lo + hi) / 2;
      const rm = half(m).vx;
      if (rm * flo <= 0) hi = m;
      else {
        lo = m;
        flo = rm;
      }
    }
    const vy = (lo + hi) / 2;
    const r = half(vy);
    return { vy, period: 2 * r.t, jacobi: jacobi(mu, { x: xL + dx, y: 0, vx: 0, vy }) };
  }
  return null;
}
/** Linear stability of L4/L5 requires 27 mu (1 - mu) < 1. */
export const l4Stable = (mu: number): boolean => 27 * mu * (1 - mu) < 1;
