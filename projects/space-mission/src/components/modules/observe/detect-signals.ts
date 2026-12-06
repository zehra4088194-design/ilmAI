import {
  M_EARTH, M_JUP, M_SUN, R_EARTH, R_SUN, astrometricSignatureMas, gaussian, microlensMagnification, mulberry32, rvSemiAmplitude, semiMajorAU,
  transitDepth, transitDurationHours, transitFlux, AU, C,
} from "@/modules/observe/physics";
import { CANVAS_COLORS } from "./use-canvas";

export type Kind = "transit" | "rv" | "astrometry" | "microlensing" | "imaging" | "timing";
export type P = Record<string, number>;

export const KIND_NAMES: Record<Kind, string> = {
  transit: "Transit", rv: "Radial velocity", astrometry: "Astrometric wobble", microlensing: "Microlensing", imaging: "Direct imaging", timing: "Pulsar timing",
};

export const DEFAULTS: Record<Kind, P> = {
  transit: { rp: 11, P: 4 },
  rv: { mp: 1, P: 10 },
  astrometry: { mp: 5, a: 3, d: 15 },
  microlensing: { u0: 0.3, tE: 20, planet: 1 },
  imaging: { sep: 0.5, contrast: -5, coro: 1 },
  timing: { mp: 4, a: 0.36 },
};

export function transitInfo(p: P) {
  const rs = 1, ms = 1;
  const a = semiMajorAU(ms, p.P);
  const k = (p.rp * R_EARTH) / (rs * R_SUN);
  return { a, k, depth: transitDepth(p.rp * R_EARTH, rs * R_SUN), dur: transitDurationHours(p.P, rs, a, k), prob: (rs * R_SUN) / (a * AU) };
}
export const rvK = (p: P) => rvSemiAmplitude(p.mp, 1, p.P);
export const astroMas = (p: P) => astrometricSignatureMas(p.mp, 1, p.a, p.d);
/** Timing amplitude in milliseconds: (Mp/Mpsr) * a / c, pulsar 1.4 Msun. */
export const timingMs = (p: P) => ((p.mp * M_EARTH) / (1.4 * M_SUN)) * ((p.a * AU) / C) * 1000;

/** Raw halo brightness (relative to the star) at separation sep (arcsec): schematic profile, 1.6 um on a 8 to 10 m telescope. */
export function haloContrast(sep: number, coro: boolean): number {
  const raw = Math.min(1, 3e-3 / (sep * sep + 0.003)); // seeing halo falls ~ sep^-2
  return coro ? Math.max(1e-9, raw * 1e-4 * Math.min(1, 0.1 / sep + 0.02)) : raw;
}

function axes(ctx: CanvasRenderingContext2D, w: number, h: number, xl: string, yl: string, pad = { l: 40, r: 8, t: 10, b: 24 }) {
  ctx.strokeStyle = CANVAS_COLORS.grid;
  ctx.fillStyle = CANVAS_COLORS.muted;
  ctx.font = "11px sans-serif";
  ctx.strokeRect(pad.l, pad.t, w - pad.l - pad.r, h - pad.t - pad.b);
  if (xl) ctx.fillText(xl, w - pad.r - ctx.measureText(xl).width, h - 6);
  if (yl) ctx.fillText(yl, 4, 12);
  return pad;
}

export function drawSignal(
  ctx: CanvasRenderingContext2D, w: number, h: number, kind: Kind, p: P, t: number,
  opts: { labels?: boolean; noise?: number; seed?: number } = {},
) {
  const { labels = true, noise = 0, seed = 1 } = opts;
  const rnd = mulberry32(seed);
  const pad = { l: labels ? 44 : 10, r: 8, t: 10, b: labels ? 24 : 10 };
  const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
  const N = Math.max(120, Math.floor(iw / 2));
  ctx.lineWidth = 1.5;
  const frame = (xl: string, yl: string) => { if (labels) axes(ctx, w, h, xl, yl, pad); else { ctx.strokeStyle = CANVAS_COLORS.grid; ctx.strokeRect(pad.l, pad.t, iw, ih); } };
  const series = (f: (x: number) => number, ymin: number, ymax: number, x1: number, sigma: number, marker: number) => {
    const Y = (v: number) => pad.t + ih - ((v - ymin) / (ymax - ymin)) * ih;
    ctx.fillStyle = CANVAS_COLORS.moon;
    for (let i = 0; i < N; i++) {
      const x = (x1 * i) / (N - 1);
      const v = f(x) + (sigma ? sigma * gaussian(rnd) : 0);
      const px = pad.l + (iw * i) / (N - 1);
      ctx.beginPath(); ctx.arc(px, Y(v), noise ? 1.6 : 1.1, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = CANVAS_COLORS.primary;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const px = pad.l + (iw * i) / (N - 1);
      const y = Y(f((x1 * i) / (N - 1)));
      if (i) ctx.lineTo(px, y); else ctx.moveTo(px, y);
    }
    if (!noise) ctx.stroke();
    // moving cursor
    const cx = pad.l + iw * marker;
    ctx.strokeStyle = "rgba(231,226,214,0.35)";
    ctx.beginPath(); ctx.moveTo(cx, pad.t); ctx.lineTo(cx, pad.t + ih); ctx.stroke();
    return Y;
  };
  const phase = (t / 6) % 1;
  if (kind === "transit") {
    const i = transitInfo(p);
    const T = i.dur / 24;
    const f = (x: number) => transitFlux(x, p.P * 0.5, p.P, T, i.depth, i.k);
    frame("time (days)", "brightness");
    const ymin = 1 - Math.max(i.depth * 1.6, noise * 4), ymax = 1 + Math.max(i.depth * 0.4, noise * 4);
    const Y = series(f, ymin, ymax, p.P * 2.6, noise, phase);
    if (labels) {
      ctx.fillStyle = CANVAS_COLORS.muted;
      ctx.fillText(`${(ymax).toFixed(4)}`, 2, pad.t + 10);
      ctx.fillText(`${ymin.toFixed(4)}`, 2, pad.t + ih);
      ctx.fillText(`0`, pad.l, h - 6);
      ctx.fillText(`${(p.P * 2.6).toFixed(0)}`, pad.l + iw - 14, h - 6);
    }
    void Y;
  } else if (kind === "rv") {
    const K = rvK(p);
    frame("time (days)", "star's speed (m/s)");
    series((x) => K * Math.sin((2 * Math.PI * x) / p.P), -K * 1.35, K * 1.35, p.P * 2.5, noise ? K * 0.12 : 0, phase);
    if (labels) { ctx.fillStyle = CANVAS_COLORS.muted; ctx.fillText(`+${K.toFixed(1)}`, 2, pad.t + 22); ctx.fillText(`-${K.toFixed(1)}`, 2, pad.t + ih - 4); ctx.fillText(`${(p.P * 2.5).toFixed(0)}`, pad.l + iw - 14, h - 6); }
  } else if (kind === "astrometry") {
    const A = astroMas(p);
    frame("", "star's path on the sky (mas)");
    const cx = pad.l + iw / 2, cy = pad.t + ih / 2;
    const s = Math.min(iw, ih) * 0.4 / Math.max(A, 1e-6);
    ctx.fillStyle = CANVAS_COLORS.moon;
    const ecc = 0.35;
    const track = (a: number) => [cx + A * s * Math.cos(a), cy + A * s * Math.sqrt(1 - ecc * ecc) * Math.sin(a) * 0.85];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2 * 1.6; // 1.6 orbits of observations
      const [x, y] = track(a);
      const nz = noise ? 0.08 * A * s : 0;
      ctx.beginPath(); ctx.arc(x + nz * gaussian(rnd), y + nz * gaussian(rnd), 2, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = CANVAS_COLORS.primary;
    if (!noise) { ctx.beginPath(); for (let i = 0; i <= 120; i++) { const [x, y] = track((i / 120) * Math.PI * 2); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
    const [mx, my] = track(phase * Math.PI * 2);
    ctx.fillStyle = CANVAS_COLORS.primary;
    ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    if (labels) { ctx.fillStyle = CANVAS_COLORS.muted; ctx.fillText(`radius ${A.toFixed(3)} mas`, pad.l + 4, h - 8); }
  } else if (kind === "microlensing") {
    frame("time (days)", "magnification");
    const f = (x: number) => {
      const u = Math.sqrt(p.u0 * p.u0 + ((x - p.tE * 1.5) / p.tE) ** 2);
      let a = microlensMagnification(u);
      if (p.planet) a += 0.6 * Math.exp(-0.5 * ((x - p.tE * 1.9) / (p.tE * 0.04)) ** 2) * microlensMagnification(p.u0);
      return a;
    };
    const peak = microlensMagnification(p.u0) * 1.25;
    series(f, 0.8, Math.max(2, peak), p.tE * 3, noise ? 0.03 * peak : 0, phase);
    if (labels) { ctx.fillStyle = CANVAS_COLORS.muted; ctx.fillText(`1×`, 14, pad.t + ih - 4); ctx.fillText(`${(p.tE * 3).toFixed(0)}`, pad.l + iw - 14, h - 6); }
  } else if (kind === "timing") {
    const A = timingMs(p);
    const P = 365 * Math.sqrt(p.a ** 3 / 1.4);
    frame("time (days)", "pulse arrival residual (ms)");
    series((x) => A * Math.sin((2 * Math.PI * x) / P), -A * 1.4, A * 1.4, P * 3, noise ? A * 0.1 : 0, phase);
    if (labels) { ctx.fillStyle = CANVAS_COLORS.muted; ctx.fillText(`±${A.toFixed(2)}`, 2, pad.t + 22); ctx.fillText(`${(P * 3).toFixed(0)}`, pad.l + iw - 18, h - 6); }
  } else {
    // imaging: 1D radial profile, log scale, separation on x
    frame("separation (arcsec)", "brightness vs star (log)");
    const lo = -10, hi = 0;
    const X = (s: number) => pad.l + (Math.log10(s / 0.05) / Math.log10(2 / 0.05)) * iw;
    const Yl = (c: number) => pad.t + ih - ((Math.log10(Math.max(c, 1e-12)) - lo) / (hi - lo)) * ih;
    ctx.strokeStyle = CANVAS_COLORS.danger; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < N; i++) { const s = 0.05 * 40 ** (i / (N - 1)); const x = X(s), y = Yl(haloContrast(s, p.coro > 0)); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
    ctx.fillStyle = CANVAS_COLORS.giant;
    const px = X(Math.min(2, Math.max(0.05, p.sep))), py = Yl(10 ** p.contrast);
    ctx.beginPath(); ctx.arc(px, py, 5 + 2 * Math.sin(t * 3), 0, 7); ctx.fill();
    ctx.fillStyle = CANVAS_COLORS.muted;
    if (labels) { ctx.fillText("starlight halo", pad.l + 6, pad.t + 14); ctx.fillText("planet", px + 8, py - 6); }
    ctx.lineWidth = 1.5;
  }
  ctx.lineWidth = 1;
}

export { M_JUP };
