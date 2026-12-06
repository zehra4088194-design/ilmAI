import { MU_EARTH, TAU } from "./constants.ts";
import { perifocalAxes, solveKepler } from "./kepler.ts";

const AX = new Float64Array(6);

/**
 * Struct-of-arrays store of Keplerian orbits (Earth-centred inertial frame, km, s).
 * Everything is typed arrays so propagating thousands of objects per frame allocates nothing.
 * Time is always "seconds since the scene epoch"; m0 is the mean anomaly at t = 0.
 */
export class OrbitSet {
  count = 0;
  readonly cap: number;
  readonly a: Float64Array;
  readonly e: Float64Array;
  readonly b: Float64Array; // semi-minor axis
  readonly n: Float64Array; // mean motion, rad/s
  readonly m0: Float64Array;
  readonly px: Float64Array;
  readonly py: Float64Array;
  readonly pz: Float64Array;
  readonly qx: Float64Array;
  readonly qy: Float64Array;
  readonly qz: Float64Array;
  readonly group: Uint8Array;

  constructor(cap: number) {
    this.cap = cap;
    const f = () => new Float64Array(cap);
    this.a = f();
    this.e = f();
    this.b = f();
    this.n = f();
    this.m0 = f();
    this.px = f();
    this.py = f();
    this.pz = f();
    this.qx = f();
    this.qy = f();
    this.qz = f();
    this.group = new Uint8Array(cap);
  }

  /** Add an orbit from classical elements (angles in radians). Returns the index or -1 when full. */
  add(a: number, e: number, inc: number, raan: number, argp: number, M0: number, group = 0): number {
    if (this.count >= this.cap) return -1;
    const i = this.count++;
    perifocalAxes(inc, raan, argp, AX);
    this.setAxes(i, a, e, M0, group);
    return i;
  }

  private setAxes(i: number, a: number, e: number, M0: number, group: number) {
    this.a[i] = a;
    this.e[i] = e;
    this.b[i] = a * Math.sqrt(1 - e * e);
    this.n[i] = Math.sqrt(MU_EARTH / (a * a * a));
    this.m0[i] = M0;
    this.px[i] = AX[0];
    this.py[i] = AX[1];
    this.pz[i] = AX[2];
    this.qx[i] = AX[3];
    this.qy[i] = AX[4];
    this.qz[i] = AX[5];
    this.group[i] = group;
  }

  /**
   * Add an orbit from an inertial state vector at time t. Returns the index, or -1 when the orbit is
   * unbound / too eccentric to propagate with the elliptic Kepler solver, or the set is full.
   */
  addFromState(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    t: number,
    group = 0,
  ): number {
    if (this.count >= this.cap) return -1;
    const r = Math.sqrt(x * x + y * y + z * z);
    const v2 = vx * vx + vy * vy + vz * vz;
    const energy = v2 / 2 - MU_EARTH / r;
    if (energy >= 0) return -1;
    const a = -MU_EARTH / (2 * energy);
    const rv = x * vx + y * vy + z * vz;
    const k = v2 - MU_EARTH / r;
    let ex = (k * x - rv * vx) / MU_EARTH;
    let ey = (k * y - rv * vy) / MU_EARTH;
    let ez = (k * z - rv * vz) / MU_EARTH;
    const e = Math.sqrt(ex * ex + ey * ey + ez * ez);
    if (e > 0.995) return -1;
    // angular momentum direction
    let hx = y * vz - z * vy;
    let hy = z * vx - x * vz;
    let hz = x * vy - y * vx;
    const hm = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
    hx /= hm;
    hy /= hm;
    hz /= hm;
    if (e < 1e-6) {
      ex = x / r;
      ey = y / r;
      ez = z / r;
    } else {
      ex /= e;
      ey /= e;
      ez /= e;
    }
    // Q = h x P
    const qx = hy * ez - hz * ey;
    const qy = hz * ex - hx * ez;
    const qz = hx * ey - hy * ex;
    const nu = Math.atan2((qx * x + qy * y + qz * z) / r, (ex * x + ey * y + ez * z) / r);
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
    const M = E - e * Math.sin(E);
    const i = this.count++;
    AX[0] = ex;
    AX[1] = ey;
    AX[2] = ez;
    AX[3] = qx;
    AX[4] = qy;
    AX[5] = qz;
    const n = Math.sqrt(MU_EARTH / (a * a * a));
    this.setAxes(i, a, e, M - n * t, group);
    return i;
  }

  /** Remove index i by moving the last element into its slot (indices are not stable across removals). */
  remove(i: number) {
    const l = --this.count;
    if (i === l) return;
    this.a[i] = this.a[l];
    this.e[i] = this.e[l];
    this.b[i] = this.b[l];
    this.n[i] = this.n[l];
    this.m0[i] = this.m0[l];
    this.px[i] = this.px[l];
    this.py[i] = this.py[l];
    this.pz[i] = this.pz[l];
    this.qx[i] = this.qx[l];
    this.qy[i] = this.qy[l];
    this.qz[i] = this.qz[l];
    this.group[i] = this.group[l];
  }

  clear() {
    this.count = 0;
  }

  /** Inertial position of orbit i at time t into out[0..2]. */
  position(i: number, t: number, out: Float64Array) {
    const M = this.m0[i] + this.n[i] * t;
    const e = this.e[i];
    let x: number, y: number;
    if (e < 1e-9) {
      x = this.a[i] * Math.cos(M);
      y = this.a[i] * Math.sin(M);
    } else {
      const E = solveKepler(M, e);
      x = this.a[i] * (Math.cos(E) - e);
      y = this.b[i] * Math.sin(E);
    }
    out[0] = x * this.px[i] + y * this.qx[i];
    out[1] = x * this.py[i] + y * this.qy[i];
    out[2] = x * this.pz[i] + y * this.qz[i];
  }

  /** Inertial velocity of orbit i at time t into out[0..2] (km/s). */
  velocity(i: number, t: number, out: Float64Array) {
    const M = this.m0[i] + this.n[i] * t;
    const e = this.e[i];
    const E = e < 1e-9 ? M : solveKepler(M, e);
    const dE = this.n[i] / (1 - e * Math.cos(E));
    const vx = -this.a[i] * Math.sin(E) * dE;
    const vy = this.b[i] * Math.cos(E) * dE;
    out[0] = vx * this.px[i] + vy * this.qx[i];
    out[1] = vx * this.py[i] + vy * this.qy[i];
    out[2] = vx * this.pz[i] + vy * this.qz[i];
  }

  periapsisRadius(i: number) {
    return this.a[i] * (1 - this.e[i]);
  }
  apoapsisRadius(i: number) {
    return this.a[i] * (1 + this.e[i]);
  }
  period(i: number) {
    return TAU / this.n[i];
  }
}

