// Planar N-body integrators (G = 1 units). State layout: Float64Array [x,y,vx,vy] * n. No allocation in step().
export type Method = "euler" | "leapfrog" | "rk4";
export type NBody = { n: number; m: Float64Array; s: Float64Array; eps2: number; ws: Float64Array[] };

export function makeSystem(m: number[], pos: [number, number][], vel: [number, number][], soft = 0): NBody {
  const n = m.length;
  const s = new Float64Array(4 * n);
  for (let i = 0; i < n; i++) {
    s[4 * i] = pos[i][0];
    s[4 * i + 1] = pos[i][1];
    s[4 * i + 2] = vel[i][0];
    s[4 * i + 3] = vel[i][1];
  }
  const ws = [0, 1, 2, 3, 4].map(() => new Float64Array(4 * n));
  return { n, m: Float64Array.from(m), s, eps2: soft * soft, ws };
}
export function cloneSystem(b: NBody): NBody {
  const z: [number, number][] = Array.from({ length: b.n }, () => [0, 0]);
  const c = makeSystem(Array.from(b.m), z, z, Math.sqrt(b.eps2));
  c.s.set(b.s);
  return c;
}

/** Accelerations from state array into out[] (same [x,y,vx,vy] layout: writes dx=vx, dy=vy, dvx=ax, dvy=ay). */
function deriv(b: NBody, st: Float64Array, out: Float64Array): void {
  const n = b.n;
  for (let i = 0; i < n; i++) {
    out[4 * i] = st[4 * i + 2];
    out[4 * i + 1] = st[4 * i + 3];
    out[4 * i + 2] = 0;
    out[4 * i + 3] = 0;
  }
  for (let i = 0; i < n; i++) {
    const xi = st[4 * i];
    const yi = st[4 * i + 1];
    for (let j = i + 1; j < n; j++) {
      const dx = st[4 * j] - xi;
      const dy = st[4 * j + 1] - yi;
      const r2 = dx * dx + dy * dy + b.eps2;
      const inv = 1 / (r2 * Math.sqrt(r2));
      const fi = b.m[j] * inv;
      const fj = b.m[i] * inv;
      out[4 * i + 2] += dx * fi;
      out[4 * i + 3] += dy * fi;
      out[4 * j + 2] -= dx * fj;
      out[4 * j + 3] -= dy * fj;
    }
  }
}

export function step(b: NBody, dt: number, method: Method): void {
  const n4 = 4 * b.n;
  const s = b.s;
  const [k1, k2, k3, k4, tmp] = b.ws;
  if (method === "euler") {
    deriv(b, s, k1);
    for (let i = 0; i < n4; i++) s[i] += dt * k1[i];
  } else if (method === "leapfrog") {
    deriv(b, s, k1);
    for (let i = 0; i < b.n; i++) {
      s[4 * i + 2] += 0.5 * dt * k1[4 * i + 2];
      s[4 * i + 3] += 0.5 * dt * k1[4 * i + 3];
      s[4 * i] += dt * s[4 * i + 2];
      s[4 * i + 1] += dt * s[4 * i + 3];
    }
    deriv(b, s, k1);
    for (let i = 0; i < b.n; i++) {
      s[4 * i + 2] += 0.5 * dt * k1[4 * i + 2];
      s[4 * i + 3] += 0.5 * dt * k1[4 * i + 3];
    }
  } else {
    deriv(b, s, k1);
    for (let i = 0; i < n4; i++) tmp[i] = s[i] + 0.5 * dt * k1[i];
    deriv(b, tmp, k2);
    for (let i = 0; i < n4; i++) tmp[i] = s[i] + 0.5 * dt * k2[i];
    deriv(b, tmp, k3);
    for (let i = 0; i < n4; i++) tmp[i] = s[i] + dt * k3[i];
    deriv(b, tmp, k4);
    for (let i = 0; i < n4; i++) s[i] += (dt / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
}

export function energy(b: NBody): number {
  let e = 0;
  const s = b.s;
  for (let i = 0; i < b.n; i++) {
    e += 0.5 * b.m[i] * (s[4 * i + 2] ** 2 + s[4 * i + 3] ** 2);
    for (let j = i + 1; j < b.n; j++) {
      const dx = s[4 * j] - s[4 * i];
      const dy = s[4 * j + 1] - s[4 * i + 1];
      e -= (b.m[i] * b.m[j]) / Math.sqrt(dx * dx + dy * dy + b.eps2);
    }
  }
  return e;
}
export function angularMomentumZ(b: NBody): number {
  let L = 0;
  const s = b.s;
  for (let i = 0; i < b.n; i++) L += b.m[i] * (s[4 * i] * s[4 * i + 3] - s[4 * i + 1] * s[4 * i + 2]);
  return L;
}
export function momentum(b: NBody): [number, number] {
  let px = 0;
  let py = 0;
  for (let i = 0; i < b.n; i++) {
    px += b.m[i] * b.s[4 * i + 2];
    py += b.m[i] * b.s[4 * i + 3];
  }
  return [px, py];
}

/** Chenciner-Montgomery figure-eight (G=1, m=1). Period T ~ 6.32591398. */
export const FIGURE8_PERIOD = 6.32591398;
export function figureEight(perturb = 0): NBody {
  const x = 0.97000436;
  const y = -0.24308753;
  const vx = 0.466203685;
  const vy = 0.43236573;
  return makeSystem(
    [1, 1, 1],
    [
      [-x, -y],
      [x, y],
      [0, 0],
    ],
    [
      [vx * (1 + perturb), vy],
      [vx, vy],
      [-2 * vx, -2 * vy],
    ],
  );
}
/** Separation between two systems' states (phase-space Euclidean distance). */
export function phaseDistance(a: NBody, b: NBody): number {
  let d = 0;
  for (let i = 0; i < a.s.length; i++) d += (a.s[i] - b.s[i]) ** 2;
  return Math.sqrt(d);
}
/** A chaotic generic three-body start (equal masses, near-random). */
export function chaoticTrio(): NBody {
  return makeSystem(
    [1, 1, 1],
    [
      [-1, 0],
      [1, 0],
      [0, 0.3],
    ],
    [
      [0.3, 0.4],
      [0.3, -0.2],
      [-0.6, -0.2],
    ],
    0.01,
  );
}
/** Run until time T; returns max |dE/E0| over the run. */
export function energyDrift(b: NBody, dt: number, T: number, method: Method): number {
  const e0 = energy(b);
  let maxd = 0;
  const steps = Math.round(T / dt);
  for (let i = 0; i < steps; i++) {
    step(b, dt, method);
    const d = Math.abs((energy(b) - e0) / e0);
    if (d > maxd) maxd = d;
  }
  return maxd;
}
/** Estimate largest Lyapunov exponent by renormalised twin trajectories. */
export function lyapunov(b: NBody, dt: number, T: number, d0 = 1e-8): number {
  const a = cloneSystem(b);
  const c = cloneSystem(b);
  c.s[0] += d0;
  let sum = 0;
  const steps = Math.round(T / dt);
  for (let i = 0; i < steps; i++) {
    step(a, dt, "rk4");
    step(c, dt, "rk4");
    const d = phaseDistance(a, c);
    if (i % 20 === 19) {
      sum += Math.log(d / d0);
      const f = d0 / d;
      for (let k = 0; k < a.s.length; k++) c.s[k] = a.s[k] + (c.s[k] - a.s[k]) * f;
    }
  }
  return sum / (Math.floor(steps / 20) * 20 * dt);
}

/** Fixed-step budget; retain fractional time instead of rounding every frame up. */
export function fixedStepBudget(carry: number, elapsed: number, h: number, maxSteps = 3000) {
  if (!(elapsed > 0) || !(h > 0)) return { steps: 0, carry };
  const total = carry + elapsed;
  const steps = Math.min(maxSteps, Math.floor(total / h + 1e-10));
  return { steps, carry: Math.max(0, total - steps * h) };
}
