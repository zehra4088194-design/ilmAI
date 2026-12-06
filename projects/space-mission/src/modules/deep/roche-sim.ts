/**
 * Roche-limit toy: a moon made of N bonded particles orbiting a planet (2D, top-down).
 * Units: planet GM = 1, planet radius = 1. The moon's size and density are set by `densityRatio`
 * (rho_planet / rho_moon). Gravity is 1/r² (softened) in a plane, so numbers are approximate.
 * Pure TypeScript: no DOM.
 */

export const PLANET_R = 1;
const SOFT2 = 0.03 * 0.03;

export type RocheOpts = {
  /** rho_planet / rho_moon. Earth/Moon = 1.65. Saturn/ice moon ~0.7. */
  densityRatio: number;
  /** Moon radius in planet radii. */
  moonRadius: number;
  /** Starting circular orbit radius, planet radii. */
  startDist: number;
  /** 0 = loose rubble pile ... 1 = strong rock (bond spring strength). */
  strength: number;
  n?: number;
  seed?: number;
};

export type RocheState = {
  n: number;
  alive: number;
  x: Float64Array;
  y: Float64Array;
  vx: Float64Array;
  vy: Float64Array;
  ax: Float64Array;
  ay: Float64Array;
  active: Uint8Array;
  /** Bond list: pairs (i,j), rest length, alive flag. */
  bi: Int32Array;
  bj: Int32Array;
  brest: Float64Array;
  balive: Uint8Array;
  nb: number;
  mi: number; // particle mass
  moonMass: number;
  spacing: number;
  moonRadius: number;
  densityRatio: number;
  strength: number;
  t: number;
  /** Distance (planet radii) at which the moon first lost >=15% of its bonds. NaN until it happens. */
  firstBreak: number;
  accreted: number;
  /** Drag coefficient on the moon's centre-of-mass velocity (1/time). Fades out as the moon loses coherence. */
  drag: number;
  kBond: number;
  /** Fraction of living particles within 1.7 moon radii of the centroid (1 = one clump). */
  coherence: number;
  step: number;
};

function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roche limit in planet radii. fluid: 2.44 k, rigid: 1.26 k, with k = (rho_p / rho_m)^(1/3). */
export const rocheDistance = (densityRatio: number, fluid: boolean): number => (fluid ? 2.44 : 1.26) * Math.cbrt(densityRatio) * PLANET_R;

/** Moon / planet mass ratio for a given radius ratio and density ratio. */
export const moonMassRatio = (moonRadius: number, densityRatio: number): number => Math.pow(moonRadius / PLANET_R, 3) / densityRatio;

export function createRoche(opts: RocheOpts): RocheState {
  const n = opts.n ?? 96;
  const rnd = mulberry(opts.seed ?? 7);
  const mMoon = moonMassRatio(opts.moonRadius, opts.densityRatio);
  const mi = mMoon / n;
  // Hex-packed disc of n particles, radius moonRadius.
  const pts: Array<[number, number]> = [];
  const spacing = Math.sqrt((Math.PI * opts.moonRadius * opts.moonRadius) / (n * 0.9069));
  const rowH = spacing * 0.8660254;
  const R = opts.moonRadius;
  for (let row = -Math.ceil(R / rowH); row <= Math.ceil(R / rowH); row++) {
    for (let col = -Math.ceil(R / spacing) - 1; col <= Math.ceil(R / spacing) + 1; col++) {
      const px = col * spacing + (row & 1 ? spacing / 2 : 0);
      const py = row * rowH;
      if (Math.hypot(px, py) <= R * 1.02) pts.push([px, py]);
    }
  }
  while (pts.length > n) pts.pop();
  const count = pts.length;
  const st: RocheState = {
    n: count,
    alive: count,
    x: new Float64Array(count),
    y: new Float64Array(count),
    vx: new Float64Array(count),
    vy: new Float64Array(count),
    ax: new Float64Array(count),
    ay: new Float64Array(count),
    active: new Uint8Array(count).fill(1),
    bi: new Int32Array(count * 4),
    bj: new Int32Array(count * 4),
    brest: new Float64Array(count * 4),
    balive: new Uint8Array(count * 4),
    nb: 0,
    mi: mMoon / count,
    moonMass: mMoon,
    spacing,
    moonRadius: opts.moonRadius,
    densityRatio: opts.densityRatio,
    strength: opts.strength,
    t: 0,
    firstBreak: Number.NaN,
    accreted: 0,
    drag: 0,
    kBond: 0,
    coherence: 1,
    step: 0,
  };
  void mi;
  const d0 = opts.startDist;
  const v0 = Math.sqrt(1 / d0);
  const omega = v0 / d0;
  for (let i = 0; i < count; i++) {
    const [px, py] = pts[i]!;
    const jx = (rnd() - 0.5) * spacing * 0.02;
    const jy = (rnd() - 0.5) * spacing * 0.02;
    st.x[i] = d0 + px + jx;
    st.y[i] = py + jy;
    // Tidally locked: rotate with the orbit.
    st.vx[i] = -omega * py;
    st.vy[i] = v0 + omega * px;
  }
  // Bonds between neighbours within 1.2 spacing.
  let nb = 0;
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      const d = Math.hypot(st.x[i]! - st.x[j]!, st.y[i]! - st.y[j]!);
      if (d < spacing * 1.2 && nb < st.bi.length) {
        st.bi[nb] = i;
        st.bj[nb] = j;
        st.brest[nb] = d;
        st.balive[nb] = 1;
        nb++;
      }
    }
  }
  st.nb = nb;
  // Bond stiffness: strength 0 = no bonds (rubble pile). Otherwise omega_b^2 = 0.3 * 1500^strength,
  // so ~0.3 (very weak) ... ~450 (solid). Bonds snap at 35% stretch, which a ~0.3-0.4 setting reaches near the rigid Roche limit.
  st.kBond = opts.strength < 0.02 ? 0 : st.mi * 0.3 * Math.pow(1500, opts.strength);
  computeForces(st);
  return st;
}

function computeForces(s: RocheState) {
  const { n, x, y, vx, vy, ax, ay, active, mi } = s;
  ax.fill(0);
  ay.fill(0);
  const contact = s.spacing * 0.85;
  const kc = mi * 500;
  const cc = 2 * Math.sqrt(kc * mi) * 0.3;
  for (let i = 0; i < n; i++) {
    if (!active[i]) continue;
    // planet gravity
    const r2 = x[i]! * x[i]! + y[i]! * y[i]!;
    const r = Math.sqrt(r2);
    const g = -1 / (r2 * r + 1e-9);
    ax[i]! += 0;
    ax[i] = ax[i]! + g * x[i]!;
    ay[i] = ay[i]! + g * y[i]!;
    for (let j = i + 1; j < n; j++) {
      if (!active[j]) continue;
      const dx = x[j]! - x[i]!;
      const dy = y[j]! - y[i]!;
      const d2 = dx * dx + dy * dy;
      if (d2 > 0.36) continue; // ignore very distant self-gravity (cheap cutoff; debris is far apart anyway)
      const d = Math.sqrt(d2 + SOFT2);
      const inv = mi / (d * d * d);
      ax[i] = ax[i]! + inv * dx;
      ay[i] = ay[i]! + inv * dy;
      ax[j] = ax[j]! - inv * dx;
      ay[j] = ay[j]! - inv * dy;
      if (d2 < contact * contact) {
        const dd = Math.sqrt(d2) || 1e-6;
        const overlap = contact - dd;
        const nx = dx / dd;
        const ny = dy / dd;
        const rv = (vx[j]! - vx[i]!) * nx + (vy[j]! - vy[i]!) * ny;
        const f = (kc * overlap - cc * rv) / mi;
        ax[i] = ax[i]! - f * nx;
        ay[i] = ay[i]! - f * ny;
        ax[j] = ax[j]! + f * nx;
        ay[j] = ay[j]! + f * ny;
      }
    }
  }
  // bonds
  if (s.kBond > 0) {
    const cb = 2 * Math.sqrt(s.kBond * mi) * 0.25;
    for (let b = 0; b < s.nb; b++) {
      if (!s.balive[b]) continue;
      const i = s.bi[b]!;
      const j = s.bj[b]!;
      if (!active[i] || !active[j]) {
        s.balive[b] = 0;
        continue;
      }
      const dx = x[j]! - x[i]!;
      const dy = y[j]! - y[i]!;
      const d = Math.hypot(dx, dy) || 1e-9;
      const rest = s.brest[b]!;
      const stretch = (d - rest) / rest;
      if (stretch > 0.35) {
        s.balive[b] = 0;
        continue;
      }
      const nx = dx / d;
      const ny = dy / d;
      const rv = (vx[j]! - vx[i]!) * nx + (vy[j]! - vy[i]!) * ny;
      const f = (s.kBond * (d - rest) + cb * rv) / mi;
      ax[i] = ax[i]! + f * nx;
      ay[i] = ay[i]! + f * ny;
      ax[j] = ax[j]! - f * nx;
      ay[j] = ay[j]! - f * ny;
    }
  }
  // drag on the moon's centre of mass velocity (tidal orbit decay proxy)
  if (s.drag > 0) {
    let cvx = 0;
    let cvy = 0;
    let c = 0;
    for (let i = 0; i < n; i++) {
      if (!active[i]) continue;
      cvx += vx[i]!;
      cvy += vy[i]!;
      c++;
    }
    if (c > 0) {
      cvx /= c;
      cvy /= c;
      // Tidal decay acts on the moon's orbit; once it is rubble the pieces keep their own orbits.
      const k = s.drag * Math.max(0, Math.min(1, (s.coherence - 0.6) / 0.35));
      for (let i = 0; i < n; i++) {
        if (!active[i]) continue;
        ax[i] = ax[i]! - k * cvx;
        ay[i] = ay[i]! - k * cvy;
      }
    }
  }
}

/** Centre of mass of active particles. */
export function centroid(s: RocheState): { x: number; y: number; vx: number; vy: number } {
  let cx = 0;
  let cy = 0;
  let cvx = 0;
  let cvy = 0;
  let c = 0;
  for (let i = 0; i < s.n; i++) {
    if (!s.active[i]) continue;
    cx += s.x[i]!;
    cy += s.y[i]!;
    cvx += s.vx[i]!;
    cvy += s.vy[i]!;
    c++;
  }
  c = Math.max(c, 1);
  return { x: cx / c, y: cy / c, vx: cvx / c, vy: cvy / c };
}

export const DT = 0.004;

/** Advance by `dt` (leapfrog / kick-drift-kick). Returns events: number of particles accreted this step. */
export function stepRoche(s: RocheState, dt = DT): number {
  const { n, x, y, vx, vy, ax, ay, active } = s;
  let hit = 0;
  for (let i = 0; i < n; i++) {
    if (!active[i]) continue;
    vx[i] = vx[i]! + 0.5 * dt * ax[i]!;
    vy[i] = vy[i]! + 0.5 * dt * ay[i]!;
    x[i] = x[i]! + dt * vx[i]!;
    y[i] = y[i]! + dt * vy[i]!;
  }
  computeForces(s);
  for (let i = 0; i < n; i++) {
    if (!active[i]) continue;
    vx[i] = vx[i]! + 0.5 * dt * ax[i]!;
    vy[i] = vy[i]! + 0.5 * dt * ay[i]!;
    if (x[i]! * x[i]! + y[i]! * y[i]! < PLANET_R * PLANET_R) {
      active[i] = 0;
      s.alive--;
      s.accreted++;
      hit++;
    }
  }
  s.t += dt;
  s.step += 1;
  if (s.step % 8 === 0) {
    updateCoherence(s);
    if (Number.isNaN(s.firstBreak) && s.coherence < 0.85) {
      const c = centroid(s);
      s.firstBreak = Math.hypot(c.x, c.y);
    }
  }
  return hit;
}

function updateCoherence(s: RocheState) {
  const c = centroid(s);
  const lim2 = (1.7 * s.moonRadius) ** 2;
  let inside = 0;
  let cnt = 0;
  for (let i = 0; i < s.n; i++) {
    if (!s.active[i]) continue;
    cnt++;
    const dx = s.x[i]! - c.x;
    const dy = s.y[i]! - c.y;
    if (dx * dx + dy * dy < lim2) inside++;
  }
  s.coherence = cnt ? inside / cnt : 0;
}

/** Retro-burn: reduce every particle's speed by `frac`. */
export function nudgeInward(s: RocheState, frac = 0.04) {
  for (let i = 0; i < s.n; i++) {
    if (!s.active[i]) continue;
    s.vx[i] = s.vx[i]! * (1 - frac);
    s.vy[i] = s.vy[i]! * (1 - frac);
  }
}

export type RocheMetrics = {
  distance: number;
  /** RMS particle spread around the centroid, in moon radii. */
  spread: number;
  /** Number of 12 angular sectors around the planet that hold at least one particle. */
  sectors: number;
  /** Fraction of the original particles that are still alive. */
  survive: number;
  /** Fraction of surviving particles still bonded to >=1 neighbour. */
  bonded: number;
  stage: "intact" | "stretching" | "ring" | "accreted";
};

export function metrics(s: RocheState): RocheMetrics {
  const c = centroid(s);
  let sp = 0;
  let cnt = 0;
  const sector = new Uint8Array(12);
  for (let i = 0; i < s.n; i++) {
    if (!s.active[i]) continue;
    sp += (s.x[i]! - c.x) ** 2 + (s.y[i]! - c.y) ** 2;
    cnt++;
    const a = Math.atan2(s.y[i]!, s.x[i]!);
    sector[Math.min(11, Math.floor(((a + Math.PI) / (2 * Math.PI)) * 12))] = 1;
  }
  const spread = cnt ? Math.sqrt(sp / cnt) / s.moonRadius : 0;
  let sectors = 0;
  for (let k = 0; k < 12; k++) sectors += sector[k]!;
  const hasBond = new Uint8Array(s.n);
  for (let b = 0; b < s.nb; b++) {
    if (s.balive[b]) {
      hasBond[s.bi[b]!] = 1;
      hasBond[s.bj[b]!] = 1;
    }
  }
  let bondedCount = 0;
  for (let i = 0; i < s.n; i++) if (s.active[i] && hasBond[i]) bondedCount++;
  const survive = s.alive / s.n;
  const bonded = cnt ? bondedCount / cnt : 0;
  let stage: RocheMetrics["stage"] = "intact";
  if (survive < 0.3) stage = "accreted";
  else if (sectors >= 10 && spread > 2.6) stage = "ring";
  else if (spread > 0.85 || bonded < 0.7) stage = "stretching";
  return { distance: Math.hypot(c.x, c.y), spread, sectors, survive, bonded: s.nb === 0 ? 1 : bonded, stage };
}
