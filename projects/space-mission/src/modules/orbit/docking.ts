import { MU_EARTH, R_EARTH, ISS } from "./constants.ts";

/**
 * Close-proximity docking in the target's LVLH frame using the Clohessy–Wiltshire (Hill) equations, the real
 * linearised relative-motion model for rendezvous. x = radial (up), y = along-track (forward), metres.
 * Thrusters are translational RCS (4 directions). Note the famous coupling: pushing forward raises your orbit,
 * so you drift upward and AHEAD of where you aimed: this is why real approaches are slow and from below/behind.
 */
export type DockState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  rcsUsed: number; // m/s
  phase: "approach" | "docked" | "crashed" | "outofrange";
  message: string;
  minDist: number;
};

export const DOCK = {
  n: Math.sqrt(MU_EARTH / (R_EARTH + ISS.altKm) ** 3), // rad/s
  rcsAccel: 0.35, // m/s^2 per axis (game scale)
  rcsBudget: 30, // m/s
  /** Capture envelope. */
  maxDist: 2.0,
  maxSpeed: 0.35,
  maxLateral: 1.2,
  outOfRange: 6000,
};

export function createDock(x: number, y: number, vx = 0, vy = 0): DockState {
  return { x, y, vx, vy, t: 0, rcsUsed: 0, phase: "approach", message: "", minDist: Math.hypot(x, y) };
}

/** Practice start: 120 m behind and 35 m below, drifting slowly. */
export const practiceDock = () => createDock(-35, -120, 0.0, 0.18);

/** Relative state of a chaser w.r.t. a circular target (inertial km, km/s) converted to LVLH metres. */
export function lvlhFromInertial(
  c: { x: number; y: number; vx: number; vy: number },
  tg: { x: number; y: number; vx: number; vy: number },
) {
  const r = Math.hypot(tg.x, tg.y);
  const ux = tg.x / r,
    uy = tg.y / r; // radial
  const ax = -uy,
    ay = ux; // along-track (CCW)
  const dx = c.x - tg.x,
    dy = c.y - tg.y;
  const dvx = c.vx - tg.vx,
    dvy = c.vy - tg.vy;
  const w = Math.hypot(tg.vx, tg.vy) / r; // rad/s
  // rotating-frame velocity: v_rot = v_rel - w x r_rel (w along +z): w x r = (-w*dy, w*dx)
  const vxr = dvx + w * dy,
    vyr = dvy - w * dx;
  return {
    x: (dx * ux + dy * uy) * 1000,
    y: (dx * ax + dy * ay) * 1000,
    vx: (vxr * ux + vyr * uy) * 1000,
    vy: (vxr * ax + vyr * ay) * 1000,
  };
}

/** Advance dt seconds with RCS input (-1..1 per axis: ix = radial, iy = along-track). */
export function stepDock(s: DockState, ix: number, iy: number, dt: number) {
  if (s.phase !== "approach") return;
  const n = DOCK.n;
  const left = DOCK.rcsBudget - s.rcsUsed;
  if (left <= 0) {
    ix = 0;
    iy = 0;
  }
  const m = Math.min(1, Math.hypot(ix, iy) || 0);
  if (m > 0) {
    const k = m / Math.hypot(ix, iy);
    ix *= k;
    iy *= k;
  }
  const ax = ix * DOCK.rcsAccel,
    ay = iy * DOCK.rcsAccel;
  const sub = Math.max(1, Math.ceil(dt / 0.05));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    // semi-implicit Euler is stable enough at h = 0.05 s with n ~ 1e-3
    const axx = 3 * n * n * s.x + 2 * n * s.vy + ax;
    const ayy = -2 * n * s.vx + ay;
    s.vx += axx * h;
    s.vy += ayy * h;
    s.x += s.vx * h;
    s.y += s.vy * h;
    s.t += h;
    s.rcsUsed += Math.hypot(ax, ay) * h;
  }
  const d = Math.hypot(s.x, s.y);
  s.minDist = Math.min(s.minDist, d);
  const sp = Math.hypot(s.vx, s.vy);
  if (d <= DOCK.maxDist) {
    // Port faces -y (chaser approaches from behind). Must come in along the axis.
    if (sp <= DOCK.maxSpeed && Math.abs(s.x) <= DOCK.maxLateral && s.y <= 0.8) {
      s.phase = "docked";
      s.message = `Soft capture at ${(sp * 100).toFixed(0)} cm/s. Docked!`;
    } else {
      s.phase = "crashed";
      s.message =
        sp > DOCK.maxSpeed
          ? `Contact at ${(sp * 100).toFixed(0)} cm/s: too fast (limit ${(DOCK.maxSpeed * 100).toFixed(0)} cm/s).`
          : "Missed the docking port: off-axis contact.";
    }
  } else if (d > DOCK.outOfRange) {
    s.phase = "outofrange";
    s.message = "Drifted out of range.";
  }
}
