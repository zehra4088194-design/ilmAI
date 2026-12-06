import { G, SOFT } from "../../lib/sim/constants.ts";
import type { Body } from "../../lib/sim/engine.ts";

export type OrbitKind = "circular" | "ellipse" | "escape" | "crash";

export type Readout = {
  r: number;
  v: number;
  vCirc: number;
  vEsc: number;
  /** v / vCirc */
  ratio: number;
  /** eccentricity (0 = circle, 1 = parabola) */
  e: number;
  kind: OrbitKind;
  /** v²/r, the centripetal acceleration needed for a circle at this speed */
  ac: number;
  /** orbital period (sim seconds) for a bound orbit, else null */
  period: number | null;
  rPeri: number | null;
  rApo: number | null;
};

/** Orbit of `body` relative to `center`, in the simulation's own units (softened gravity, like the engine). */
export function readout(center: Body, body: Body): Readout {
  const dx = body.x - center.x;
  const dy = body.y - center.y;
  const dvx = body.vx - center.vx;
  const dvy = body.vy - center.vy;
  const r = Math.hypot(dx, dy) || 1e-6;
  const v = Math.hypot(dvx, dvy);
  const mu = G * (center.mass + body.mass);
  const soft = Math.sqrt(r * r + SOFT * SOFT);
  const vCirc = Math.sqrt((mu * r * r) / (soft * soft * soft));
  const vEsc = Math.sqrt((2 * mu) / soft);
  const epsSoft = (v * v) / 2 - mu / soft;
  const eps = (v * v) / 2 - mu / r;
  const h = Math.abs(dx * dvy - dy * dvx);
  const e = Math.sqrt(Math.max(0, 1 + (2 * eps * h * h) / (mu * mu)));
  const out: Readout = { r, v, vCirc, vEsc, ratio: vCirc > 0 ? v / vCirc : 0, e, kind: "circular", ac: (v * v) / r, period: null, rPeri: null, rApo: null };
  if (epsSoft >= 0) {
    out.kind = "escape";
    return out;
  }
  const a = -mu / (2 * eps);
  const rp = a * (1 - e);
  const ra = a * (1 + e);
  out.rPeri = rp;
  out.rApo = ra;
  out.period = 2 * Math.PI * Math.sqrt((a * a * a) / mu);
  if (rp < center.radius + body.radius) out.kind = "crash";
  else out.kind = e < 0.05 ? "circular" : "ellipse";
  return out;
}

/* ---------- measuring periods ---------- */

export type PeriodEntry = { key: string; cx: number; cy: number; x: number; y: number };

/** Measures orbital periods by unwrapping the angle swept around the centre. Pure and allocation-light. */
export class PeriodTracker {
  private last = new Map<string, number>();
  private swept = new Map<string, number>();
  private clock = 0;
  /** Completed measurement: period T (sim s) and radius sampled at the start. */
  periods = new Map<string, { T: number; r: number }>();
  private r0 = new Map<string, number>();
  private firstClock = new Map<string, number>();

  reset() {
    this.last.clear();
    this.swept.clear();
    this.periods.clear();
    this.r0.clear();
    this.firstClock.clear();
    this.clock = 0;
  }

  update(entries: PeriodEntry[], simDt: number) {
    if (simDt <= 0) return;
    this.clock += simDt;
    for (const e of entries) {
      const ang = Math.atan2(e.y - e.cy, e.x - e.cx);
      const prev = this.last.get(e.key);
      this.last.set(e.key, ang);
      if (prev === undefined) {
        this.r0.set(e.key, Math.hypot(e.x - e.cx, e.y - e.cy));
        this.firstClock.set(e.key, this.clock);
        continue;
      }
      let d = ang - prev;
      if (d > Math.PI) d -= Math.PI * 2;
      else if (d < -Math.PI) d += Math.PI * 2;
      const total = (this.swept.get(e.key) ?? 0) + d;
      this.swept.set(e.key, total);
      if (!this.periods.has(e.key) && Math.abs(total) >= Math.PI * 2) {
        // linear interpolation inside the last step for accuracy
        const over = Math.abs(total) - Math.PI * 2;
        const frac = Math.abs(d) > 1e-9 ? over / Math.abs(d) : 0;
        const t = this.clock - frac * simDt - (this.firstClock.get(e.key) ?? 0);
        this.periods.set(e.key, { T: t, r: this.r0.get(e.key) ?? 0 });
      }
    }
  }
}

/** Kepler constant T²/r³ in units of 1e-6 (sim units). */
export const keplerConstant = (T: number, r: number) => (T * T) / (r * r * r) * 1e6;

/** What the theory predicts for a circular orbit around mass M: 4π²/(G M), in 1e-6. */
export const keplerTheory = (centralMass: number) => ((4 * Math.PI * Math.PI) / (G * centralMass)) * 1e6;
