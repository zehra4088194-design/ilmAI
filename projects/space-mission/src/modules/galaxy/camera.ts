import { clamp } from "./constants.ts";

export const K_MAX = 90000;
export class Camera {
  cx = 0;
  cy = 0;
  k = 0.0025; // CSS px per ly
  yaw = 0; // rad, rotation of the disc about the vertical axis
  tilt = 0; // rad, 0 = face-on, pi/2 = edge-on
  W = 800;
  H = 600;
  kMin() {
    return (Math.min(this.W, this.H) * 0.9) / 440000;
  }
  clampK() {
    this.k = clamp(this.k, this.kMin(), K_MAX);
  }
  /** Fit the whole disc plus a margin on the shorter screen side. */
  fit(lyAcross = 135000) {
    this.k = (Math.min(this.W, this.H) * 0.92) / lyAcross;
    this.clampK();
  }
  /** Writes screen px (x, y) of a world point into out. Optional scale multiplies the output (for the star buffer). */
  project(x: number, y: number, z: number, out: Float64Array | number[], s = 1) {
    const a = Math.cos(this.yaw);
    const b = Math.sin(this.yaw);
    const ct = Math.cos(this.tilt);
    const st = Math.sin(this.tilt);
    const dx = x - this.cx;
    const dy = y - this.cy;
    const k = this.k * s;
    out[0] = (this.W * s) / 2 + k * (a * dx - b * dy);
    out[1] = (this.H * s) / 2 - k * (ct * (b * dx + a * dy) + st * z);
  }
  /** Inverse of project for points on the disc plane (z=0). Returns false when the view is too edge-on. */
  unprojectPlane(sx: number, sy: number, out: Float64Array | number[]): boolean {
    const ct = Math.cos(this.tilt);
    if (ct < 0.18) return false;
    const X = (sx - this.W / 2) / this.k;
    const Y = -(sy - this.H / 2) / this.k;
    const xp = X;
    const yp = Y / ct;
    const a = Math.cos(this.yaw);
    const b = Math.sin(this.yaw);
    out[0] = this.cx + xp * a + yp * b;
    out[1] = this.cy - xp * b + yp * a;
    return true;
  }
  zoomAt(sx: number, sy: number, factor: number) {
    const p0 = [0, 0];
    const ok = this.unprojectPlane(sx, sy, p0);
    this.k *= factor;
    this.clampK();
    if (ok) {
      const p1 = [0, 0];
      this.unprojectPlane(sx, sy, p1);
      this.cx += p0[0] - p1[0];
      this.cy += p0[1] - p1[1];
    }
  }
  panPx(fromX: number, fromY: number, toX: number, toY: number) {
    const p0 = [0, 0];
    const p1 = [0, 0];
    if (!this.unprojectPlane(fromX, fromY, p0) || !this.unprojectPlane(toX, toY, p1)) return;
    this.cx += p0[0] - p1[0];
    this.cy += p0[1] - p1[1];
  }
}

const NICE = [1, 2, 5];
/** Choose a round length for a scale bar about `targetPx` wide. */
export function scaleBar(k: number, targetPx = 100): { px: number; ly: number; label: string } {
  const raw = targetPx / k;
  const e = Math.floor(Math.log10(raw));
  let best = 1;
  let bd = Infinity;
  for (const m of NICE) {
    for (const ee of [e - 1, e, e + 1]) {
      const v = m * Math.pow(10, ee);
      const d = Math.abs(Math.log(v / raw));
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
  }
  return { px: best * k, ly: best, label: formatLength(best) };
}
const fmt = (v: number) =>
  v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : String(+v.toPrecision(3));
/** Light-years while >= 1 ly, then light-days, then AU. */
export function formatLength(ly: number): string {
  if (ly >= 1) return `${fmt(ly)} ly`;
  const ld = ly * 365.25;
  if (ld >= 1) return `${fmt(ld)} light-day${ld === 1 ? "" : "s"}`;
  return `${fmt(ly * 63241.077)} AU`;
}
