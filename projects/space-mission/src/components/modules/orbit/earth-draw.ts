import { buildLand } from "./worldmap";

/** Orthographic camera basis: d = toward camera, r = screen right, u = screen up (all in the inertial frame). */
export type View = { dx: number; dy: number; dz: number; rx: number; ry: number; rz: number; ux: number; uy: number; uz: number };

export function makeView(az: number, el: number, v: View = { dx: 0, dy: 0, dz: 0, rx: 0, ry: 0, rz: 0, ux: 0, uy: 0, uz: 0 }): View {
  const ce = Math.cos(el),
    se = Math.sin(el),
    ca = Math.cos(az),
    sa = Math.sin(az);
  v.dx = ce * ca;
  v.dy = ce * sa;
  v.dz = se;
  v.rx = -sa;
  v.ry = ca;
  v.rz = 0;
  v.ux = -se * ca;
  v.uy = -se * sa;
  v.uz = ce;
  return v;
}

let LAND: Float32Array[] | null = null;
const land = () => (LAND ??= buildLand());

/**
 * Fill the night side of a lit sphere. (sx, sy, sz) = Sun direction in view coords (sx right, sy up, sz toward camera).
 * The terminator is a great circle: it projects to an ellipse; the dark region is bounded by the limb and that ellipse.
 */
export function fillNight(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, sx: number, sy: number, sz: number, style: string) {
  const m = Math.hypot(sx, sy);
  ctx.fillStyle = style;
  ctx.beginPath();
  if (m < 1e-4) {
    if (sz > 0) return;
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const phi = Math.atan2(-sy, sx); // canvas angle (y down) of the sunward direction
  ctx.arc(cx, cy, R, phi + Math.PI / 2, phi + (3 * Math.PI) / 2, false);
  const rx = Math.max(0.01, R * Math.abs(sz));
  if (sz > 0) ctx.ellipse(cx, cy, rx, R, phi, (3 * Math.PI) / 2, Math.PI / 2, true);
  else ctx.ellipse(cx, cy, rx, R, phi, (3 * Math.PI) / 2, (5 * Math.PI) / 2, false);
  ctx.closePath();
  ctx.fill();
}

export type EarthOpts = { land: boolean; atmosphere: boolean; nightAlpha?: number };

/** Draw the Earth sphere with continents, day/night terminator and atmosphere glow. */
export function drawEarth(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  R: number,
  v: View,
  gmstRad: number,
  sun: ArrayLike<number>,
  o: EarthOpts,
) {
  const sx = sun[0] * v.rx + sun[1] * v.ry + sun[2] * v.rz;
  const sy = sun[0] * v.ux + sun[1] * v.uy + sun[2] * v.uz;
  const sz = sun[0] * v.dx + sun[1] * v.dy + sun[2] * v.dz;
  if (o.atmosphere) {
    const g = ctx.createRadialGradient(cx, cy, R * 0.97, cx, cy, R * 1.12);
    g.addColorStop(0, "rgba(110,185,255,0.55)");
    g.addColorStop(0.35, "rgba(70,140,230,0.22)");
    g.addColorStop(1, "rgba(40,90,200,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2);
    ctx.fill();
  }
  // ocean, lighter toward the Sun
  const og = ctx.createRadialGradient(cx + sx * R * 0.35, cy - sy * R * 0.35, R * 0.1, cx, cy, R);
  og.addColorStop(0, "#2f78b5");
  og.addColorStop(1, "#0f3b6b");
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();
  if (o.land && R > 18) {
    const c = Math.cos(gmstRad),
      s = Math.sin(gmstRad);
    // combined rotation: ECEF -> ECI (about z) -> view
    const m00 = c * v.rx + s * v.ry,
      m01 = -s * v.rx + c * v.ry,
      m02 = v.rz;
    const m10 = c * v.ux + s * v.uy,
      m11 = -s * v.ux + c * v.uy,
      m12 = v.uz;
    const m20 = c * v.dx + s * v.dy,
      m21 = -s * v.dx + c * v.dy,
      m22 = v.dz;
    ctx.fillStyle = "#4f8a4b";
    ctx.strokeStyle = "rgba(190,215,150,0.35)";
    ctx.lineWidth = 0.8;
    for (const poly of land()) {
      ctx.beginPath();
      let any = false;
      for (let i = 0; i < poly.length; i += 3) {
        const x = poly[i],
          y = poly[i + 1],
          z = poly[i + 2];
        let px = m00 * x + m01 * y + m02 * z;
        let py = m10 * x + m11 * y + m12 * z;
        const pd = m20 * x + m21 * y + m22 * z;
        if (pd < 0) {
          const l = Math.hypot(px, py) || 1e-6;
          px /= l;
          py /= l;
        } else any = true;
        const X = cx + px * R,
          Y = cy - py * R;
        if (i === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      if (!any) continue;
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  fillNight(ctx, cx, cy, R, sx, sy, sz, `rgba(2,6,20,${o.nightAlpha ?? 0.74})`);
  ctx.restore();
}

/** A simple lit ball (Moon etc.). */
export function drawLitBall(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, sx: number, sy: number, sz: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  if (R > 2) fillNight(ctx, cx, cy, R, sx, sy, sz, "rgba(0,0,0,0.78)");
}
