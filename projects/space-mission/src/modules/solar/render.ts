// Canvas rendering for the Solar System scene. Browser only (never imported by the node tests).
// Textures are procedural (seeded value noise), generated once and cached.
import type { Look } from "./data.ts";

const TAU = Math.PI * 2;

// ---------- noise ----------
function hash(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
}
/** Value noise, wraps horizontally every `period` cells. */
function vnoise(x: number, y: number, seed: number, period: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const xa = ((x0 % period) + period) % period, xb = (xa + 1) % period;
  const a = hash(xa, y0, seed), b = hash(xb, y0, seed), c = hash(xa, y0 + 1, seed), d = hash(xb, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
function fbm(u: number, v: number, scale: number, oct: number, seed: number): number {
  let amp = 0.5, sum = 0, norm = 0, f = scale;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(u * f, v * f * 0.5, seed + i * 17, Math.max(1, Math.round(f))) * amp;
    norm += amp; amp *= 0.5; f *= 2;
  }
  return sum / norm;
}

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

type Shader = (u: number, v: number) => RGB;

function craterSpots(u: number, v: number, seed: number, density: number): number {
  const n = vnoise(u * 28, v * 14, seed, 28);
  return n > 1 - density ? (n - (1 - density)) / density : 0;
}

const SHADERS: Partial<Record<Look, Shader>> = {
  sun: (u, v) => {
    const g = fbm(u, v, 12, 4, 3);
    const spot = vnoise(u * 9, v * 4.5, 11, 9) > 0.86 ? 0.55 : 1;
    return mix([225, 120, 25], [255, 225, 110], clamp01(g * 1.5 - 0.1)).map((c) => c * spot) as RGB;
  },
  mercury: (u, v) => {
    const g = fbm(u, v, 8, 4, 5);
    const c = 120 + g * 70 + craterSpots(u, v, 7, 0.1) * 40;
    return [c, c * 0.97, c * 0.93];
  },
  venus: (u, v) => {
    const w = fbm(u + Math.sin(v * 9) * 0.04, v, 5, 4, 9);
    return mix([205, 165, 100], [245, 225, 170], clamp01(w * 1.4 - 0.1));
  },
  earth: (u, v) => {
    const lat = Math.abs(v - 0.5) * 2;
    const land = fbm(u, v, 5, 5, 21);
    const cloud = fbm(u + 0.3, v, 7, 4, 33);
    let c: RGB;
    if (land > 0.53) {
      const dry = clamp01((fbm(u, v, 9, 3, 41) - 0.35) * 2.2);
      c = mix([62, 120, 58], [176, 150, 92], dry * (1 - lat * 0.6));
      if (land > 0.66) c = mix(c, [210, 210, 205], clamp01((land - 0.66) * 6));
    } else c = mix([14, 52, 130], [30, 96, 178], clamp01((land - 0.2) * 2.6));
    if (lat > 0.86) c = mix(c, [240, 245, 250], clamp01((lat - 0.86) * 9));
    return mix(c, [250, 252, 255], clamp01((cloud - 0.55) * 2.6) * 0.85);
  },
  moon: (u, v) => {
    const g = fbm(u, v, 6, 4, 51);
    const maria = clamp01((fbm(u, v, 3, 3, 53) - 0.5) * 4) * 40;
    const c = 150 + g * 60 - maria + craterSpots(u, v, 55, 0.08) * 35;
    return [c, c, c * 0.97];
  },
  mars: (u, v) => {
    const lat = Math.abs(v - 0.5) * 2;
    const dark = clamp01((fbm(u, v, 5, 4, 61) - 0.5) * 3);
    let c = mix([196, 100, 58], [120, 60, 42], dark * 0.7);
    c = mix(c, [235, 225, 215], clamp01((lat - 0.9) * 12));
    return c;
  },
  jupiter: (u, v) => {
    const turb = fbm(u, v, 9, 3, 71) * 0.07;
    const band = Math.sin((v + turb) * Math.PI * 12) * 0.5 + 0.5;
    const band2 = Math.sin((v + turb) * Math.PI * 5 + 1) * 0.5 + 0.5;
    let c = mix([236, 215, 184], [172, 112, 78], band * 0.65 + band2 * 0.25);
    const du = ((u - 0.3 + 1.5) % 1) - 0.5, dv = v - 0.64;
    const spot = 1 - (du * du) / 0.0036 - (dv * dv) / 0.0012;
    if (spot > 0) c = mix(c, [188, 78, 52], clamp01(spot * 3));
    return c;
  },
  saturn: (u, v) => {
    const turb = fbm(u, v, 8, 3, 81) * 0.03;
    const band = Math.sin((v + turb) * Math.PI * 9) * 0.5 + 0.5;
    return mix([222, 198, 142], [196, 166, 112], band);
  },
  uranus: (u, v) => {
    const band = Math.sin(v * Math.PI * 4) * 0.5 + 0.5;
    return mix([150, 222, 226], [172, 232, 236], band * 0.6 + fbm(u, v, 4, 2, 91) * 0.3);
  },
  neptune: (u, v) => {
    const turb = fbm(u, v, 7, 4, 101);
    let c = mix([34, 70, 200], [72, 118, 232], clamp01(turb * 1.2));
    const du = ((u - 0.6 + 1.5) % 1) - 0.5, dv = v - 0.5;
    const spot = 1 - (du * du) / 0.004 - (dv * dv) / 0.0018;
    if (spot > 0) c = mix(c, [18, 36, 128], clamp01(spot * 2.5));
    if (vnoise(u * 14, v * 28, 103, 14) > 0.9) c = mix(c, [235, 240, 255], 0.7);
    return c;
  },
  io: (u, v) => {
    const g = fbm(u, v, 6, 4, 111);
    let c = mix([232, 204, 90], [196, 150, 60], g);
    if (vnoise(u * 18, v * 9, 113, 18) > 0.84) c = [60, 40, 30];
    if (vnoise(u * 20, v * 10, 115, 20) > 0.92) c = [200, 70, 40];
    return c;
  },
  europa: (u, v) => {
    const crack = Math.abs(vnoise(u * 12, v * 6, 121, 12) - 0.5) < 0.025 || Math.abs(vnoise(u * 20, v * 10, 123, 20) - 0.5) < 0.02;
    return crack ? [150, 100, 70] : mix([232, 224, 205], [214, 198, 176], fbm(u, v, 5, 3, 125));
  },
  ganymede: (u, v) => {
    const g = fbm(u, v, 6, 4, 131);
    return mix([112, 100, 90], [180, 168, 150], g + craterSpots(u, v, 133, 0.06) * 0.3);
  },
  callisto: (u, v) => {
    const g = fbm(u, v, 7, 3, 141);
    const c = 78 + g * 40 + craterSpots(u, v, 143, 0.1) * 80;
    return [c, c * 0.93, c * 0.85];
  },
  titan: (u, v) => mix([204, 146, 70], [226, 176, 98], fbm(u, v, 3, 2, 151)),
  enceladus: (u, v) => {
    const lat = (v - 0.5) * 2;
    const c: RGB = [240, 246, 250];
    return lat > 0.7 && Math.abs(vnoise(u * 16, v * 8, 161, 16) - 0.5) < 0.05 ? [140, 190, 225] : c;
  },
  triton: (u, v) => {
    let c = mix([220, 196, 190], [236, 214, 206], fbm(u, v, 5, 3, 171));
    if (v > 0.5 && vnoise(u * 22, v * 6, 173, 22) > 0.88) c = [90, 70, 66];
    return c;
  },
  pluto: (u, v) => {
    let c = mix([176, 140, 108], [212, 184, 150], fbm(u, v, 5, 4, 181));
    if (fbm(u, v, 3, 2, 183) > 0.62 && v > 0.82) c = [100, 62, 48];
    const du = u - 0.35, dv = v - 0.5;
    const heart = 1 - (du * du) / 0.012 - (dv * dv) / 0.01;
    if (heart > 0) c = mix(c, [244, 232, 218], clamp01(heart * 4));
    return c;
  },
  charon: (u, v) => {
    let c = mix([140, 138, 140], [170, 168, 168], fbm(u, v, 5, 3, 191));
    if (v < 0.14) c = mix(c, [150, 78, 64], clamp01((0.14 - v) * 10));
    return c;
  },
  ceres: (u, v) => {
    let c = mix([112, 108, 104], [158, 152, 146], fbm(u, v, 6, 4, 201) + craterSpots(u, v, 203, 0.05) * 0.2);
    if (vnoise(u * 30, v * 15, 205, 30) > 0.96) c = [245, 245, 240];
    return c;
  },
  haumea: (u, v) => mix([226, 226, 232], [246, 246, 250], fbm(u, v, 4, 2, 211)),
  makemake: (u, v) => {
    let c = mix([176, 104, 72], [208, 140, 102], fbm(u, v, 5, 3, 221));
    if (vnoise(u * 12, v * 6, 223, 12) > 0.88) c = [236, 226, 214];
    return c;
  },
  eris: (u, v) => mix([212, 212, 218], [240, 240, 244], fbm(u, v, 4, 2, 231)),
  rock: (u, v) => {
    const c = 100 + fbm(u, v, 6, 4, 241) * 80;
    return [c, c * 0.95, c * 0.88];
  },
  dark: (u, v) => {
    const c = 56 + fbm(u, v, 6, 4, 251) * 50;
    return [c, c * 0.96, c * 0.92];
  },
  fragment: (u, v) => {
    const c = 150 + fbm(u, v, 5, 3, 261) * 70;
    return [c, c * 0.97, c * 0.9];
  },
  comet: (u, v) => {
    const c = 150 + fbm(u, v, 5, 3, 271) * 80;
    return [c * 0.95, c, c * 1.05];
  },
};

const NIGHT: Shader = (u, v) => {
  const land = fbm(u, v, 5, 5, 21);
  if (land > 0.53 && Math.abs(v - 0.5) < 0.38) {
    const city = vnoise(u * 90, v * 45, 301, 90) * vnoise(u * 11, v * 5.5, 303, 11);
    if (city > 0.42) return [255, 205, 120];
    return [8, 12, 22];
  }
  return [4, 8, 18];
};

const BIG: ReadonlySet<Look> = new Set(["sun", "earth", "mars", "venus", "mercury", "jupiter", "saturn", "uranus", "neptune", "moon"]);
const cache = new Map<string, HTMLCanvasElement>();

function makeTexture(look: Look | "earthNight", night = false): HTMLCanvasElement {
  const key = look;
  const hit = cache.get(key);
  if (hit) return hit;
  const big = look === "earthNight" || BIG.has(look as Look);
  const w = big ? 256 : 128, h = big ? 128 : 64;
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const shade = look === "earthNight" ? NIGHT : SHADERS[look as Look] ?? SHADERS.rock!;
  void night;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = shade(x / w, y / (h - 1));
      const i = (y * w + x) * 4;
      img.data[i] = c[0]; img.data[i + 1] = c[1]; img.data[i + 2] = c[2]; img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  cache.set(key, canvas);
  return canvas;
}

export function warmTextures(looks: Iterable<Look>) {
  for (const l of looks) makeTexture(l);
  makeTexture("earthNight");
}

// ---------- scratch canvas for Earth's night lights ----------
let scratch: HTMLCanvasElement | null = null;
function getScratch(size: number): CanvasRenderingContext2D {
  if (!scratch) scratch = document.createElement("canvas");
  if (scratch.width !== size) { scratch.width = size; scratch.height = size; }
  return scratch.getContext("2d")!;
}

function drawTextureWindow(ctx: CanvasRenderingContext2D, tex: HTMLCanvasElement, x: number, y: number, size: number, scroll: number) {
  const w = tex.width, h = tex.height, half = w / 2;
  const sx = ((scroll % w) + w) % w;
  if (sx + half <= w) ctx.drawImage(tex, sx, 0, half, h, x, y, size, size);
  else {
    const first = w - sx;
    ctx.drawImage(tex, sx, 0, first, h, x, y, (first / half) * size, size);
    ctx.drawImage(tex, 0, 0, half - first, h, x + (first / half) * size, y, ((half - first) / half) * size, size);
  }
}

export type SphereOpts = {
  look: Look;
  color: string;
  /** Unit vector from the body toward its light (the Sun). */
  lx: number;
  ly: number;
  /** Texture scroll in pixels (spin). */
  spin: number;
  emissive?: boolean;
};

/** A lit sphere. Falls back to a flat dot when tiny. */
export function drawSphere(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, o: SphereOpts) {
  if (r < 2.4) {
    ctx.fillStyle = o.color;
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(r, 1.1), 0, TAU); ctx.fill();
    return;
  }
  const tex = makeTexture(o.look);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip();
  if (r < 5) {
    ctx.fillStyle = o.color; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  } else {
    drawTextureWindow(ctx, tex, cx - r, cy - r, r * 2, (o.spin / TAU) * tex.width);
  }
  if (!o.emissive) {
    const g = ctx.createRadialGradient(cx + o.lx * r * 0.3, cy + o.ly * r * 0.3, r * 0.15, cx, cy, r);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.72, "rgba(0,0,0,0.1)"); g.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    const t = ctx.createLinearGradient(cx + o.lx * r, cy + o.ly * r, cx - o.lx * r, cy - o.ly * r);
    t.addColorStop(0, "rgba(2,3,12,0)"); t.addColorStop(0.46, "rgba(2,3,12,0.04)"); t.addColorStop(0.62, "rgba(2,3,12,0.6)");
    t.addColorStop(0.78, "rgba(2,3,12,0.93)"); t.addColorStop(1, "rgba(2,3,12,0.96)");
    ctx.fillStyle = t; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    if (o.look === "earth" && r > 9) {
      const size = Math.ceil(r * 2);
      const s = getScratch(size);
      s.clearRect(0, 0, size, size);
      s.globalCompositeOperation = "source-over";
      drawTextureWindow(s, makeTexture("earthNight"), 0, 0, size, (o.spin / TAU) * 256);
      s.globalCompositeOperation = "destination-in";
      const m = s.createLinearGradient(size / 2 + o.lx * r, size / 2 + o.ly * r, size / 2 - o.lx * r, size / 2 - o.ly * r);
      m.addColorStop(0.5, "rgba(0,0,0,0)"); m.addColorStop(0.75, "rgba(0,0,0,1)");
      s.fillStyle = m; s.fillRect(0, 0, size, size);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(scratch!, cx - r, cy - r);
      ctx.globalCompositeOperation = "source-over";
    }
  }
  ctx.restore();
}

export function drawGlow(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rgb: string, strength: number) {
  const g = ctx.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 3.6);
  g.addColorStop(0, `rgba(${rgb},${0.5 * strength})`); g.addColorStop(0.35, `rgba(${rgb},${0.16 * strength})`); g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 3.6, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = "source-over";
}

// ---------- rings ----------
const SATURN_BANDS: ReadonlyArray<[number, number, string]> = [
  [1.24, 1.52, "rgba(150,135,110,0.38)"], [1.55, 1.93, "rgba(232,214,170,0.82)"], [2.03, 2.27, "rgba(206,190,152,0.7)"], [2.33, 2.36, "rgba(190,176,142,0.5)"],
];
function ringHalf(ctx: CanvasRenderingContext2D, cx: number, cy: number, rIn: number, rOut: number, tilt: number, rot: number, front: boolean) {
  const a0 = front ? 0 : Math.PI, a1 = front ? Math.PI : TAU;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rOut, rOut * tilt, rot, a0, a1, false);
  ctx.ellipse(cx, cy, rIn, rIn * tilt, rot, a1, a0, true);
  ctx.closePath(); ctx.fill();
}
/** Rings are drawn stylised (oblique view) so the tilt reads from above the orbital plane. */
export function drawRings(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, kind: "saturn" | "uranus", front: boolean) {
  if (kind === "saturn") {
    if (r * 2.4 < 3) return;
    for (const [a, b, col] of SATURN_BANDS) { ctx.fillStyle = col; ringHalf(ctx, cx, cy, a * r, b * r, 0.4, -0.38, front); }
  } else {
    if (r * 2 < 3) return;
    ctx.fillStyle = "rgba(190,225,230,0.5)";
    ringHalf(ctx, cx, cy, 1.55 * r, 1.62 * r, 0.22, 1.3, front);
    ringHalf(ctx, cx, cy, 1.9 * r, 1.97 * r, 0.22, 1.3, front);
  }
}

// ---------- background ----------
const STAR_N = 240;
const starX = new Float32Array(STAR_N), starY = new Float32Array(STAR_N), starS = new Float32Array(STAR_N);
(() => { for (let i = 0; i < STAR_N; i++) { starX[i] = hash(i, 1, 9); starY[i] = hash(i, 2, 9); starS[i] = 0.3 + hash(i, 3, 9) * 0.7; } })();
export function drawStars(ctx: CanvasRenderingContext2D, w: number, h: number, camX: number, camY: number) {
  ctx.fillStyle = "#04060b"; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < STAR_N; i++) {
    const par = 0.015 * (1 + starS[i]! * 2);
    const x = (((starX[i]! * w - camX * par) % w) + w) % w, y = (((starY[i]! * h - camY * par) % h) + h) % h;
    ctx.fillStyle = `rgba(210,220,255,${0.25 + starS[i]! * 0.5})`;
    ctx.fillRect(x, y, starS[i]! > 0.85 ? 1.6 : 1, starS[i]! > 0.85 ? 1.6 : 1);
  }
}

// ---------- belts ----------
export type Field = { n: number; ang: Float32Array; rad: Float32Array; size: Float32Array; omega: Float32Array; color: string };
export function makeField(n: number, inner: number, outer: number, mu: number, color: string, seed: number): Field {
  const ang = new Float32Array(n), rad = new Float32Array(n), size = new Float32Array(n), omega = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    ang[i] = hash(i, 1, seed) * TAU;
    rad[i] = inner + (outer - inner) * (0.5 + (hash(i, 2, seed) + hash(i, 3, seed) - 1) * 0.5);
    size[i] = 0.6 + hash(i, 4, seed) * hash(i, 5, seed) * 1.8;
    omega[i] = Math.sqrt(mu / (rad[i]! * rad[i]! * rad[i]!));
  }
  return { n, ang, rad, size, omega, color };
}
export function drawField(ctx: CanvasRenderingContext2D, f: Field, sx: number, sy: number, zoom: number, camX: number, camY: number, w: number, h: number, t: number) {
  ctx.fillStyle = f.color;
  for (let i = 0; i < f.n; i++) {
    const a = f.ang[i]! + f.omega[i]! * t;
    const x = (sx + Math.cos(a) * f.rad[i]! - camX) * zoom + w / 2;
    const y = (sy + Math.sin(a) * f.rad[i]! - camY) * zoom + h / 2;
    if (x < -2 || y < -2 || x > w + 2 || y > h + 2) continue;
    const s = Math.max(1, f.size[i]! * Math.min(zoom, 1.6));
    ctx.fillRect(x, y, s, s);
  }
}

export function makeOortDots(n: number, radius: number): Float32Array {
  const d = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const a = hash(i, 7, 5) * TAU, r = radius * (0.88 + hash(i, 8, 5) * 0.3);
    d[i * 2] = Math.cos(a) * r; d[i * 2 + 1] = Math.sin(a) * r;
  }
  return d;
}

export const smoothstep = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
