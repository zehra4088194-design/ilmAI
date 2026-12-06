/**
 * Relativity Lab — 2D (x,z plane) N-body sim with a post-Newtonian "Schwarzschild" force, drawn on a 3D embedding fabric.
 *
 * Force on body i from source j (relative position d, relative velocity w, h = d x w):
 *   a = -(mu_j / r^2) * (1 + 3 h^2 / (c^2 r^2)) * d/r
 * This is exactly the gradient of the Schwarzschild effective potential V = -mu/r + h^2/2r^2 - mu h^2/(c^2 r^3)
 * (radial equation of a Schwarzschild geodesic in proper time), so it gives
 *   - perihelion advance 6 pi mu/(c^2 a (1-e^2)) per orbit (first order),
 *   - an ISCO at 3 r_s, unstable circular orbits down to 1.5 r_s (photon sphere), plunge orbits.
 * It is NOT a full N-body GR solution: multiple sources just add, sim time is used as the orbiting body's time.
 * Lengths are in "LU", time in "TU"; GM of 1 solar mass = GMU. The Schwarzschild radius per solar mass (rs1) is
 * exaggerated by a factor of ~10^4–10^5 (the real Sun has r_s/R ≈ 4e-6) so effects are visible.
 */
export const GMU = 60; // LU^3/TU^2 per solar mass
export const FAR = 45; // radius where each dent has faded to zero (embedding diagram cut-off)
export const MAXB = 360;
export const EXTENT = 26; // half size of the drawn fabric (LU)
export const REAL_RS_PER_RSUN = 4.2416e-6; // r_s(Sun)/R_sun (real)
export const SUN_R_LU = 3; // drawn radius of 1 M_sun star
export type Kind = "star" | "neutron" | "hole" | "planet" | "probe" | "cloud" | "gas";
export const isMassive = (k: Kind) => k === "star" || k === "neutron" || k === "hole";

export type Body = {
  id: number;
  kind: Kind;
  m: number; // solar masses (0 = test particle)
  x: number; z: number; vx: number; vz: number;
  alive: boolean;
  scripted: boolean; // moved by the merger script instead of the integrator
  color: string;
  label: string;
  tau: number; // proper time accumulated (TU), approx. static-observer formula
  rate: number; // last dtau/dt
  // orbit tracking (relative to the dominant source)
  prim: number; ang: number; lastTheta: number; prevR: number; prevDr: number; prevX: number; prevZ: number;
  rMaxSince: number; periAng: number; rPeri: number; precess: number; precSum: number; precN: number;
  rMin: number; bound: boolean; revs: number; age: number;
  trail: Float32Array; tHead: number; tCount: number;
  peri: Float32Array; periN: number; // last periapsis points (x,z)*PERI
};
export const TRAIL = 160;
export const PERI = 10;

export type Merger = {
  m1: number; m2: number; a0: number; tau: number; t: number; tMerge: number; merged: boolean; tAfter: number;
  omega0: number; b1: number; b2: number; fx: number; omegaRd: number; tauRd: number; aIsco: number; phase: number; a: number;
};

export type Stats = { captured: number; crashed: number; escaped: number; merges: number; mergerDone: boolean; substepsLast: number; slowed: boolean };

export class RelSim {
  bodies: Body[] = [];
  rs1 = 0.2; // Schwarzschild radius of 1 M_sun in LU
  dentExag = 1.5;
  gwVisual = 2.5;
  spin = 0; // a* for hole frame-dragging tracers
  time = 0;
  nextId = 1;
  merger: Merger | null = null;
  stats: Stats = { captured: 0, crashed: 0, escaped: 0, merges: 0, mergerDone: false, substepsLast: 0, slowed: false };
  private src: number[] = [];
  private st = new Float64Array(MAXB * 4);
  private k1 = new Float64Array(MAXB * 4);
  private k2 = new Float64Array(MAXB * 4);
  private k3 = new Float64Array(MAXB * 4);
  private k4 = new Float64Array(MAXB * 4);
  private tmp = new Float64Array(MAXB * 4);
  private seed = 12345;
  private dtNext = 0.005;

  get c2() { return (2 * GMU) / this.rs1; }
  get c() { return Math.sqrt(this.c2); }
  /** how many times larger than reality r_s/R of the Sun is drawn */
  get exaggeration() { return (this.rs1 / SUN_R_LU) / REAL_RS_PER_RSUN; }
  rand() { this.seed = (this.seed * 1664525 + 1013904223) >>> 0; return this.seed / 4294967296; }
  rsOf(b: Body) { return this.rs1 * b.m; }
  radiusOf(b: Body): number {
    switch (b.kind) {
      case "star": return SUN_R_LU * Math.pow(Math.max(b.m, 0.05), 0.8);
      case "neutron": return Math.max(2.9 * this.rsOf(b), 0.35);
      case "hole": return this.rsOf(b);
      case "planet": return 0.32;
      default: return 0.1;
    }
  }

  spawn(kind: Kind, x: number, z: number, vx: number, vz: number, m?: number, color?: string, label?: string): Body | null {
    // All integrator and drawing buffers have MAXB slots, including dead bodies
    // until compaction. Refuse an extra body if there is no disposable gas left.
    if (this.bodies.length >= MAXB) this.cull();
    if (this.bodies.length >= MAXB) return null;
    const mass = m ?? (kind === "planet" ? 0.002 : kind === "star" ? 1 : kind === "neutron" ? 1.4 : kind === "hole" ? 6 : 0);
    const tr = kind === "cloud" || kind === "gas" ? new Float32Array(0) : new Float32Array(TRAIL * 2);
    const b: Body = {
      id: this.nextId++, kind, m: mass, x, z, vx, vz, alive: true, scripted: false,
      color: color ?? defaultColor(kind), label: label ?? defaultLabel(kind), tau: 0, rate: 1,
      prim: -1, ang: 0, lastTheta: 0, prevR: 0, prevDr: 0, prevX: x, prevZ: z, rMaxSince: 0, periAng: NaN, rPeri: 0,
      precess: NaN, precSum: 0, precN: 0, rMin: Infinity, bound: false, revs: 0, age: 0,
      trail: tr, tHead: 0, tCount: 0, peri: new Float32Array(PERI * 2), periN: 0,
    };
    this.bodies.push(b);
    this.rebuildSources();
    return b;
  }
  private cull() {
    for (const b of this.bodies) if (b.alive && (b.kind === "gas" || b.kind === "cloud")) { b.alive = false; }
    this.compact();
  }
  compact() { this.bodies = this.bodies.filter((b) => b.alive); this.rebuildSources(); }
  rebuildSources() { this.src = []; this.bodies.forEach((b, i) => { if (b.alive && b.m > 0) this.src.push(i); }); }
  clear() { this.bodies = []; this.src = []; this.merger = null; this.time = 0; }
  reset(preset: "sun" | "ns" | "bh" | "empty") {
    this.clear();
    this.stats = { captured: 0, crashed: 0, escaped: 0, merges: 0, mergerDone: false, substepsLast: 0, slowed: false };
    if (preset === "sun") this.spawn("star", 0, 0, 0, 0, 1, "#ffcf6a", "Sun-like star");
    if (preset === "ns") this.spawn("neutron", 0, 0, 0, 0, 1.4, "#bfe3ff", "Neutron star");
    if (preset === "bh") this.spawn("hole", 0, 0, 0, 0, 6, "#000", "Black hole");
  }
  /** strongest-pull source for a position (index in bodies) or -1 */
  dominant(x: number, z: number, skip = -1): number {
    let best = -1, bv = 0;
    for (const j of this.src) {
      if (j === skip) continue;
      const s = this.bodies[j];
      if (!s.alive) continue;
      const d2 = (x - s.x) ** 2 + (z - s.z) ** 2 + 1e-6;
      const v = s.m / d2;
      if (v > bv) { bv = v; best = j; }
    }
    return best;
  }
  circularSpeed(src: Body, r: number): number {
    const mu = GMU * src.m, rs = this.rsOf(src);
    const d = 1 - (1.5 * rs) / r;
    return d <= 0.02 ? this.c * 0.98 : Math.min(Math.sqrt(mu / r / d), this.c * 0.98);
  }
  /** velocity of a prograde circular orbit about the dominant source at (x,z), or null when there is no source */
  circularVel(x: number, z: number): [number, number] | null {
    const j = this.dominant(x, z);
    if (j < 0) return null;
    const s = this.bodies[j];
    const dx = x - s.x, dz = z - s.z, r = Math.hypot(dx, dz) || 1;
    const v = this.circularSpeed(s, r);
    return [s.vx - (dz / r) * v, s.vz + (dx / r) * v];
  }
  /** spawn on a prograde circular orbit around the dominant source (or at rest if none) */
  spawnCircular(kind: Kind, x: number, z: number, m?: number, color?: string, label?: string): Body | null {
    const v = this.circularVel(x, z);
    return this.spawn(kind, x, z, v ? v[0] : 0, v ? v[1] : 0, m, color, label);
  }
  /** Mercury-like probe: eccentricity e, semi-major axis a (LU) about the heaviest source, starting at perihelion. */
  spawnMercury(a = 14, e = 0.2056): Body | null {
    let j = -1;
    for (const k of this.src) if (j < 0 || this.bodies[k].m > this.bodies[j].m) j = k;
    if (j < 0) return null;
    const s = this.bodies[j];
    const rp = a * (1 - e), mu = GMU * s.m;
    const v = Math.sqrt(mu * (2 / rp - 1 / a));
    return this.spawn("planet", s.x + rp, s.z, s.vx, s.vz + v, 0.0002, "#c9a47a", "Mercury-like");
  }
  /** a small blob of test particles (spaghettification demo) */
  spawnCloud(x: number, z: number, vx: number, vz: number, n = 26, radius = 0.55) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, q = i % 2 ? 1 : 0.5;
      this.spawn("cloud", x + Math.cos(a) * radius * q, z + Math.sin(a) * radius * q, vx, vz, 0, "#ffb86b", "Debris");
    }
    this.spawn("cloud", x, z, vx, vz, 0, "#ffb86b", "Debris");
  }
  /** accretion disc of test particles on circular orbits outside the ISCO of the heaviest source */
  spawnDisc(n = 200) {
    let j = -1;
    for (const k of this.src) if (j < 0 || this.bodies[k].m > this.bodies[j].m) j = k;
    if (j < 0) return;
    const s = this.bodies[j];
    const rs = this.rsOf(s);
    const rIn = s.kind === "hole" ? 3.05 * rs : this.radiusOf(s) * 1.4;
    const rOut = rIn * 2.6;
    for (let i = 0; i < n; i++) {
      const r = rIn + (rOut - rIn) * Math.sqrt(this.rand());
      const th = this.rand() * Math.PI * 2;
      const v = this.circularSpeed(s, r);
      this.spawn("gas", s.x + Math.cos(th) * r, s.z + Math.sin(th) * r, s.vx - Math.sin(th) * v, s.vz + Math.cos(th) * v, 0, "#ff9a3c", "Gas");
    }
  }

  // ------------------------------------------------------------------ fabric geometry
  /** Flamm-paraboloid depth of one source at radius r (LU), already scaled by dentExag. */
  dentDepth(b: Body, r: number): number {
    const rs = Math.min(Math.max(this.rsOf(b), 1e-4), 40);
    const reff = Math.max(r, this.radiusOf(b), rs * 1.0001);
    if (reff >= FAR) return 0;
    const zmax = 2 * Math.sqrt(rs * (FAR - rs));
    return (zmax - 2 * Math.sqrt(rs * (reff - rs))) * this.dentExag;
  }
  /** height (y, negative = down) of the fabric at (x,z): sum of dents + gravitational-wave ripples */
  surfaceY(x: number, z: number): number {
    let y = 0;
    for (const j of this.src) {
      const s = this.bodies[j];
      if (!s.alive) continue;
      y -= this.dentDepth(s, Math.hypot(x - s.x, z - s.z));
    }
    if (this.merger) y += this.gwHeight(x, z) * this.gwVisual;
    return y;
  }

  // ------------------------------------------------------------------ merger (analytic Peters inspiral + ringdown)
  startMerger(m1 = 8, m2 = 6, tMerge = 22) {
    this.reset("empty");
    const M = m1 + m2, rsTot = this.rs1 * M, aIsco = 3 * rsTot, a0 = Math.max(aIsco * 2.4, 16);
    const tau = tMerge / (1 - Math.pow(aIsco / a0, 4));
    const omega0 = Math.sqrt((GMU * M) / (a0 * a0 * a0));
    const b1 = this.spawn("hole", 0, 0, 0, 0, m1, "#000", "Hole A")!, b2 = this.spawn("hole", 0, 0, 0, 0, m2, "#000", "Hole B")!;
    b1.scripted = b2.scripted = true;
    const mf = M * (1 - 0.048);
    const gmOverC3 = (GMU * mf) / Math.pow(this.c, 3);
    this.merger = { m1, m2, a0, tau, t: 0, tMerge, merged: false, tAfter: 0, omega0, b1: b1.id, b2: b2.id, fx: 0, omegaRd: 0.3737 / gmOverC3, tauRd: gmOverC3 / 0.089, aIsco, phase: 0, a: a0 };
    this.stats.mergerDone = false;
    this.placeMerger();
  }
  private phaseAt(t: number): number {
    const m = this.merger!;
    if (t <= 0) return m.omega0 * t;
    const u = Math.max(0, 1 - Math.min(t, m.tMerge) / m.tau);
    let ph = m.omega0 * m.tau * (8 / 5) * (1 - Math.pow(u, 5 / 8));
    if (t > m.tMerge) ph += (m.omegaRd / 2) * (t - m.tMerge);
    return ph; // orbital phase; GW phase is 2x
  }
  private placeMerger() {
    const m = this.merger!;
    if (m.merged) return;
    const u = Math.max(1e-6, 1 - m.t / m.tau);
    m.a = m.a0 * Math.pow(u, 0.25);
    m.phase = this.phaseAt(m.t);
    const M = m.m1 + m.m2;
    const b1 = this.bodies.find((b) => b.id === m.b1), b2 = this.bodies.find((b) => b.id === m.b2);
    if (!b1 || !b2) return;
    b1.x = Math.cos(m.phase) * m.a * (m.m2 / M); b1.z = Math.sin(m.phase) * m.a * (m.m2 / M);
    b2.x = -Math.cos(m.phase) * m.a * (m.m1 / M); b2.z = -Math.sin(m.phase) * m.a * (m.m1 / M);
    const w = m.a > 0 ? Math.sqrt((GMU * M) / (m.a * m.a * m.a)) : 0;
    b1.vx = -Math.sin(m.phase) * w * m.a * (m.m2 / M); b1.vz = Math.cos(m.phase) * w * m.a * (m.m2 / M);
    b2.vx = -b1.vx * (m.m1 / m.m2); b2.vz = -b1.vz * (m.m1 / m.m2);
  }
  private stepMerger(dt: number) {
    const m = this.merger!;
    m.t += dt;
    if (!m.merged && m.a <= m.aIsco * 1.0001) {
      m.merged = true; m.tMerge = m.t; this.stats.mergerDone = true; this.stats.merges++;
      for (const b of this.bodies) if (b.id === m.b1 || b.id === m.b2) b.alive = false;
      this.spawn("hole", 0, 0, 0, 0, (m.m1 + m.m2) * (1 - 0.048), "#000", "Remnant hole");
    }
    if (m.merged) m.tAfter = m.t - m.tMerge;
    else this.placeMerger();
    // the analytic phase formula uses tMerge for the ringdown start; keep it in sync
    if (!m.merged && m.t >= m.tMerge) m.tMerge = m.t;
  }
  /** Quadrupole-pattern ripple height (LU, before gwVisual). Retarded with a slowed visual wave speed. */
  gwHeight(x: number, z: number): number {
    const m = this.merger;
    if (!m) return 0;
    const cw = 7; // visual wave speed (LU/TU) — real waves travel at c
    const r = Math.hypot(x, z) + 1.5;
    const tr = m.t - r / cw;
    if (tr <= 0) return 0;
    const theta = Math.atan2(z, x);
    let amp: number, ph: number;
    const tm = m.merged ? m.tMerge : Infinity;
    if (tr < tm) {
      const u = Math.max(1e-6, 1 - tr / m.tau);
      amp = 1.1 * Math.pow(Math.pow(u, -3 / 8), 2 / 3); // (Omega/Omega0)^(2/3)
      ph = this.phaseAt(tr);
    } else {
      const uP = Math.max(1e-6, 1 - Math.min(tm, m.tMerge) / m.tau);
      const peak = 1.1 * Math.pow(Math.pow(uP, -3 / 8), 2 / 3) * 1.6;
      amp = peak * Math.exp(-(tr - tm) / (m.tauRd * 6));
      ph = this.phaseAt(tm - 1e-9) + (m.omegaRd / 2) * (tr - tm);
    }
    return (amp * Math.cos(2 * (ph - theta))) / (1 + r / 5);
  }

  // ------------------------------------------------------------------ integration
  private accel(s: Float64Array, out: Float64Array, n: number): number {
    let tmin = 1e9;
    const c2 = this.c2;
    for (let i = 0; i < n; i++) {
      const b = this.bodies[i];
      if (!b.alive || b.scripted) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = out[i * 4 + 3] = 0; continue; }
      const xi = s[i * 4], zi = s[i * 4 + 1], vxi = s[i * 4 + 2], vzi = s[i * 4 + 3];
      let ax = 0, az = 0;
      for (let q = 0; q < this.src.length; q++) {
        const j = this.src[q];
        if (j === i) continue;
        const sj = this.bodies[j];
        if (!sj.alive) continue;
        const xj = sj.scripted ? sj.x : s[j * 4], zj = sj.scripted ? sj.z : s[j * 4 + 1];
        const vxj = sj.scripted ? sj.vx : s[j * 4 + 2], vzj = sj.scripted ? sj.vz : s[j * 4 + 3];
        const dx = xi - xj, dz = zi - zj;
        const r2 = dx * dx + dz * dz + 1e-6, r = Math.sqrt(r2);
        const h = dx * (vzi - vzj) - dz * (vxi - vxj);
        const mu = GMU * sj.m;
        const f = -(mu / (r2 * r)) * (1 + (3 * h * h) / (c2 * r2));
        ax += f * dx; az += f * dz;
        const tdyn = Math.sqrt((r2 * r) / mu);
        if (tdyn < tmin) tmin = tdyn;
      }
      out[i * 4] = vxi; out[i * 4 + 1] = vzi; out[i * 4 + 2] = ax; out[i * 4 + 3] = az;
    }
    return tmin;
  }
  private rk4(dt: number): number {
    const n = this.bodies.length, N = n * 4, s = this.st, k1 = this.k1, k2 = this.k2, k3 = this.k3, k4 = this.k4, t = this.tmp;
    for (let i = 0; i < n; i++) { const b = this.bodies[i]; s[i * 4] = b.x; s[i * 4 + 1] = b.z; s[i * 4 + 2] = b.vx; s[i * 4 + 3] = b.vz; }
    const tmin = this.accel(s, k1, n);
    for (let i = 0; i < N; i++) t[i] = s[i] + 0.5 * dt * k1[i];
    this.accel(t, k2, n);
    for (let i = 0; i < N; i++) t[i] = s[i] + 0.5 * dt * k2[i];
    this.accel(t, k3, n);
    for (let i = 0; i < N; i++) t[i] = s[i] + dt * k3[i];
    this.accel(t, k4, n);
    for (let i = 0; i < n; i++) {
      const b = this.bodies[i];
      if (!b.alive || b.scripted) continue;
      const o = i * 4;
      b.x += (dt / 6) * (k1[o] + 2 * k2[o] + 2 * k3[o] + k4[o]);
      b.z += (dt / 6) * (k1[o + 1] + 2 * k2[o + 1] + 2 * k3[o + 1] + k4[o + 1]);
      b.vx += (dt / 6) * (k1[o + 2] + 2 * k2[o + 2] + 2 * k3[o + 2] + k4[o + 2]);
      b.vz += (dt / 6) * (k1[o + 3] + 2 * k2[o + 3] + 2 * k3[o + 3] + k4[o + 3]);
    }
    return tmin;
  }

  /** Advance by dt TU of simulation time (call once per frame with dt*speed). */
  step(dt: number) {
    if (dt <= 0) return;
    let left = dt, n = 0;
    this.stats.slowed = false;
    while (left > 1e-9 && n < 160) {
      const h = Math.min(left, this.dtNext);
      const tmin = this.rk4(h);
      this.time += h; left -= h; n++;
      if (this.merger) this.stepMerger(h);
      this.after(h);
      this.dtNext = Math.max(1e-4, Math.min(0.02, 0.02 * tmin));
    }
    if (left > 1e-9) this.stats.slowed = true;
    this.stats.substepsLast = n;
    let dead = false;
    for (const b of this.bodies) if (!b.alive) dead = true;
    if (dead) this.compact();
  }

  private after(h: number) {
    const c2 = this.c2;
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      if (!b.alive) continue;
      b.age += h;
      if (b.scripted) continue;
      // capture / collisions with sources
      let pot = 0;
      for (const j of this.src) {
        if (j === i) continue;
        const s = this.bodies[j];
        if (!s.alive) continue;
        const d = Math.hypot(b.x - s.x, b.z - s.z), rs = this.rsOf(s);
        pot += rs / Math.max(d, 1e-6);
        const lim = s.kind === "hole" ? rs : this.radiusOf(s) * 0.92;
        if (d < lim && !s.scripted && (b.m < s.m || b.m === 0)) {
          b.alive = false;
          if (s.kind === "hole") this.stats.captured++; else this.stats.crashed++;
          if (b.m > 0) { const M = s.m + b.m; s.vx = (s.vx * s.m + b.vx * b.m) / M; s.vz = (s.vz * s.m + b.vz * b.m) / M; s.m = M; if (b.m > 0.01) this.stats.merges++; }
          break;
        }
      }
      if (!b.alive) continue;
      if (Math.hypot(b.x, b.z) > 90) { b.alive = false; this.stats.escaped++; continue; }
      // clock: static-observer approximation, weak sum over sources
      const v2 = b.vx * b.vx + b.vz * b.vz;
      b.rate = Math.sqrt(Math.max(0, 1 - pot - v2 / c2));
      b.tau += h * b.rate;
      if (b.kind === "cloud" || b.kind === "gas") continue;
      // trail
      if (b.trail.length) {
        const last = (b.tHead + TRAIL - 1) % TRAIL;
        if (b.tCount === 0 || Math.hypot(b.x - b.trail[last * 2], b.z - b.trail[last * 2 + 1]) > 0.18) {
          b.trail[b.tHead * 2] = b.x; b.trail[b.tHead * 2 + 1] = b.z;
          b.tHead = (b.tHead + 1) % TRAIL; if (b.tCount < TRAIL) b.tCount++;
        }
      }
      if (b.m > 0.5 || b.kind === "star") continue; // heavy bodies are not orbit-tracked
      this.track(b);
    }
  }

  private track(b: Body) {
    const j = this.dominant(b.x, b.z, this.bodies.indexOf(b));
    if (j < 0) return;
    const p = this.bodies[j];
    const dx = b.x - p.x, dz = b.z - p.z, r = Math.hypot(dx, dz), th = Math.atan2(dz, dx);
    if (b.prim !== p.id) {
      b.prim = p.id; b.lastTheta = th; b.ang = 0; b.prevR = r; b.prevDr = 0; b.rMaxSince = r; b.periAng = NaN; b.rMin = r;
      b.prevX = b.x; b.prevZ = b.z; return;
    }
    let d = th - b.lastTheta;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    b.ang += d; b.lastTheta = th; b.revs = Math.abs(b.ang) / (2 * Math.PI);
    if (r < b.rMin) b.rMin = r;
    if (r > b.rMaxSince) b.rMaxSince = r;
    const dr = r - b.prevR;
    if (b.prevDr < 0 && dr >= 0 && b.rMaxSince - b.prevR > 0.03 * b.prevR) {
      // periapsis passed between the previous and current sample
      if (!Number.isNaN(b.periAng)) {
        const shift = Math.abs(b.ang - b.periAng) - 2 * Math.PI;
        b.precess = shift; b.precSum += shift; b.precN++;
      }
      b.periAng = b.ang; b.rPeri = b.prevR; b.rMaxSince = b.prevR;
      const k = (b.periN % PERI) * 2; b.peri[k] = b.prevX; b.peri[k + 1] = b.prevZ; b.periN++;
    }
    b.prevDr = dr; b.prevR = r; b.prevX = b.x; b.prevZ = b.z;
    const v2 = (b.vx - p.vx) ** 2 + (b.vz - p.vz) ** 2;
    b.bound = 0.5 * v2 - (GMU * p.m) / r < 0;
  }
}

function defaultColor(k: Kind) {
  return k === "star" ? "#ffcf6a" : k === "neutron" ? "#bfe3ff" : k === "hole" ? "#000" : k === "planet" ? "#5aa9ff" : k === "probe" ? "#e7e2d6" : "#ffb86b";
}
function defaultLabel(k: Kind) {
  return { star: "Star", neutron: "Neutron star", hole: "Black hole", planet: "Planet", probe: "Probe", cloud: "Debris", gas: "Gas" }[k];
}
