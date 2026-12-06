// Canvas drawing for the toy illustrations. No per-frame allocations in the hot loops (typed arrays are preallocated).
import { alcubierreShape, alcubierreExpansion, ellisRadius, flammRadius, kardashevIndex } from "@/modules/extreme/physics";

const TAU = Math.PI * 2;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// ───────────── Hawking clock ─────────────
export class Emitter {
  readonly n = 180;
  x = new Float32Array(this.n);
  y = new Float32Array(this.n);
  vx = new Float32Array(this.n);
  vy = new Float32Array(this.n);
  life = new Float32Array(this.n); // 0 = dead
  head = 0;
  acc = 0;
  reset() {
    this.life.fill(0);
    this.acc = 0;
  }
  step(dt: number, cx: number, cy: number, radius: number, rate: number, speed: number) {
    this.acc += rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      const i = this.head;
      this.head = (this.head + 1) % this.n;
      const a = Math.random() * TAU;
      this.x[i] = cx + Math.cos(a) * radius * 1.05;
      this.y[i] = cy + Math.sin(a) * radius * 1.05;
      this.vx[i] = Math.cos(a) * speed * (0.7 + Math.random() * 0.6);
      this.vy[i] = Math.sin(a) * speed * (0.7 + Math.random() * 0.6);
      this.life[i] = 1;
    }
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.x[i] += this.vx[i] * dt;
      this.y[i] += this.vy[i] * dt;
      this.life[i] -= dt * 0.9;
    }
  }
}

export type HawkView = { f: number; flash: number; em: Emitter };
/** f = fraction of lifetime elapsed (0..1). Radius ∝ M ∝ (1-f)^(1/3). Colours/glow are exaggerated for visibility. */
export function drawHawking(ctx: CanvasRenderingContext2D, w: number, h: number, v: HawkView) {
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.5;
  const r0 = Math.min(w, h) * 0.2;
  const m = Math.cbrt(Math.max(0, 1 - v.f));
  const r = Math.max(1.5, r0 * m);
  const heat = Math.pow(clamp(1 - m, 0, 1), 0.55);
  const hue = 8 + heat * 200;
  const light = 45 + heat * 45;
  // photons
  const em = v.em;
  ctx.fillStyle = `hsl(${hue} 90% ${light}%)`;
  for (let i = 0; i < em.n; i++) {
    const l = em.life[i];
    if (l <= 0) continue;
    ctx.globalAlpha = l * 0.9;
    ctx.fillRect(em.x[i] - 1, em.y[i] - 1, 2, 2);
  }
  // glow rings (cheap, no gradients)
  ctx.lineWidth = 2;
  for (let i = 5; i >= 0; i--) {
    ctx.globalAlpha = (0.06 + heat * 0.1) * (1 - i / 7);
    ctx.strokeStyle = `hsl(${hue} 90% ${light}%)`;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1.08 + i * 0.16), 0, TAU);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = `hsl(${hue} 90% ${light}%)`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // reference ring: initial horizon
  ctx.setLineDash([3, 5]);
  ctx.strokeStyle = "rgba(141,148,140,0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r0, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  if (v.flash > 0) {
    const k = 1 - v.flash;
    ctx.globalAlpha = v.flash * 0.9;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 8 + k * Math.max(w, h) * 0.5, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = v.flash * 0.35;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }
}

// ───────────── Wormhole embedding ─────────────
export type WormView = { mode: "er" | "mt"; tilt: number; spin: number; prog: number };
const Z_MAX = 2.4;
const RINGS = 27;
const SEGS = 40;
const MERS = 18;

/** Embedding diagram: ER = Flamm paraboloid (r = rs + z²/4rs, non-traversable); MT = Ellis profile (r = b cosh(z/b)). Units: throat radius = 1. */
export function drawWormhole(ctx: CanvasRenderingContext2D, w: number, h: number, v: WormView) {
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const radius = (z: number) => (v.mode === "er" ? flammRadius(z, 1) : ellisRadius(z, 1));
  const rMax = radius(Z_MAX);
  const cT = Math.cos(v.tilt);
  const sT = Math.sin(v.tilt);
  const sc = Math.min((w * 0.44) / rMax, (h * 0.44) / (Z_MAX * cT + rMax * sT + 0.01));
  const cx = w / 2;
  const cy = h / 2;
  ctx.lineWidth = 1;
  // rings
  for (let i = 0; i < RINGS; i++) {
    const z = -Z_MAX + (2 * Z_MAX * i) / (RINGS - 1);
    const r = radius(z);
    ctx.strokeStyle = z === 0 || i === (RINGS - 1) / 2 ? "rgba(227,164,69,0.9)" : "rgba(142,182,198,0.55)";
    ctx.beginPath();
    for (let s = 0; s <= SEGS; s++) {
      const a = (s / SEGS) * TAU + v.spin;
      const X = cx + sc * r * Math.cos(a);
      const Y = cy + sc * (-z * cT + r * Math.sin(a) * sT);
      if (s === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    }
    ctx.stroke();
  }
  // meridians
  ctx.strokeStyle = "rgba(142,182,198,0.28)";
  ctx.beginPath();
  for (let k = 0; k < MERS; k++) {
    const a = (k / MERS) * TAU + v.spin;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    for (let i = 0; i < RINGS; i++) {
      const z = -Z_MAX + (2 * Z_MAX * i) / (RINGS - 1);
      const r = radius(z);
      const X = cx + sc * r * ca;
      const Y = cy + sc * (-z * cT + r * sa * sT);
      if (i === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    }
  }
  ctx.stroke();
  // traveller on the front of the surface (angle where sin = 1 => facing viewer)
  const p = clamp(v.prog, 0, 1);
  const e = p * p * (3 - 2 * p);
  const zt = v.mode === "mt" ? Z_MAX - e * 2 * Z_MAX : Z_MAX - e * Z_MAX;
  const rt = radius(zt);
  const tx = cx + sc * rt * Math.cos(Math.PI / 2 + 0.0);
  const ty = cy + sc * (-zt * cT + rt * sT);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(tx, ty, 4, 0, TAU);
  ctx.fill();
  if (v.mode === "er") {
    // pinch ring: the throat closes before the traveller arrives
    const pr = Math.max(0.02, 1 - p);
    ctx.strokeStyle = "rgba(227,106,74,0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let s = 0; s <= SEGS; s++) {
      const a = (s / SEGS) * TAU;
      const X = cx + sc * pr * Math.cos(a);
      const Y = cy + sc * pr * Math.sin(a) * sT;
      if (s === 0) ctx.moveTo(X, Y);
      else ctx.lineTo(X, Y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

// ───────────── Alcubierre bubble ─────────────
const COLS = 29;
const ROWS = 17;
const PTS = 41;
const W_UNITS = 7; // half-width of world in grid units
const posBuf = new Float32Array((COLS + ROWS) * PTS * 3); // x, y, class(-1,0,1)

export type WarpView = { v: number; radius: number; sigma: number; xs: number };
/** Grid lines are displaced by D = A f(r) / max|f'| so they bunch (blue) ahead of the bubble and spread (amber) behind. A toy: amplitude is normalised, not physical. */
export function drawWarp(ctx: CanvasRenderingContext2D, w: number, h: number, v: WarpView) {
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const sx = (w * 0.47) / W_UNITS;
  const s = sx;
  const cx = w / 2;
  const cy = h / 2;
  const amp = Math.min(Math.abs(v.v) / 3, 1) * 0.7;
  const maxD = v.sigma / (2 * Math.tanh(v.sigma * v.radius));
  const yMax = Math.min(W_UNITS * 0.6, (h * 0.46) / s);
  let n = 0;
  // vertical lines (constant x): displaced in x, shows bunching
  for (let i = 0; i < COLS; i++) {
    const x = -W_UNITS + (2 * W_UNITS * i) / (COLS - 1);
    for (let k = 0; k < PTS; k++) {
      const y = -yMax + (2 * yMax * k) / (PTS - 1);
      const dx = x - v.xs;
      const r = Math.hypot(dx, y);
      const d = (amp * alcubierreShape(r, v.radius, v.sigma)) / maxD;
      const th = (alcubierreExpansion(dx, y, v.radius, v.sigma, 1) / maxD) * amp;
      const o = n * 3;
      posBuf[o] = x + d;
      posBuf[o + 1] = y;
      posBuf[o + 2] = th < -0.04 ? -1 : th > 0.04 ? 1 : 0;
      n++;
    }
  }
  // horizontal lines: displaced in x
  for (let j = 0; j < ROWS; j++) {
    const y = -yMax + (2 * yMax * j) / (ROWS - 1);
    for (let k = 0; k < PTS; k++) {
      const x = -W_UNITS + (2 * W_UNITS * k) / (PTS - 1);
      const dx = x - v.xs;
      const r = Math.hypot(dx, y);
      const d = (amp * alcubierreShape(r, v.radius, v.sigma)) / maxD;
      const th = (alcubierreExpansion(dx, y, v.radius, v.sigma, 1) / maxD) * amp;
      const o = n * 3;
      posBuf[o] = x + d;
      posBuf[o + 1] = y;
      posBuf[o + 2] = th < -0.04 ? -1 : th > 0.04 ? 1 : 0;
      n++;
    }
  }
  const lines: [number, string, number][] = [
    [0, "rgba(141,148,140,0.35)", 1],
    [-1, "rgba(115,180,230,0.95)", 1.4],
    [1, "rgba(227,164,69,0.95)", 1.4],
  ];
  for (const [cls, col, lw] of lines) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let L = 0; L < COLS + ROWS; L++) {
      for (let k = 0; k < PTS - 1; k++) {
        const a = (L * PTS + k) * 3;
        const b = a + 3;
        if (posBuf[a + 2] !== cls) continue;
        ctx.moveTo(cx + posBuf[a] * s, cy + posBuf[a + 1] * s);
        ctx.lineTo(cx + posBuf[b] * s, cy + posBuf[b + 1] * s);
      }
    }
    ctx.stroke();
  }
  // bubble outline + ship
  const bx = cx + (v.xs + (amp * 1) / maxD) * s;
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(bx, cy, v.radius * s, 0, TAU);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(bx, cy, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(231,226,214,0.85)";
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ship (flat space inside)", bx, cy + v.radius * s + 16);
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(115,180,230,1)";
  ctx.textAlign = "right";
  ctx.fillText("space contracts ahead →", w - 10, h - 10);
  ctx.fillStyle = "rgba(227,164,69,1)";
  ctx.textAlign = "left";
  ctx.fillText("← space expands behind", 10, h - 10);
}

// ───────────── Kardashev ladder ─────────────
export type Mark = { label: string; p: number; color: string };
export const KARDASHEV_MARKS: Mark[] = [
  { label: "Humanity today (~2×10¹³ W)", p: 2e13, color: "#e3a445" },
  { label: "Sunlight hitting Earth (1.7×10¹⁷ W)", p: 1.7e17, color: "#8eb6c6" },
  { label: "The Sun (3.8×10²⁶ W)", p: 3.8e26, color: "#f2d27a" },
  { label: "Milky Way starlight (~2×10³⁷ W)", p: 2e37, color: "#c46b5a" },
];
export type KardView = { power: number; t: number };
const P_LO = 1e9;
const P_HI = 1e38;

export function drawKardashev(ctx: CanvasRenderingContext2D, w: number, h: number, v: KardView) {
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const top = 36;
  const bot = h - 24;
  const axX = Math.min(70, w * 0.16);
  const yOf = (p: number) => bot - ((Math.log10(p) - Math.log10(P_LO)) / (Math.log10(P_HI) - Math.log10(P_LO))) * (bot - top);
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.lineWidth = 1;
  for (let e = 10; e <= 38; e += 4) {
    const y = yOf(10 ** e);
    ctx.strokeStyle = "rgba(44,53,61,0.9)";
    ctx.beginPath();
    ctx.moveTo(axX, y);
    ctx.lineTo(w - 8, y);
    ctx.stroke();
    ctx.fillStyle = "rgba(141,148,140,1)";
    ctx.fillText(`10${String(e).replace(/\d/g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)])} W`, axX - 6, y + 4);
  }
  // type bands
  const types: [number, string, string][] = [[1e16, "Type I (planet)", "rgba(115,150,122,"], [1e26, "Type II (star)", "rgba(227,164,69,"], [1e36, "Type III (galaxy)", "rgba(196,107,90,"]];
  ctx.textAlign = "left";
  for (const [p, label, col] of types) {
    const y = yOf(p);
    ctx.strokeStyle = col + "0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(axX, y);
    ctx.lineTo(w - 8, y);
    ctx.stroke();
    ctx.fillStyle = col + "1)";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(label, w - 12, y - 6);
    ctx.textAlign = "left";
  }
  ctx.font = "11px system-ui, sans-serif";
  // reference marks
  for (const m of KARDASHEV_MARKS) {
    const y = yOf(m.p);
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(axX + 14, y, 4, 0, TAU);
    ctx.fill();
    ctx.fillText(m.label, axX + 26, y + 4);
  }
  // your civilisation
  const pc = clamp(v.power, P_LO, P_HI);
  const y = yOf(pc);
  const pulse = 5 + Math.sin(v.t * 4) * 1.5;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(w - 40, y, pulse, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "right";
  ctx.fillText(`K = ${kardashevIndex(pc).toFixed(2)}`, w - 52, y + 4);
  ctx.textAlign = "left";
}
