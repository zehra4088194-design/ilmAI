import { rng } from "./rng.ts";

// Illustrative Milky Way - Andromeda encounter. Units: kpc, Gyr, solar masses.
// Each galaxy = one softened (Plummer) mass for disc+halo; the discs are test particles.
// Dynamical friction is a simple drag on the relative velocity. Not an N-body simulation: timings are tuned
// to the published range (first close pass ~4 Gyr, merger ~6 Gyr) and the disc orientation is idealised.
export const G_KPC = 4.4985e-6; // kpc^3 / (Msun Gyr^2)
export const KMS = 1.0227; // 1 km/s in kpc/Gyr

export const MW = { mass: 1.1e12, a: 15, rd: 3.2, rmax: 26, n: 1300 };
export const M31 = { mass: 1.6e12, a: 18, rd: 5.0, rmax: 36, n: 1700 };

const DT = 0.005;
const SNAP_EVERY = 0.1;
export const END_GYR = 8;
/** Present separation (kpc, ~2.5 Mly), approach speed and an assumed small tangential speed (km/s). */
export const START = { sep: 770, vr: -110, vt: 40 };
const DF_K = 1.15; // friction rate, 1/Gyr
const DF_R = 70; // friction range, kpc

type State = { x: Float64Array; y: Float64Array; vx: Float64Array; vy: Float64Array; c: Float64Array; t: number };

export class MilkomedaSim {
  readonly n1 = MW.n;
  readonly n = MW.n + M31.n;
  x = new Float64Array(this.n);
  y = new Float64Array(this.n);
  vx = new Float64Array(this.n);
  vy = new Float64Array(this.n);
  /** centres: [x1,y1,vx1,vy1,x2,y2,vx2,vy2] */
  c = new Float64Array(8);
  t = 0;
  /** index of the particle standing in for the Sun (about 8.2 kpc from the Milky Way's centre). */
  readonly sun = 0;
  private snaps: State[] = [];

  constructor(seed = 31) {
    const r = rng(seed);
    const mt = MW.mass + M31.mass;
    const sep = START.sep;
    const vr = START.vr * KMS;
    const vt = START.vt * KMS;
    // centre-of-mass frame: relative position (sep,0), relative velocity (vr, vt)
    this.c[0] = (-M31.mass / mt) * sep;
    this.c[1] = 0;
    this.c[2] = (-M31.mass / mt) * vr;
    this.c[3] = (-M31.mass / mt) * vt;
    this.c[4] = (MW.mass / mt) * sep;
    this.c[5] = 0;
    this.c[6] = (MW.mass / mt) * vr;
    this.c[7] = (MW.mass / mt) * vt;
    const fill = (g: typeof MW, off: number, cx: number, cy: number, cvx: number, cvy: number, rot: number, first: boolean) => {
      for (let i = 0; i < g.n; i++) {
        const k = off + i;
        let rad = g.rd * -Math.log(1 - r.next() * 0.985) * (0.55 + 0.45 * r.next());
        if (rad > g.rmax) rad = g.rmax * (0.5 + 0.5 * r.next());
        if (first && i === 0) rad = 8.2;
        const th = r.next() * Math.PI * 2;
        const vc = Math.sqrt((G_KPC * g.mass * rad * rad) / Math.pow(rad * rad + g.a * g.a, 1.5));
        this.x[k] = cx + rad * Math.cos(th);
        this.y[k] = cy + rad * Math.sin(th);
        this.vx[k] = cvx - rot * vc * Math.sin(th);
        this.vy[k] = cvy + rot * vc * Math.cos(th);
      }
    };
    fill(MW, 0, this.c[0], this.c[1], this.c[2], this.c[3], 1, true);
    fill(M31, MW.n, this.c[4], this.c[5], this.c[6], this.c[7], 1, false);
    this.save();
  }

  private save() {
    this.snaps[Math.round(this.t / SNAP_EVERY)] = {
      x: this.x.slice(),
      y: this.y.slice(),
      vx: this.vx.slice(),
      vy: this.vy.slice(),
      c: this.c.slice(),
      t: this.t,
    };
  }

  private restore(s: State) {
    this.x.set(s.x);
    this.y.set(s.y);
    this.vx.set(s.vx);
    this.vy.set(s.vy);
    this.c.set(s.c);
    this.t = s.t;
  }

  /** Centre separation in kpc. */
  separation() {
    return Math.hypot(this.c[4] - this.c[0], this.c[5] - this.c[1]);
  }

  private step() {
    const c = this.c;
    const dx = c[4] - c[0];
    const dy = c[5] - c[1];
    const eps2 = MW.a * MW.a + M31.a * M31.a;
    const d2 = dx * dx + dy * dy;
    const inv = 1 / Math.pow(d2 + eps2, 1.5);
    const a1 = G_KPC * M31.mass * inv; // acceleration of 1 per unit dx
    const a2 = G_KPC * MW.mass * inv;
    const d = Math.sqrt(d2);
    const fr = DF_K * Math.exp(-((d / DF_R) * (d / DF_R)));
    const rvx = c[6] - c[2];
    const rvy = c[7] - c[3];
    const mt = MW.mass + M31.mass;
    // kick
    const h = DT * 0.5;
    c[2] += (a1 * dx + (fr * rvx * M31.mass) / mt) * h;
    c[3] += (a1 * dy + (fr * rvy * M31.mass) / mt) * h;
    c[6] += (-a2 * dx - (fr * rvx * MW.mass) / mt) * h;
    c[7] += (-a2 * dy - (fr * rvy * MW.mass) / mt) * h;
    // particles (kick-drift with current centres, then update centres)
    const gm1 = G_KPC * MW.mass;
    const gm2 = G_KPC * M31.mass;
    const e1 = MW.a * MW.a;
    const e2 = M31.a * M31.a;
    const { x, y, vx, vy } = this;
    for (let i = 0; i < this.n; i++) {
      const px = x[i];
      const py = y[i];
      const ax1 = px - c[0];
      const ay1 = py - c[1];
      const ax2 = px - c[4];
      const ay2 = py - c[5];
      const i1 = gm1 / Math.pow(ax1 * ax1 + ay1 * ay1 + e1, 1.5);
      const i2 = gm2 / Math.pow(ax2 * ax2 + ay2 * ay2 + e2, 1.5);
      vx[i] -= (ax1 * i1 + ax2 * i2) * DT;
      vy[i] -= (ay1 * i1 + ay2 * i2) * DT;
      x[i] = px + vx[i] * DT;
      y[i] = py + vy[i] * DT;
    }
    // drift centres, second half-kick
    c[0] += c[2] * DT;
    c[1] += c[3] * DT;
    c[4] += c[6] * DT;
    c[5] += c[7] * DT;
    const dx2 = c[4] - c[0];
    const dy2 = c[5] - c[1];
    const inv2 = 1 / Math.pow(dx2 * dx2 + dy2 * dy2 + eps2, 1.5);
    const b1 = G_KPC * M31.mass * inv2;
    const b2 = G_KPC * MW.mass * inv2;
    const d3 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
    const fr2 = DF_K * Math.exp(-((d3 / DF_R) * (d3 / DF_R)));
    const rvx2 = c[6] - c[2];
    const rvy2 = c[7] - c[3];
    c[2] += (b1 * dx2 + (fr2 * rvx2 * M31.mass) / mt) * h;
    c[3] += (b1 * dy2 + (fr2 * rvy2 * M31.mass) / mt) * h;
    c[6] += (-b2 * dx2 - (fr2 * rvx2 * MW.mass) / mt) * h;
    c[7] += (-b2 * dy2 - (fr2 * rvy2 * MW.mass) / mt) * h;
    this.t += DT;
  }

  /** Advance (or rewind via a stored snapshot) to time tGyr. Cheap enough to call every frame. */
  seek(tGyr: number) {
    const target = Math.max(0, Math.min(END_GYR, tGyr));
    if (target < this.t - 1e-9) {
      const k = Math.min(Math.floor(target / SNAP_EVERY), this.snaps.length - 1);
      let i = k;
      while (i > 0 && !this.snaps[i]) i--;
      this.restore(this.snaps[i]);
    }
    let guard = 0;
    while (this.t + DT <= target + 1e-9 && guard++ < 4000) {
      const before = Math.floor(this.t / SNAP_EVERY + 1e-9);
      this.step();
      const after = Math.floor(this.t / SNAP_EVERY + 1e-9);
      if (after > before && !this.snaps[after]) this.save();
    }
  }
}

/** Times (Gyr) of local minima of the centre separation (pericentre passes), found by running a fresh sim. */
export function findPericentres(): number[] {
  const sim = new MilkomedaSim();
  const out: number[] = [];
  let prev = sim.separation();
  let prev2 = prev;
  for (let t = 0.02; t <= END_GYR; t += 0.02) {
    sim.seek(t);
    const s = sim.separation();
    if (prev < prev2 && prev <= s) out.push(t - 0.02);
    prev2 = prev;
    prev = s;
  }
  return out;
}
