import { DOCK, type DockState } from "@/modules/orbit/docking";
import { TAU } from "@/modules/orbit/constants";

/** Draw the close-range docking scene in the station's LVLH frame (x up = radial, y right = along-track). */
export function drawDock(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: DockState,
  trail: number[],
  input: { ix: number; iy: number },
) {
  ctx.fillStyle = "#03050a";
  ctx.fillRect(0, 0, w, h);
  const cx = w * 0.62,
    cy = h * 0.42;
  const span = Math.max(8, Math.max(Math.abs(s.x), Math.abs(s.y), 6) * 1.5);
  const k = (Math.min(w * 0.55, h * 0.4)) / span; // px per metre
  // Earth below (radial -x direction): a curved horizon band
  const g = ctx.createLinearGradient(0, h * 0.8, 0, h);
  g.addColorStop(0, "rgba(40,110,190,0)");
  g.addColorStop(1, "rgba(40,110,190,0.45)");
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.8, w, h * 0.2);
  // grid
  ctx.strokeStyle = "rgba(120,150,170,0.12)";
  ctx.lineWidth = 1;
  const step = niceStep(span / 4);
  ctx.beginPath();
  for (let m = -span * 3; m <= span * 3; m += step) {
    const X = cx + m * k,
      Y = cy - m * k;
    ctx.moveTo(X, 0);
    ctx.lineTo(X, h);
    ctx.moveTo(0, Y);
    ctx.lineTo(w, Y);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(160,180,190,0.5)";
  ctx.font = "10px system-ui";
  ctx.fillText(`grid ${step >= 1 ? step.toFixed(0) : step.toFixed(1)} m`, 8, h - 58);

  // station
  const sz = Math.max(10, 2.2 * k);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = "#c9ced4";
  ctx.fillRect(-sz * 0.35, -sz * 0.28, sz * 0.7, sz * 0.56); // module
  ctx.fillStyle = "#3b6ea8";
  ctx.fillRect(-sz * 0.12, -sz * 1.6, sz * 0.24, sz * 1.3);
  ctx.fillRect(-sz * 0.12, sz * 0.3, sz * 0.24, sz * 1.3);
  ctx.fillStyle = "#8d948c";
  ctx.fillRect(sz * 0.35, -sz * 0.08, sz * 0.8, sz * 0.16);
  // docking port on the -y (left) face with capture cone
  ctx.fillStyle = "#e3a445";
  ctx.fillRect(-sz * 0.35 - sz * 0.12, -sz * 0.12, sz * 0.12, sz * 0.24);
  ctx.restore();
  const px = cx - sz * 0.47;
  ctx.strokeStyle = "rgba(227,164,69,0.5)";
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(px, cy);
  ctx.lineTo(0, cy);
  ctx.stroke();
  ctx.setLineDash([]);
  // capture radius ring
  ctx.strokeStyle = "rgba(122,255,180,0.5)";
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3, DOCK.maxDist * k), 0, TAU);
  ctx.stroke();

  // trail
  ctx.strokeStyle = "rgba(107,220,255,0.35)";
  ctx.beginPath();
  for (let i = 0; i < trail.length; i += 2) {
    const X = cx + trail[i + 1] * k,
      Y = cy - trail[i] * k;
    if (i === 0) ctx.moveTo(X, Y);
    else ctx.lineTo(X, Y);
  }
  ctx.stroke();

  // chaser
  const X = cx + s.y * k,
    Y = cy - s.x * k;
  ctx.save();
  ctx.translate(X, Y);
  ctx.fillStyle = "#e7e2d6";
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-7, 6);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, -6);
  ctx.closePath();
  ctx.fill();
  // RCS puffs
  ctx.fillStyle = "rgba(255,220,150,0.9)";
  if (input.iy > 0) ctx.fillRect(-14, -2, 7, 4);
  if (input.iy < 0) ctx.fillRect(9, -2, 7, 4);
  if (input.ix > 0) ctx.fillRect(-2, 7, 4, 7);
  if (input.ix < 0) ctx.fillRect(-2, -14, 4, 7);
  ctx.restore();
  // velocity vector (x10 s lookahead)
  ctx.strokeStyle = "#ffd86b";
  ctx.beginPath();
  ctx.moveTo(X, Y);
  ctx.lineTo(X + s.vy * 10 * k, Y - s.vx * 10 * k);
  ctx.stroke();
}

function niceStep(x: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(x, 1e-3))));
  const f = x / p;
  return (f < 2 ? 1 : f < 5 ? 2 : 5) * p;
}
