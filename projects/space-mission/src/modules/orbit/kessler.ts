import { DEG, R_EARTH, TAU } from "./constants.ts";
import { sunSyncInclination } from "./kepler.ts";
import { OrbitSet } from "./orbitset.ts";
import { makeRng } from "./rng.ts";

/** Object classes stored in OrbitSet.group. */
export const K_SAT = 0;
export const K_DEBRIS = 1;
export const K_FRAGMENT = 2;

export type Flash = { x: number; y: number; z: number; age: number; kind: 0 | 1 };

export type KesslerConfig = {
  sats: number;
  debris: number;
  /** Capacity of the object store. When full, collisions create fewer fragments. */
  cap: number;
  /**
   * Distance (km) at which two objects count as colliding. Real cross-sections are metres; this is exaggerated
   * by orders of magnitude so a cascade unfolds in under a minute. Shown in the UI.
   */
  hitRadius: number;
  /** Fragments produced per collision. */
  fragments: number;
  /** One-sigma fragment kick, km/s. */
  kick: number;
};

export const DEFAULT_KESSLER: KesslerConfig = {
  sats: 260,
  debris: 380,
  cap: 3200,
  hitRadius: 22,
  fragments: 10,
  kick: 0.14,
};

const HASH = 8192;

/**
 * Kessler-syndrome demo: a LEO population in the 700-1000 km band. Once "armed" by a triggered collision, any two
 * objects that approach within `hitRadius` at > 0.5 km/s relative speed shatter into fragments with
 * momentum-conserving random kicks; low-perigee fragments re-enter. Deterministic for a given seed.
 */
export class KesslerSim {
  readonly cfg: KesslerConfig;
  readonly set: OrbitSet;
  readonly px: Float32Array;
  readonly py: Float32Array;
  readonly pz: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private vz: Float32Array;
  armed = false;
  collisions = 0;
  reentries = 0;
  initial = 0;
  peak = 0;
  flashes: Flash[] = [];
  private rng: () => number;
  private seed: number;
  private head = new Int32Array(HASH);
  private next: Int32Array;
  private cx: Int32Array;
  private cy: Int32Array;
  private cz: Int32Array;
  private pos = new Float64Array(3);
  private pos2 = new Float64Array(3);
  private vel = new Float64Array(3);
  private vel2 = new Float64Array(3);
  private pairs: number[] = [];
  private used: Uint8Array;

  constructor(seed = 11, cfg: Partial<KesslerConfig> = {}) {
    this.cfg = { ...DEFAULT_KESSLER, ...cfg };
    this.seed = seed;
    this.rng = makeRng(seed);
    const cap = this.cfg.cap;
    this.set = new OrbitSet(cap);
    this.px = new Float32Array(cap);
    this.py = new Float32Array(cap);
    this.pz = new Float32Array(cap);
    this.vx = new Float32Array(cap);
    this.vy = new Float32Array(cap);
    this.vz = new Float32Array(cap);
    this.next = new Int32Array(cap);
    this.cx = new Int32Array(cap);
    this.cy = new Int32Array(cap);
    this.cz = new Int32Array(cap);
    this.used = new Uint8Array(cap);
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    const rng = this.rng;
    const s = this.set;
    s.clear();
    this.armed = false;
    this.collisions = 0;
    this.reentries = 0;
    this.flashes.length = 0;
    // Inclination clusters: ISS-like 53°, 82° (Soviet), 98° sun-synchronous, plus a spread.
    const inc = () => {
      const r = rng();
      if (r < 0.28) return (52 + rng() * 3) * DEG;
      if (r < 0.5) return (81 + rng() * 3) * DEG;
      if (r < 0.8) return (97.5 + rng() * 1.5) * DEG;
      return (30 + rng() * 120) * DEG;
    };
    for (let i = 0; i < this.cfg.sats; i++) {
      const alt = 700 + rng() * 250;
      s.add(R_EARTH + alt, 0.001 * rng(), inc(), rng() * TAU, rng() * TAU, rng() * TAU, K_SAT);
    }
    for (let i = 0; i < this.cfg.debris; i++) {
      const alt = 680 + rng() * 330;
      s.add(R_EARTH + alt, 0.02 * rng(), inc(), rng() * TAU, rng() * TAU, rng() * TAU, K_DEBRIS);
    }
    void sunSyncInclination;
    this.initial = s.count;
    this.peak = s.count;
  }

  /** Count of objects by class. */
  counts() {
    const c = [0, 0, 0];
    for (let i = 0; i < this.set.count; i++) c[this.set.group[i]]++;
    return { sats: c[K_SAT], debris: c[K_DEBRIS], fragments: c[K_FRAGMENT], total: this.set.count };
  }

  /** Smash a random satellite with an impactor on a crossing orbit; arms the cascade. Returns false if nothing to hit. */
  trigger(t: number): boolean {
    const s = this.set;
    let target = -1;
    for (let tries = 0; tries < 200 && s.count > 0; tries++) {
      const i = Math.floor(this.rng() * s.count);
      if (s.group[i] === K_SAT) {
        target = i;
        break;
      }
    }
    if (target < 0) return false;
    const lead = 40; // seconds from now until the impact
    s.position(target, t + lead, this.pos);
    s.velocity(target, t + lead, this.vel);
    // impactor velocity: rotate the target velocity ~100 degrees about the radial direction (crossing orbit)
    const r = Math.hypot(this.pos[0], this.pos[1], this.pos[2]);
    const rx = this.pos[0] / r,
      ry = this.pos[1] / r,
      rz = this.pos[2] / r;
    const c = Math.cos(100 * DEG),
      sn = Math.sin(100 * DEG);
    // Rodrigues rotation about r̂
    const vx = this.vel[0],
      vy = this.vel[1],
      vz = this.vel[2];
    const dot = rx * vx + ry * vy + rz * vz;
    const cx = ry * vz - rz * vy,
      cy = rz * vx - rx * vz,
      cz = rx * vy - ry * vx;
    const ix = vx * c + cx * sn + rx * dot * (1 - c);
    const iy = vy * c + cy * sn + ry * dot * (1 - c);
    const iz = vz * c + cz * sn + rz * dot * (1 - c);
    s.addFromState(this.pos[0], this.pos[1], this.pos[2], ix, iy, iz, t + lead, K_DEBRIS);
    this.armed = true;
    return true;
  }

  /** Update positions for time t and (if armed) detect + resolve collisions. `realDt` ages the flashes. */
  step(t: number, realDt: number) {
    const s = this.set;
    const n0 = s.count;
    // age flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].age += realDt;
      if (this.flashes[i].age > 1.6) this.flashes.splice(i, 1);
    }
    // positions + re-entry removal
    const decayR = R_EARTH + 130;
    for (let i = 0; i < s.count; ) {
      s.position(i, t, this.pos);
      const r = Math.hypot(this.pos[0], this.pos[1], this.pos[2]);
      if (r < decayR) {
        this.pushFlash(this.pos[0], this.pos[1], this.pos[2], 1);
        s.remove(i);
        this.reentries++;
        continue;
      }
      this.px[i] = this.pos[0];
      this.py[i] = this.pos[1];
      this.pz[i] = this.pos[2];
      if (this.armed) {
        s.velocity(i, t, this.vel);
        this.vx[i] = this.vel[0];
        this.vy[i] = this.vel[1];
        this.vz[i] = this.vel[2];
      }
      i++;
    }
    void n0;
    if (!this.armed) return;
    this.detect(t);
    if (s.count > this.peak) this.peak = s.count;
  }

  private pushFlash(x: number, y: number, z: number, kind: 0 | 1) {
    if (this.flashes.length >= 64) this.flashes.shift();
    this.flashes.push({ x, y, z, age: 0, kind });
  }

  private detect(t: number) {
    const s = this.set;
    const n = s.count;
    const R = this.cfg.hitRadius;
    const inv = 1 / R;
    this.head.fill(-1);
    for (let i = 0; i < n; i++) {
      const ix = Math.floor(this.px[i] * inv),
        iy = Math.floor(this.py[i] * inv),
        iz = Math.floor(this.pz[i] * inv);
      this.cx[i] = ix;
      this.cy[i] = iy;
      this.cz[i] = iz;
      const h = hash3(ix, iy, iz);
      this.next[i] = this.head[h];
      this.head[h] = i;
    }
    this.pairs.length = 0;
    this.used.fill(0, 0, n);
    const R2 = R * R;
    for (let i = 0; i < n && this.pairs.length < 16; i++) {
      if (this.used[i]) continue;
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -1; dz <= 1; dz++) {
            const h = hash3(this.cx[i] + dx, this.cy[i] + dy, this.cz[i] + dz);
            for (let j = this.head[h]; j >= 0; j = this.next[j]) {
              if (this.pairs.length >= 16) break;
              if (j <= i || this.used[i] || this.used[j]) continue;
              const ex = this.px[i] - this.px[j],
                ey = this.py[i] - this.py[j],
                ez = this.pz[i] - this.pz[j];
              if (ex * ex + ey * ey + ez * ez > R2) continue;
              const rvx = this.vx[i] - this.vx[j],
                rvy = this.vy[i] - this.vy[j],
                rvz = this.vz[i] - this.vz[j];
              if (rvx * rvx + rvy * rvy + rvz * rvz < 0.25) continue; // same-orbit neighbours do not collide
              this.used[i] = 1;
              this.used[j] = 1;
              this.pairs.push(i, j);
            }
          }
    }
    if (this.pairs.length === 0) return;
    // spawn fragments first (appended), then remove parents from the highest index down
    const parents: number[] = [];
    for (let k = 0; k < this.pairs.length; k += 2) {
      const i = this.pairs[k],
        j = this.pairs[k + 1];
      s.position(i, t, this.pos);
      s.velocity(i, t, this.vel);
      s.velocity(j, t, this.vel2);
      const cmx = (this.vel[0] + this.vel2[0]) / 2,
        cmy = (this.vel[1] + this.vel2[1]) / 2,
        cmz = (this.vel[2] + this.vel2[2]) / 2;
      this.pushFlash(this.pos[0], this.pos[1], this.pos[2], 0);
      this.collisions++;
      const room = s.cap - s.count - 2;
      const nf = Math.max(0, Math.min(this.cfg.fragments, room));
      for (let f = 0; f < nf; f++) {
        // random direction on the sphere, gaussian-ish magnitude
        const u = this.rng() * 2 - 1,
          ph = this.rng() * TAU,
          sq = Math.sqrt(1 - u * u);
        const mag = this.cfg.kick * (this.rng() + this.rng() + this.rng() - 1.5) * 1.6;
        s.addFromState(
          this.pos[0],
          this.pos[1],
          this.pos[2],
          cmx + mag * sq * Math.cos(ph),
          cmy + mag * sq * Math.sin(ph),
          cmz + mag * u,
          t,
          K_FRAGMENT,
        );
      }
      parents.push(i, j);
    }
    parents.sort((a, b) => b - a);
    for (const idx of parents) s.remove(idx);
  }
}

function hash3(x: number, y: number, z: number): number {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) | 0;
  h ^= h >>> 13;
  return (h >>> 0) % HASH;
}
