import {
  ARM_B,
  BAR_ANGLE,
  BAR_HALF_LENGTH,
  DISC_RADIUS,
  LY_PER_KMS_MYR,
  R_SUN,
  TAU,
} from "./constants.ts";
import { gauss, laplace, mulberry32 } from "./rng.ts";
import { fromGalactic } from "./objects.ts";

// ---------------------------------------------------------------------------------------------
// Spiral-arm geometry. Four logarithmic spirals with one pitch angle, spaced exactly 90 deg apart
// at any radius. Trailing arms: the angle grows outward while the galaxy turns clockwise (seen from
// the north galactic pole). Radii at the Sun's azimuth: Scutum-Centaurus ~15.8k, Sagittarius 22k,
// (Sun 26k, Orion Spur), Perseus ~30.7k, Outer ~42.9k ly. Stylised, not a fit to survey data.
// ---------------------------------------------------------------------------------------------
export const ARM_F = Math.exp((Math.PI / 2) * ARM_B);
export const R_SGR_AT_SUN = 22000;
export type ArmDef = {
  id: string;
  name: string;
  j: number;
  rStart: number;
  rEnd: number;
  amp: number;
  labelR: number;
};
// j = index relative to the Sagittarius arm: arm j sits at u = -j*pi/2.
export const ARMS: ArmDef[] = [
  {
    id: "sagittarius",
    name: "Sagittarius Arm",
    j: 0,
    rStart: 12500,
    rEnd: 40000,
    amp: 0.7,
    labelR: 21000,
  },
  { id: "perseus", name: "Perseus Arm", j: 1, rStart: 9000, rEnd: 56000, amp: 1.0, labelR: 33000 },
  { id: "outer", name: "Outer Arm", j: 2, rStart: 14000, rEnd: 60000, amp: 0.6, labelR: 47000 },
  {
    id: "scutum-centaurus",
    name: "Scutum–Centaurus Arm",
    j: 3,
    rStart: 9000,
    rEnd: 42000,
    amp: 1.0,
    labelR: 17500,
  },
];
const C_SGR = Math.PI / 2 + Math.log(R_SGR_AT_SUN) / ARM_B;
/** Pattern-frame angle of arm j's centre line at radius r. */
export function armAngle(j: number, r: number): number {
  return Math.log(r) / ARM_B - C_SGR - (j * Math.PI) / 2;
}
export const psiOf = (r: number) => Math.log(Math.max(r, 1)) / ARM_B;
/** Radius of arm j at azimuth `ang` (pattern frame), nearest to `nearR`. */
export function armRadiusAt(j: number, ang: number, nearR: number): number {
  // solve ln r / b - C - j pi/2 = ang + 2 pi m
  let best = nearR;
  let bd = Infinity;
  for (let m = -6; m <= 6; m++) {
    const r = Math.exp(ARM_B * (ang + TAU * m + C_SGR + (j * Math.PI) / 2));
    const d = Math.abs(Math.log(r / nearR));
    if (d < bd) {
      bd = d;
      best = r;
    }
  }
  return best;
}
/** Arm cross-section half-width (1 sigma) at radius r. */
export const armWidth = (r: number) => 1400 + 0.04 * r;
/** Brightness fraction of the arm contrast at radius r (arms fade outward and inward). */
export const armEnvelope = (r: number) => Math.exp(-Math.pow(Math.max(0, r - 18000) / 34000, 2));
/** Orion Spur: short segment through the Sun between Sagittarius and Perseus. */
export function spurPoint(s: number): { x: number; y: number } {
  const bs = Math.tan((10 * Math.PI) / 180);
  const r = R_SUN * Math.exp(s);
  const th = -Math.PI / 2 + s / bs;
  return { x: r * Math.cos(th), y: r * Math.sin(th) };
}
export const SPUR_RANGE = 0.034;

/** Which arm (0..3 = j) and signed offset (rad) of angle `u` (relative to Sagittarius centre line) at nearest arm. */
export function nearestArm(u: number): { j: number; d: number } {
  const m = Math.round(-u / (Math.PI / 2));
  const d = u + m * (Math.PI / 2);
  return { j: ((m % 4) + 4) % 4, d };
}

// ---------------------------------------------------------------------------------------------
export type SegmentMode = 0 | 1 | 2; // 0 pattern (rigid with arms/Sun), 1 differential rotation, 2 static
export type SegmentLayer = "main" | "halo" | "sat" | "dm";
export type Segment = { start: number; end: number; mode: SegmentMode; layer: SegmentLayer };
export type Blobs = {
  n: number;
  x: Float64Array;
  y: Float64Array;
  z: Float32Array;
  size: Float32Array;
  alpha: Float32Array;
  kind: Uint8Array;
};
export type Marker = {
  x: number;
  y: number;
  z: number;
  size: number;
  hue: number;
  frame: "pattern" | "fixed";
};
export type GalaxyData = {
  n: number;
  x: Float64Array;
  y: Float64Array;
  z: Float32Array;
  r: Float32Array;
  phi: Float64Array; // current azimuth for differential stars
  phi0: Float64Array;
  psi: Float32Array;
  amp: Float32Array;
  cr: Uint8Array;
  cg: Uint8Array;
  cb: Uint8Array;
  segments: Segment[];
  glow: Blobs; // diffuse arm glow, pattern frame
  dust: Blobs; // dust lanes, pattern frame
  hii: Marker[];
  open: Marker[];
  globular: Marker[];
  counts: Record<string, number>;
};

type Star = {
  x: number;
  y: number;
  z: number;
  r: number;
  phi: number;
  amp: number;
  c: [number, number, number];
};

const YOUNG: [number, number, number][] = [
  [160, 195, 255],
  [185, 210, 255],
  [210, 225, 255],
  [255, 240, 235],
  [150, 180, 255],
];
const OLD: [number, number, number][] = [
  [255, 214, 160],
  [255, 232, 190],
  [255, 190, 130],
  [255, 170, 120],
  [255, 245, 215],
];
const pick = <T>(rand: () => number, a: T[]): T => a[(rand() * a.length) | 0];

function truncExp(rand: () => number, lo: number, hi: number, h: number): number {
  const u = rand();
  const e = 1 - Math.exp(-(hi - lo) / h);
  return lo - h * Math.log(1 - u * e);
}

export type GalaxyCounts = {
  arm: number;
  field: number;
  thick: number;
  bar: number;
  halo: number;
  sat: number;
  dm: number;
  local: number;
  spur: number;
};
export const DEFAULT_COUNTS: GalaxyCounts = {
  arm: 15000,
  field: 13000,
  thick: 3000,
  bar: 8500,
  halo: 2600,
  sat: 3000,
  dm: 1800,
  local: 3200,
  spur: 900,
};

export function generateGalaxy(seed = 7, counts: GalaxyCounts = DEFAULT_COUNTS): GalaxyData {
  const rand = mulberry32(seed);
  const pattern: Star[] = [];
  const diff: Star[] = [];
  const halo: Star[] = [];
  const sat: Star[] = [];
  const dm: Star[] = [];

  // arm stars (young, bright)
  const wsum = ARMS.reduce((s, a) => s + a.amp, 0);
  for (let i = 0; i < counts.arm; i++) {
    let t = rand() * wsum;
    let arm = ARMS[0];
    for (const a of ARMS) {
      t -= a.amp;
      if (t <= 0) {
        arm = a;
        break;
      }
    }
    const r = truncExp(rand, arm.rStart, arm.rEnd, 11000);
    const w = armWidth(r) * (rand() < 0.3 ? 2.2 : 1);
    const th = armAngle(arm.j, r) + (gauss(rand) * w) / r;
    const rr = r + gauss(rand) * 450;
    pattern.push({
      x: rr * Math.cos(th),
      y: rr * Math.sin(th),
      z: gauss(rand) * 160,
      r: rr,
      phi: th,
      amp: 0.45 + Math.pow(rand(), 3) * 1.1,
      c: pick(rand, YOUNG),
    });
  }
  // Bar + bulge (pattern frame so the bar keeps its arms)
  for (let i = 0; i < counts.bar; i++) {
    let x: number, y: number, z: number;
    if (rand() < 0.5) {
      // boxy bar, long axis along BAR_ANGLE
      const u = clampAbs(gauss(rand) * 3900, BAR_HALF_LENGTH);
      const v = gauss(rand) * 1250;
      x = u * Math.cos(BAR_ANGLE) - v * Math.sin(BAR_ANGLE);
      y = u * Math.sin(BAR_ANGLE) + v * Math.cos(BAR_ANGLE);
      z = gauss(rand) * 1000;
    } else {
      // roughly spherical bulge, steeply concentrated
      const rr = -1300 * Math.log(1 - rand() * 0.995);
      const ct = 2 * rand() - 1;
      const ph = rand() * TAU;
      const s = Math.sqrt(1 - ct * ct);
      x = rr * s * Math.cos(ph);
      y = rr * s * Math.sin(ph);
      z = rr * ct * 0.8;
    }
    const r = Math.hypot(x, y);
    pattern.push({
      x,
      y,
      z,
      r,
      phi: Math.atan2(y, x),
      amp: 0.16 + Math.pow(rand(), 2.5) * 0.5,
      c: pick(rand, OLD),
    });
  }
  // Orion Spur stars through the Sun
  for (let i = 0; i < counts.spur; i++) {
    const s = (rand() * 2 - 1) * SPUR_RANGE;
    const p = spurPoint(s);
    const w = 1100;
    pattern.push({
      x: p.x + gauss(rand) * w,
      y: p.y + gauss(rand) * w,
      z: gauss(rand) * 140,
      r: R_SUN,
      phi: 0,
      amp: 0.4 + Math.pow(rand(), 3),
      c: pick(rand, YOUNG),
    });
  }
  // Solar neighbourhood (pattern frame, so it travels with the Sun)
  for (let i = 0; i < counts.local; i++) {
    const d = -900 * Math.log(1 - rand() * 0.999);
    const ang = rand() * TAU;
    const z = laplace(rand, 250);
    pattern.push({
      x: d * Math.cos(ang),
      y: -R_SUN + d * Math.sin(ang),
      z,
      r: R_SUN,
      phi: 0,
      amp: 0.35 + Math.pow(rand(), 3) * 1.1,
      c: rand() < 0.25 ? pick(rand, YOUNG) : pick(rand, OLD),
    });
  }
  // Orion Nebula cluster: a few dozen young stars close to the nebula
  const orion = fromGalactic(209.0, -19.4, 1300);
  const nOnc = 120;
  for (let i = 0; i < nOnc; i++) {
    const rr = 6 * Math.abs(gauss(rand)) + 0.2;
    const th = rand() * TAU;
    const ph = Math.acos(2 * rand() - 1);
    pattern.push({
      x: orion.x + rr * Math.sin(ph) * Math.cos(th),
      y: orion.y + rr * Math.sin(ph) * Math.sin(th),
      z: orion.z + rr * Math.cos(ph),
      r: R_SUN,
      phi: 0,
      amp: 0.7 + rand() * 0.8,
      c: pick(rand, YOUNG),
    });
  }

  // Thin-disc field stars (old, differential rotation)
  for (let i = 0; i < counts.field; i++) {
    const r = truncExp(rand, 1500, DISC_RADIUS + 4000, 8500);
    const th = rand() * TAU;
    diff.push({
      x: 0,
      y: 0,
      z: laplace(rand, 500),
      r,
      phi: th,
      amp: 0.22 + Math.pow(rand(), 2.5) * 0.6,
      c: pick(rand, OLD),
    });
  }
  for (let i = 0; i < counts.thick; i++) {
    const r = truncExp(rand, 2500, DISC_RADIUS, 10500);
    diff.push({
      x: 0,
      y: 0,
      z: laplace(rand, 2300),
      r,
      phi: rand() * TAU,
      amp: 0.2 + Math.pow(rand(), 2.5) * 0.45,
      c: [255, 205, 150],
    });
  }
  // Stellar halo (log-uniform radius ~ rho ~ r^-3)
  for (let i = 0; i < counts.halo; i++) {
    const r = Math.exp(Math.log(3000) + rand() * (Math.log(95000) - Math.log(3000)));
    const ct = 2 * rand() - 1;
    const ph = rand() * TAU;
    const s = Math.sqrt(1 - ct * ct);
    halo.push({
      x: r * s * Math.cos(ph),
      y: r * s * Math.sin(ph),
      z: r * ct,
      r,
      phi: 0,
      amp: 0.25 + Math.pow(rand(), 3) * 0.6,
      c: [255, 215, 170],
    });
  }
  // Magellanic Clouds
  const lmc = fromGalactic(280.5, -32.9, 163000);
  const smc = fromGalactic(302.8, -44.3, 200000);
  const nSmc = Math.floor(counts.sat * 0.3);
  for (let i = 0; i < counts.sat - nSmc; i++) {
    // LMC: ~14,000 ly across, off-centre bar
    const bar = rand() < 0.4;
    const a = gauss(rand) * (bar ? 3200 : 3600);
    const b = gauss(rand) * (bar ? 900 : 3000);
    const th = 0.9;
    sat.push({
      x: lmc.x + a * Math.cos(th) - b * Math.sin(th),
      y: lmc.y + a * Math.sin(th) + b * Math.cos(th),
      z: lmc.z + gauss(rand) * 1500,
      r: 0,
      phi: 0,
      amp: 0.3 + Math.pow(rand(), 2) * 0.7,
      c: rand() < 0.6 ? pick(rand, YOUNG) : pick(rand, OLD),
    });
  }
  for (let i = 0; i < nSmc; i++) {
    sat.push({
      x: smc.x + gauss(rand) * 2400,
      y: smc.y + gauss(rand) * 1700,
      z: smc.z + gauss(rand) * 1800,
      r: 0,
      phi: 0,
      amp: 0.3 + Math.pow(rand(), 2) * 0.6,
      c: rand() < 0.5 ? pick(rand, YOUNG) : pick(rand, OLD),
    });
  }
  // Dark matter (illustrative particles)
  for (let i = 0; i < counts.dm; i++) {
    const r = Math.exp(Math.log(6000) + rand() * (Math.log(210000) - Math.log(6000)));
    const ct = 2 * rand() - 1;
    const ph = rand() * TAU;
    const s = Math.sqrt(1 - ct * ct);
    dm.push({
      x: r * s * Math.cos(ph),
      y: r * s * Math.sin(ph),
      z: r * ct,
      r,
      phi: 0,
      amp: 0.5 + rand() * 0.5,
      c: [170, 110, 255],
    });
  }

  // order within segments: shuffle so a stride (level of detail) samples every population evenly
  const groups: { stars: Star[]; mode: SegmentMode; layer: SegmentLayer }[] = [
    { stars: shuffle(pattern, rand), mode: 0, layer: "main" },
    { stars: shuffle(diff, rand), mode: 1, layer: "main" },
    { stars: shuffle(halo, rand), mode: 2, layer: "halo" },
    { stars: shuffle(sat, rand), mode: 2, layer: "sat" },
    { stars: shuffle(dm, rand), mode: 2, layer: "dm" },
  ];
  const n = groups.reduce((s, g) => s + g.stars.length, 0);
  const d: GalaxyData = {
    n,
    x: new Float64Array(n),
    y: new Float64Array(n),
    z: new Float32Array(n),
    r: new Float32Array(n),
    phi: new Float64Array(n),
    phi0: new Float64Array(n),
    psi: new Float32Array(n),
    amp: new Float32Array(n),
    cr: new Uint8Array(n),
    cg: new Uint8Array(n),
    cb: new Uint8Array(n),
    segments: [],
    glow: emptyBlobs(0),
    dust: emptyBlobs(0),
    hii: [],
    open: [],
    globular: [],
    counts: {
      arm: counts.arm,
      field: counts.field,
      thick: counts.thick,
      bar: counts.bar,
      halo: counts.halo,
      sat: counts.sat,
      dm: counts.dm,
      local: counts.local,
      spur: counts.spur,
    },
  };
  let k = 0;
  for (const g of groups) {
    const start = k;
    for (const s of g.stars) {
      d.x[k] = s.x;
      d.y[k] = s.y;
      d.z[k] = s.z;
      d.r[k] = s.r;
      d.phi[k] = s.phi;
      d.phi0[k] = s.phi;
      d.psi[k] = psiOf(s.r);
      d.amp[k] = s.amp;
      d.cr[k] = s.c[0];
      d.cg[k] = s.c[1];
      d.cb[k] = s.c[2];
      k++;
    }
    d.segments.push({ start, end: k, mode: g.mode, layer: g.layer });
  }

  // diffuse glow, dust lane blobs and HII regions along the arms
  const glow: number[][] = [];
  const dust: number[][] = [];
  for (const arm of ARMS) {
    const steps = 150;
    for (let i = 0; i < steps; i++) {
      const r = arm.rStart * Math.pow(arm.rEnd / arm.rStart, (i + rand() * 0.9) / steps);
      const w = armWidth(r);
      const th = armAngle(arm.j, r) + (gauss(rand) * w * 0.6) / r;
      const env = armEnvelope(r) * arm.amp;
      glow.push([r * Math.cos(th), r * Math.sin(th), 0, w * 2.2, 0.05 + 0.1 * env, 0]);
      // dust lane on the inner (concave) edge
      const rd = r - w * 0.55;
      const thd = armAngle(arm.j, r) + (gauss(rand) * w * 0.3) / r;
      dust.push([
        rd * Math.cos(thd),
        rd * Math.sin(thd),
        0,
        w * 1.3,
        (0.03 + 0.06 * env) * Math.min(1, Math.max(0, (r - 9000) / 9000)),
        1,
      ]);
    }
  }
  // spur glow
  for (let i = 0; i < 12; i++) {
    const p = spurPoint((i / 11 - 0.5) * 2 * SPUR_RANGE);
    glow.push([p.x, p.y, 0, 2800, 0.07, 0]);
  }
  d.glow = toBlobs(glow);
  d.dust = toBlobs(dust);
  for (let i = 0; i < 70; i++) {
    const arm = pick(rand, ARMS);
    const r = truncExp(rand, arm.rStart + 1000, Math.min(arm.rEnd, 46000), 9000);
    const th = armAngle(arm.j, r) + (gauss(rand) * armWidth(r) * 0.5) / r;
    d.hii.push({
      x: r * Math.cos(th),
      y: r * Math.sin(th),
      z: gauss(rand) * 100,
      size: 500 + rand() * 1300,
      hue: rand(),
      frame: "pattern",
    });
  }
  for (let i = 0; i < 130; i++) {
    const arm = pick(rand, ARMS);
    const r = truncExp(rand, arm.rStart, Math.min(arm.rEnd, 45000), 10000);
    const th = armAngle(arm.j, r) + (gauss(rand) * armWidth(r) * 0.9) / r;
    d.open.push({
      x: r * Math.cos(th),
      y: r * Math.sin(th),
      z: gauss(rand) * 150,
      size: 60 + rand() * 120,
      hue: rand(),
      frame: "pattern",
    });
  }
  for (let i = 0; i < 150; i++) {
    const r = Math.exp(Math.log(1500) + rand() * (Math.log(90000) - Math.log(1500)));
    const ct = 2 * rand() - 1;
    const ph = rand() * TAU;
    const s = Math.sqrt(1 - ct * ct);
    d.globular.push({
      x: r * s * Math.cos(ph),
      y: r * s * Math.sin(ph),
      z: r * ct * 0.9,
      size: 80 + rand() * 120,
      hue: rand(),
      frame: "fixed",
    });
  }
  return d;
}

function clampAbs(v: number, m: number) {
  return v > m ? m : v < -m ? -m : v;
}
function shuffle<T>(a: T[], rand: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (rand() * (i + 1)) | 0;
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  return a;
}
function emptyBlobs(n: number): Blobs {
  return {
    n,
    x: new Float64Array(n),
    y: new Float64Array(n),
    z: new Float32Array(n),
    size: new Float32Array(n),
    alpha: new Float32Array(n),
    kind: new Uint8Array(n),
  };
}
function toBlobs(rows: number[][]): Blobs {
  const b = emptyBlobs(rows.length);
  rows.forEach((r, i) => {
    b.x[i] = r[0];
    b.y[i] = r[1];
    b.z[i] = r[2];
    b.size[i] = r[3];
    b.alpha[i] = r[4];
    b.kind[i] = r[5];
  });
  return b;
}
export const kmsToLy = (v: number) => v * LY_PER_KMS_MYR;
