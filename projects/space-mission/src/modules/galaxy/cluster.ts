import { LY_PER_KMS_MYR, TAU, wrapPi } from "./constants.ts";
import { accel } from "./potential.ts";
import { gauss, mulberry32 } from "./rng.ts";

export const TRAIL = 220;
export type ClusterKind = "open" | "globular";
export type Cluster = {
  id: number;
  kind: ClusterKind;
  n: number;
  px: Float64Array;
  py: Float64Array;
  pz: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
  vz: Float64Array;
  age: number;
  cx: number;
  cy: number;
  cz: number;
  trail: Float32Array;
  trailLen: number;
  trailHead: number;
  lastTrailAge: number;
  angAccum: number;
  lastAng: number;
  rMax: number;
  rMin: number;
  /** orbital sense: +1 counter-clockwise, -1 clockwise (set by first motion) */
};

const acc = [0, 0, 0];
let nextId = 1;

export class ClusterSim {
  clusters: Cluster[] = [];
  max = 8;
  rand = mulberry32(99);
  /** Launch a cluster centred at (x,y,z) with velocity in ly/Myr. Open: 60 loose stars; globular: 90 tight stars. */
  launch(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    kind: ClusterKind = "open",
  ): Cluster {
    const n = kind === "open" ? 60 : 90;
    const spread = kind === "open" ? 260 : 90;
    const sigV = (kind === "open" ? 2.5 : 6) * LY_PER_KMS_MYR;
    const c: Cluster = {
      id: nextId++,
      kind,
      n,
      px: new Float64Array(n),
      py: new Float64Array(n),
      pz: new Float64Array(n),
      vx: new Float64Array(n),
      vy: new Float64Array(n),
      vz: new Float64Array(n),
      age: 0,
      cx: x,
      cy: y,
      cz: z,
      trail: new Float32Array(TRAIL * 2),
      trailLen: 0,
      trailHead: 0,
      lastTrailAge: -1e9,
      angAccum: 0,
      lastAng: Math.atan2(y, x),
      rMax: Math.hypot(x, y),
      rMin: Math.hypot(x, y),
    };
    for (let i = 0; i < n; i++) {
      c.px[i] = x + gauss(this.rand) * spread;
      c.py[i] = y + gauss(this.rand) * spread;
      c.pz[i] = z + gauss(this.rand) * spread * 0.5;
      c.vx[i] = vx + gauss(this.rand) * sigV;
      c.vy[i] = vy + gauss(this.rand) * sigV;
      c.vz[i] = vz + gauss(this.rand) * sigV * 0.5;
    }
    this.clusters.push(c);
    if (this.clusters.length > this.max) this.clusters.shift();
    return c;
  }
  clear() {
    this.clusters.length = 0;
  }
  step(dt: number, dm: boolean) {
    for (const c of this.clusters) stepCluster(c, dt, dm);
  }
}

/** Kick-drift-kick leapfrog with an adaptive substep (small near the centre where orbital times are short). */
export function stepCluster(c: Cluster, dt: number, dm: boolean) {
  let left = dt;
  let guard = 0;
  while (left > 1e-9 && guard++ < 400) {
    const r = Math.hypot(c.cx, c.cy, c.cz) + 30;
    const v = Math.hypot(c.vx[0], c.vy[0], c.vz[0]) + 30;
    const h = Math.min(left, Math.max(0.01, Math.min(0.6, (0.02 * r) / v)));
    for (let i = 0; i < c.n; i++) {
      accel(c.px[i], c.py[i], c.pz[i], dm, acc);
      c.vx[i] += 0.5 * h * acc[0];
      c.vy[i] += 0.5 * h * acc[1];
      c.vz[i] += 0.5 * h * acc[2];
      c.px[i] += h * c.vx[i];
      c.py[i] += h * c.vy[i];
      c.pz[i] += h * c.vz[i];
      accel(c.px[i], c.py[i], c.pz[i], dm, acc);
      c.vx[i] += 0.5 * h * acc[0];
      c.vy[i] += 0.5 * h * acc[1];
      c.vz[i] += 0.5 * h * acc[2];
    }
    left -= h;
    c.age += h;
    // centroid (cheap mean) and orbit bookkeeping
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (let i = 0; i < c.n; i++) {
      sx += c.px[i];
      sy += c.py[i];
      sz += c.pz[i];
    }
    c.cx = sx / c.n;
    c.cy = sy / c.n;
    c.cz = sz / c.n;
    const ang = Math.atan2(c.cy, c.cx);
    c.angAccum += wrapPi(ang - c.lastAng);
    c.lastAng = ang;
    const rr = Math.hypot(c.cx, c.cy);
    if (rr > c.rMax) c.rMax = rr;
    if (rr < c.rMin) c.rMin = rr;
  }
  if (c.age - c.lastTrailAge > 1.5) {
    c.lastTrailAge = c.age;
    c.trail[c.trailHead * 2] = c.cx;
    c.trail[c.trailHead * 2 + 1] = c.cy;
    c.trailHead = (c.trailHead + 1) % TRAIL;
    if (c.trailLen < TRAIL) c.trailLen++;
  }
}

/** Predict a path of a test particle (for the aim preview). Returns flat [x0,y0,x1,y1,...] */
export function predictPath(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  dm: boolean,
  totalMyr = 450,
  samples = 90,
): number[] {
  const out: number[] = [x, y];
  const a = [0, 0, 0];
  let px = x,
    py = y,
    pz = z,
    qx = vx,
    qy = vy,
    qz = vz;
  let t = 0;
  const every = totalMyr / samples;
  let next = every;
  while (t < totalMyr) {
    const r = Math.hypot(px, py, pz) + 30;
    const v = Math.hypot(qx, qy, qz) + 30;
    const h = Math.min(
      Math.max(0.02, Math.min(1.0, (0.02 * r) / v)),
      next - t > 1e-6 ? next - t : every,
    );
    accel(px, py, pz, dm, a);
    qx += 0.5 * h * a[0];
    qy += 0.5 * h * a[1];
    qz += 0.5 * h * a[2];
    px += h * qx;
    py += h * qy;
    pz += h * qz;
    accel(px, py, pz, dm, a);
    qx += 0.5 * h * a[0];
    qy += 0.5 * h * a[1];
    qz += 0.5 * h * a[2];
    t += h;
    if (t >= next - 1e-6) {
      out.push(px, py);
      next += every;
    }
  }
  return out;
}
export const orbitsCompleted = (c: Cluster) => Math.abs(c.angAccum) / TAU;
