import type { PhenomenonId } from "../data/phenomena.ts";
import { clamp, glow, mulberry, smoothstep, TAU, drawStarDisc } from "./primitives.ts";

/**
 * Eleven animated stellar-phenomena scenes. Each is a pure function of loop phase u in [0,1).
 * Particle arrays are built once at module load (seeded). Nothing allocates inside the frame loop except
 * gradients. Brightness changes are always smooth ramps (no strobing).
 */

export const LOOP_SECONDS = 14;
/** Loop phase to show for reduced-motion users (a representative moment). */
export const KEY_FRAME: Record<PhenomenonId, number> = { nova: 0.55, kilonova: 0.5, pulsar: 0.18, magnetar: 0.62, flare: 0.62, cycle: 0.25, wolfrayet: 0.5, xrb: 0.3, merger: 0.72, tde: 0.62, grb: 0.6 };

export type PhenArgs = { ctx: CanvasRenderingContext2D; w: number; h: number; u: number; t: number; dt: number; restart: boolean };

const N = 220;
const rnd = mulberry(404);
const RA = new Float32Array(N); // random angle
const RV = new Float32Array(N); // random speed 0.4..1
const RS = new Float32Array(N); // random size/phase
for (let i = 0; i < N; i++) {
  RA[i] = rnd() * TAU;
  RV[i] = 0.35 + rnd() * 0.65;
  RS[i] = rnd();
}

const bandY = (h: number) => h - 64;

const capCache = new Map<string, string[]>();
/** Caption anchored at the bottom-left; wraps to extra lines upward on narrow screens (wrapped lines are cached). */
function cap(ctx: CanvasRenderingContext2D, w: number, text: string, y: number) {
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  const max = w - 28;
  const key = `${text}|${Math.round(w)}`;
  let lines = capCache.get(key);
  if (!lines) {
    lines = [];
    let line = "";
    for (const word of text.split(" ")) {
      const t = line ? `${line} ${word}` : word;
      if (ctx.measureText(t).width > max && line) {
        lines.push(line);
        line = word;
      } else line = t;
    }
    lines.push(line);
    capCache.set(key, lines);
  }
  for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i]!, 14, y - (lines.length - 1 - i) * 13);
}


/** Small light-curve inset at the bottom. fn takes x in 0..1 and returns 0..1. */
function curve(ctx: CanvasRenderingContext2D, w: number, h: number, u: number, fn: (x: number) => number, label: string, rgb = "227,164,69") {
  const x0 = 14;
  const y0 = bandY(h) + 8;
  const cw = w - 28;
  const ch = 38;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(x0 - 4, y0 - 6, cw + 8, ch + 22);
  ctx.strokeStyle = `rgba(${rgb},0.9)`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 72; i++) {
    const x = i / 72;
    const y = y0 + ch - clamp(fn(x), 0, 1) * ch;
    if (i === 0) ctx.moveTo(x0 + x * cw, y);
    else ctx.lineTo(x0 + x * cw, y);
  }
  ctx.stroke();
  const mx = x0 + u * cw;
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.moveTo(mx, y0 - 2);
  ctx.lineTo(mx, y0 + ch);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(mx, y0 + ch - clamp(fn(u), 0, 1) * ch, 3, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(label, x0, y0 + ch + 12);
}

// ------------------------------------------------------------------ nova
function nova({ ctx, w, h, u }: PhenArgs) {
  const cx = w / 2;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const ph = u * TAU * 3;
  const cxA = cx - Math.cos(ph) * 22 * s;
  const cyA = cy - Math.sin(ph) * 8 * s;
  const cxW = cx + Math.cos(ph) * 7 * s;
  const cyW = cy + Math.sin(ph) * 2.5 * s;
  const ue = 0.38;
  const p = clamp((u - ue) / (1 - ue), 0, 1);
  const erupt = u >= ue;
  drawStarDisc(ctx, cxA, cyA, 11 * s, [255, 150, 90], 1.8);
  // accretion stream
  ctx.fillStyle = "rgba(255,190,130,0.8)";
  for (let i = 0; i < 26; i++) {
    const f = (i / 26 + u * 4) % 1;
    const x = cxA + (cxW - cxA) * f + Math.sin(f * 3) * 4 * s;
    const y = cyA + (cyW - cyA) * f + Math.sin(f * 3.14) * 5 * s;
    ctx.fillRect(x, y, 1.8, 1.8);
  }
  ctx.strokeStyle = "rgba(255,200,150,0.5)";
  ctx.lineWidth = 1;
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.ellipse(cxW, cyW, k * 2.4 * s, k * 0.9 * s, 0, 0, TAU);
    ctx.stroke();
  }
  const flare = erupt ? smoothstep(0, 0.04, p) * Math.exp(-p * 4.5) : 0;
  glow(ctx, cxW, cyW, (5 + 38 * flare) * s, [255, 230, 190], 0.25 + 0.65 * flare);
  drawStarDisc(ctx, cxW, cyW, 2.6 * s, [200, 225, 255], 2.4);
  if (erupt) {
    const R = (6 + Math.pow(p, 0.7) * 70) * s;
    ctx.strokeStyle = `rgba(255,200,140,${(1 - p) * 0.7})`;
    ctx.lineWidth = 2.5 * s * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(cxW, cyW, R, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,170,110,${(1 - p) * 0.8})`;
    for (let i = 0; i < 140; i++) {
      const r = (6 + Math.pow(p, 0.7) * 70 * RV[i]!) * s;
      ctx.fillRect(cxW + Math.cos(RA[i]!) * r, cyW + Math.sin(RA[i]!) * r, 1.8, 1.8);
    }
  }
  curve(ctx, w, h, u, (x) => (x < ue ? 0.08 : 0.08 + 0.92 * smoothstep(ue, ue + 0.03, x) * Math.exp(-(x - ue) * 5)), "brightness: sudden rise, slow fade");
}

// ------------------------------------------------------------------ kilonova
function kilonova({ ctx, w, h, u }: PhenArgs) {
  const cx = w / 2;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const um = 0.45; // merger
  if (u < um) {
    const q = u / um;
    const sep = 30 * s * Math.pow(1 - q * 0.97, 0.6);
    const ang = Math.pow(q, 1.7) * 38 + q * 4;
    // gravitational wave ripples
    ctx.lineWidth = 1;
    for (let k = 0; k < 5; k++) {
      const rr = ((q * 3 + k * 0.2) % 1) * 60 * s + 8 * s;
      ctx.strokeStyle = `rgba(140,170,255,${0.22 * (1 - (rr / (68 * s)))})`;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, TAU);
      ctx.stroke();
    }
    for (let k = 0; k < 2; k++) {
      const a = ang + k * Math.PI;
      drawStarDisc(ctx, cx + Math.cos(a) * sep, cy + Math.sin(a) * sep * 0.8, 3.4 * s, [190, 215, 255], 3);
    }
  } else {
    const p = clamp((u - um) / (1 - um), 0, 1);
    const flash = smoothstep(0, 0.05, p) * Math.exp(-p * 3.5);
    glow(ctx, cx, cy, (10 + 60 * flash) * s, [170, 200, 255], 0.2 + 0.7 * flash);
    // ejecta: blue early, red late, drawn as an expanding particle cloud
    const col = p < 0.35 ? "150,190,255" : p < 0.6 ? "255,210,150" : "255,120,80";
    const R = (5 + Math.pow(p, 0.6) * 62) * s;
    for (let i = 0; i < 200; i++) {
      const eq = 0.55 + 0.45 * Math.abs(Math.cos(RA[i]!)); // squashed along the jet axis
      const r = R * RV[i]!;
      ctx.fillStyle = `rgba(${col},${(1 - p) * 0.75})`;
      ctx.fillRect(cx + Math.cos(RA[i]!) * r * eq, cy + Math.sin(RA[i]!) * r * 0.8, 2, 2);
    }
    // narrow jet
    const jet = smoothstep(0, 0.1, p) * (1 - smoothstep(0.2, 0.6, p));
    if (jet > 0.01) {
      const g = ctx.createLinearGradient(cx, cy - 70 * s, cx, cy + 70 * s);
      g.addColorStop(0, "rgba(180,210,255,0)");
      g.addColorStop(0.5, `rgba(180,210,255,${0.5 * jet})`);
      g.addColorStop(1, "rgba(180,210,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - 2.5 * s, cy - 70 * s, 5 * s, 140 * s);
    }
    ctx.fillStyle = "rgba(255,215,120,0.9)";
    ctx.font = "11px system-ui, sans-serif";
    if (p > 0.55) ctx.fillText("gold, platinum and other heavy elements", cx - 100, cy + 82 * s);
  }
  curve(ctx, w, h, u, (x) => (x < um ? 0.02 : 0.05 + 0.95 * smoothstep(um, um + 0.04, x) * Math.exp(-(x - um) * 6)), "light: blue flash, then fades to red");
}

// ------------------------------------------------------------------ pulsar
function pulsar({ ctx, w, h, u }: PhenArgs) {
  const cx = w * 0.36;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const tilt = 0.6; // magnetic axis tilt from spin axis (rad)
  const spin = u * TAU * 2.2;
  // spin axis
  ctx.strokeStyle = "rgba(200,205,200,0.35)";
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(cx, cy - 46 * s);
  ctx.lineTo(cx, cy + 46 * s);
  ctx.stroke();
  ctx.setLineDash([]);
  glow(ctx, cx, cy, 20 * s, [140, 170, 255], 0.55);
  // beam direction: axis tilted from spin axis, precessing with spin. Seen edge-on from the right.
  // projected beam angle in the screen plane:
  const bx = Math.sin(tilt) * Math.cos(spin);
  const bz = Math.sin(tilt) * Math.sin(spin); // toward viewer (z) component
  const bAng = Math.atan2(-Math.cos(tilt), bx);
  for (let k = 0; k < 2; k++) {
    const sgn = k === 0 ? 1 : -1;
    const a = bAng + (k === 0 ? 0 : Math.PI) * 0;
    const dirx = bx * sgn;
    const diry = -Math.cos(tilt) * sgn;
    const len = 52 * s;
    const ang = Math.atan2(diry, dirx);
    const front = bz * sgn > 0 ? 1 : 0.55;
    const g = ctx.createLinearGradient(cx, cy, cx + dirx * len, cy + diry * len);
    g.addColorStop(0, `rgba(150,190,255,${0.55 * front})`);
    g.addColorStop(1, "rgba(150,190,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, len, ang - 0.14, ang + 0.14);
    ctx.closePath();
    ctx.fill();
    void a;
  }
  ctx.fillStyle = "#dfe9ff";
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4 * s, 0, TAU);
  ctx.fill();
  // observer
  ctx.fillStyle = "rgba(220,225,220,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText("to Earth →", cx + 60 * s, cy - 40 * s);
  // pulse profile: each time a beam points at the observer (bz>0 and bx near +1) the line spikes
  const px0 = w * 0.6;
  const pw = w * 0.36;
  const py = cy + 30 * s;
  ctx.strokeStyle = "rgba(255,255,255,0.8)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= 90; i++) {
    const f = i / 90;
    const sp = (u - (1 - f) * 0.35) * TAU * 2.2;
    const pulse = Math.pow(Math.max(0, Math.cos(sp)), 14);
    const x = px0 + f * pw;
    const y = py - pulse * 42;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.fillText("what the radio telescope sees", px0, py + 16);
  cap(ctx, w, "A lighthouse: a pulse every time a beam sweeps past us.", h - 14);
}

// ------------------------------------------------------------------ magnetar
function magnetar({ ctx, w, h, u }: PhenArgs) {
  const cx = w / 2;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const us = 0.52; // snap
  const stress = u < us ? u / us : 0;
  const after = u >= us ? clamp((u - us) / (1 - us), 0, 1) : 0;
  glow(ctx, cx, cy, 16 * s, [150, 170, 255], 0.5);
  drawStarDisc(ctx, cx, cy, 4 * s, [200, 215, 255], 2.4);
  ctx.lineWidth = 1.4;
  for (let L = 1; L <= 5; L++) {
    for (const side of [1, -1]) {
      ctx.strokeStyle = `rgba(150,180,255,${0.55 - L * 0.07})`;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const th = 0.12 + (i / 48) * (Math.PI - 0.24);
        let r = L * 12 * s * Math.sin(th) * Math.sin(th);
        const twist = (u < us ? stress : Math.max(0, 1 - after * 3)) * 0.5 * Math.sin(th * 4 + L);
        r *= 1 + twist * 0.25;
        const x = cx + side * r * Math.sin(th) * 1.0 + Math.sin(th * 6 + L * 1.3 + u * 20) * twist * 2 * s * (L > 2 ? 1 : 0.4);
        const y = cy - r * Math.cos(th);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  if (u >= us) {
    const f = smoothstep(0, 0.04, after) * Math.exp(-after * 3.2);
    glow(ctx, cx, cy - 18 * s, (14 + 64 * f) * s, [255, 215, 160], 0.1 + 0.55 * f);
    ctx.strokeStyle = `rgba(255,220,170,${0.7 * (1 - after)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, (6 + after * 70) * s, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,200,140,${0.8 * (1 - after)})`;
    for (let i = 0; i < 120; i++) {
      const r = (6 + after * 70 * RV[i]!) * s;
      ctx.fillRect(cx + Math.cos(RA[i]!) * r, cy + Math.sin(RA[i]!) * r * 0.9, 1.8, 1.8);
    }
  }
  curve(ctx, w, h, u, (x) => (x < us ? 0.05 + 0.04 * Math.sin(x * 40) : 0.05 + 0.95 * smoothstep(us, us + 0.02, x) * Math.exp(-(x - us) * 9)), "X-ray / gamma burst");
}

// ------------------------------------------------------------------ stellar flare + CME
function flare({ ctx, w, h, u }: PhenArgs) {
  const s = Math.min(w, h * 0.8) / 100;
  const sx = w * 0.18;
  const sy = h * 0.42;
  const R = 34 * s;
  drawStarDisc(ctx, sx, sy, R, [255, 190, 100], 1.5);
  // loop footpoints
  const fx = sx + R * 0.88;
  const fy = sy - R * 0.25;
  const uf = 0.34;
  const p = clamp((u - uf) / (1 - uf), 0, 1);
  const bright = u >= uf ? smoothstep(0, 0.04, p) * Math.exp(-p * 7) : 0;
  const rise = u < uf ? u / uf : 1;
  const lift = u < uf ? rise * 0.4 : 0.4 + 0.6 * smoothstep(0, 0.2, p);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = `rgba(255,${150 + 90 * bright},${100 + 120 * bright},${0.55 + 0.4 * bright})`;
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    const hh = (12 + k * 5) * s * (0.6 + lift * 0.8);
    const wd = (7 + k * 2) * s;
    ctx.moveTo(fx - wd, fy + k);
    ctx.bezierCurveTo(fx - wd, fy - hh * 1.3, fx + wd, fy - hh * 1.3, fx + wd, fy + k);
    ctx.stroke();
  }
  if (bright > 0.01) glow(ctx, fx, fy - 4 * s, 22 * s * (0.5 + bright), [255, 240, 210], 0.5 * bright + 0.1);
  // planet far right with aurora once the CME arrives
  const px = w * 0.86;
  const py = sy;
  const pg = ctx.createRadialGradient(px - 3, py - 3, 1, px, py, 9 * s);
  pg.addColorStop(0, "#9bd0ff");
  pg.addColorStop(1, "#1c3b66");
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(px, py, 8 * s, 0, TAU);
  ctx.fill();
  if (u >= uf + 0.1) {
    const q = clamp((u - uf - 0.1) / (1 - uf - 0.1), 0, 1);
    // CME bubble
    const bx = fx + q * (px - fx - 14 * s);
    const rad = (6 + q * 24) * s;
    const a = 0.55 * (1 - q * 0.5);
    ctx.strokeStyle = `rgba(255,170,110,${a})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, fy, rad, -1.35, 1.35);
    ctx.stroke();
    ctx.fillStyle = `rgba(255,140,90,${a * 0.9})`;
    for (let i = 0; i < 110; i++) {
      const r = rad * RV[i]!;
      const ang = (RA[i]! % 2.6) - 1.3;
      ctx.fillRect(bx - rad * 0.4 + Math.cos(ang) * r, fy + Math.sin(ang) * r, 1.7, 1.7);
    }
    if (q > 0.88) {
      const au = (q - 0.88) / 0.12;
      ctx.strokeStyle = `rgba(110,255,170,${0.7 * au})`;
      ctx.lineWidth = 2;
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(px, py, 8.5 * s, sgn * 1.2 - 0.5 - Math.PI / 2, sgn * 1.2 + 0.5 - Math.PI / 2);
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  cap(ctx, w, "Loop twists, snaps (flare), then a plasma cloud (CME) leaves. Not to scale.", h - 76);
  curve(ctx, w, h, u, (x) => (x < uf ? 0.05 : 0.05 + 0.95 * smoothstep(uf, uf + 0.03, x) * Math.exp(-(x - uf) * 7)), "flare brightness (X-rays)");
}

// ------------------------------------------------------------------ solar cycle
const SPOT_LAT = new Float32Array(60);
const SPOT_LON = new Float32Array(60);
for (let i = 0; i < 60; i++) {
  SPOT_LAT[i] = (rnd() - 0.5) * 6;
  SPOT_LON[i] = rnd() * TAU;
}
const activity = (yr: number) => Math.pow(Math.sin(Math.PI * (((yr % 11) + 11) % 11) / 11), 2);

function cycle({ ctx, w, h, u }: PhenArgs) {
  const s = Math.min(w, h * 0.8) / 100;
  const cx = w * 0.5;
  const cy = h * 0.36;
  const R = 33 * s;
  const yr = u * 22;
  const ph = ((yr % 11) + 11) % 11 / 11;
  drawStarDisc(ctx, cx, cy, R, [255, 200, 110], 1.6);
  const nSpots = Math.round(52 * activity(yr));
  const rot = yr * 9; // fast rotation for visibility (real: ~27 days)
  ctx.fillStyle = "rgba(40,18,6,0.85)";
  for (let i = 0; i < nSpots; i++) {
    const hemi = i % 2 === 0 ? 1 : -1;
    const lat = (30 - 24 * ph + SPOT_LAT[i]!) * (Math.PI / 180) * hemi;
    const lon = SPOT_LON[i]! + rot;
    const c = Math.cos(lon);
    if (c < 0.05) continue;
    const x = cx + R * Math.cos(lat) * Math.sin(lon);
    const y = cy - R * Math.sin(lat);
    ctx.beginPath();
    ctx.ellipse(x, y, 2.2 * s * c, 2.2 * s, 0, 0, TAU);
    ctx.fill();
  }
  // sunspot-number curve for two 11-year cycles
  const x0 = 18;
  const cw = w - 36;
  const y0 = h * 0.64;
  const chh = h * 0.2;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(x0 - 6, y0 - 8, cw + 12, chh + 30);
  ctx.strokeStyle = "rgba(227,164,69,0.95)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= 110; i++) {
    const t = (i / 110) * 22;
    const a = activity(t) * (0.82 + 0.18 * Math.sin(t * 0.7));
    const x = x0 + (t / 22) * cw;
    const y = y0 + chh - a * chh;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const mx = x0 + (yr / 22) * cw;
  ctx.strokeStyle = "rgba(255,255,255,0.7)";
  ctx.beginPath();
  ctx.moveTo(mx, y0 - 4);
  ctx.lineTo(mx, y0 + chh);
  ctx.stroke();
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(`year ${yr.toFixed(1)} · sunspots rise and fall about every 11 years`, x0, y0 + chh + 14);
  ctx.fillText("Spots start at mid-latitudes and drift toward the equator.", x0, h - 14);
}

// ------------------------------------------------------------------ Wolf-Rayet wind
function wolfrayet({ ctx, w, h, u }: PhenArgs) {
  const cx = w / 2;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const maxR = 52 * s;
  // dense radial wind
  for (let i = 0; i < N; i++) {
    const f = (u * (1.6 + RV[i]! * 1.4) + RS[i]!) % 1;
    const r = (4 + f * f * 50) * s;
    const a = RA[i]!;
    ctx.fillStyle = `rgba(150,195,255,${(1 - f) * 0.75})`;
    ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.8, 1.8);
  }
  // shells
  ctx.lineWidth = 1;
  for (let k = 0; k < 4; k++) {
    const f = (u * 1.3 + k * 0.25) % 1;
    ctx.strokeStyle = `rgba(150,195,255,${(1 - f) * 0.25})`;
    ctx.beginPath();
    ctx.arc(cx, cy, (4 + f * 50) * s, 0, TAU);
    ctx.stroke();
  }
  // pinwheel dust spiral from a binary (the colliding winds), rotating
  ctx.fillStyle = "rgba(255,170,100,0.8)";
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 70; i++) {
      const f = i / 70;
      const r = (6 + f * 46) * s;
      const a = arm * Math.PI + f * 7 - u * TAU * 2;
      ctx.globalAlpha = (1 - f) * 0.8;
      ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.2, 2.2);
    }
  }
  ctx.globalAlpha = 1;
  drawStarDisc(ctx, cx, cy, 3.6 * s, [175, 205, 255], 3.6);
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  cap(ctx, w, "blue: fast wind (~1,000+ km/s) · orange: dust from colliding winds in a binary", h - 14);
  void maxR;
}

// ------------------------------------------------------------------ X-ray binary
function xrb({ ctx, w, h, u }: PhenArgs) {
  const cx = w / 2;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const ang = u * TAU * 2;
  const bhx = cx - Math.cos(ang) * 11 * s;
  const bhy = cy - Math.sin(ang) * 5 * s;
  const stx = cx + Math.cos(ang) * 30 * s;
  const sty = cy + Math.sin(ang) * 14 * s;
  // supergiant, stretched toward the black hole
  ctx.save();
  ctx.translate(stx, sty);
  ctx.rotate(Math.atan2(bhy - sty, bhx - stx));
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 20 * s);
  g.addColorStop(0, "#f3f8ff");
  g.addColorStop(0.6, "#8fb4ff");
  g.addColorStop(1, "#3c5fb8");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21 * s, 17 * s, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // accretion stream
  ctx.fillStyle = "rgba(190,215,255,0.85)";
  for (let i = 0; i < 36; i++) {
    const f = (i / 36 + u * 5) % 1;
    const x = stx + (bhx - stx) * f;
    const y = sty + (bhy - sty) * f + Math.sin(f * 3.14) * 4 * s;
    ctx.fillRect(x, y, 1.8, 1.8);
  }
  // disc
  for (let k = 5; k >= 1; k--) {
    const t = k / 5;
    ctx.strokeStyle = `rgba(${255 - 90 * (1 - t)},${150 + 90 * (1 - t)},${110 + 140 * (1 - t)},${0.5})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(bhx, bhy, k * 3.2 * s, k * 1.1 * s, 0.3, 0, TAU);
    ctx.stroke();
  }
  // jets with slow flicker
  const flick = 0.55 + 0.35 * Math.sin(u * TAU * 7) * Math.sin(u * TAU * 3 + 1);
  const jg = ctx.createLinearGradient(bhx, bhy - 52 * s, bhx, bhy + 52 * s);
  jg.addColorStop(0, "rgba(160,200,255,0)");
  jg.addColorStop(0.45, `rgba(160,200,255,${0.5 * flick})`);
  jg.addColorStop(0.55, `rgba(160,200,255,${0.5 * flick})`);
  jg.addColorStop(1, "rgba(160,200,255,0)");
  ctx.fillStyle = jg;
  ctx.fillRect(bhx - 1.6 * s, bhy - 52 * s, 3.2 * s, 104 * s);
  glow(ctx, bhx, bhy, 12 * s, [255, 200, 150], 0.4 * flick);
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(bhx, bhy, 3 * s, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  cap(ctx, w, "Like Cygnus X-1: a ~21 solar-mass black hole and a ~40 solar-mass blue supergiant. Scale exaggerated.", h - 14);
}

// ------------------------------------------------------------------ black-hole merger ripples
function merger({ ctx, w, h, u }: PhenArgs) {
  const cx = w / 2;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const uc = 0.62; // merger time
  const tt = uc - u;
  const inspiral = u < uc;
  const f = inspiral ? 1 / Math.pow(Math.max(tt, 0.004) * 8, 3 / 8) : 4.2; // chirp
  const amp = inspiral ? clamp(0.22 / Math.pow(Math.max(tt, 0.004) * 8, 0.25), 0, 1.2) : 1.2 * Math.exp(-(u - uc) * 22);
  const phase = inspiral ? -Math.pow(Math.max(tt, 0) * 8, 5 / 8) * 55 : -0 + (u - uc) * 160;
  const sep = inspiral ? 18 * s * Math.pow(clamp(tt / uc, 0.02, 1), 0.28) : 0;
  // warped grid: circles displaced radially by the wave
  ctx.lineWidth = 1;
  for (let k = 1; k <= 11; k++) {
    const r0 = k * 6 * s;
    ctx.strokeStyle = `rgba(110,150,230,${0.5 - k * 0.03})`;
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * TAU;
      const wave = Math.sin(phase + (r0 / s) * 0.9 * -f * 0.5 + 2 * a) * amp * 2.4 * s * (1 + k * 0.05) / (1 + k * 0.28);
      const r = r0 + wave;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.82;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  const ang = inspiral ? phase * 0.9 * -1 : 0;
  if (inspiral) {
    for (const k of [0, 1]) {
      const a = ang + k * Math.PI;
      const x = cx + Math.cos(a) * sep;
      const y = cy + Math.sin(a) * sep * 0.82;
      glow(ctx, x, y, 8 * s, [255, 180, 120], 0.35);
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(x, y, (k ? 2.6 : 3.1) * s, 0, TAU);
      ctx.fill();
    }
  } else {
    const q = clamp((u - uc) / 0.05, 0, 1);
    glow(ctx, cx, cy, (6 + 14 * (1 - q)) * s, [255, 200, 150], 0.35 * (1 - q) + 0.1);
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2 * s, 0, TAU);
    ctx.fill();
  }
  // waveform strip
  const x0 = 14;
  const cw = w - 28;
  const y0 = bandY(h) + 8;
  const ch = 38;
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.fillRect(x0 - 4, y0 - 6, cw + 8, ch + 22);
  ctx.strokeStyle = "rgba(227,164,69,0.95)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const SMP = 200;
  for (let i = 0; i <= SMP; i++) {
    const x = i / SMP;
    const t2 = uc - x;
    let v: number;
    if (x < uc) {
      const tv = Math.max(t2, 0.004) * 8;
      v = clamp(0.22 / Math.pow(tv, 0.25), 0, 1.2) * Math.sin(-Math.pow(tv, 5 / 8) * 55);
    } else v = 1.2 * Math.exp(-(x - uc) * 22) * Math.sin((x - uc) * 160);
    const y = y0 + ch / 2 - v * (ch / 2.6);
    if (i === 0) ctx.moveTo(x0 + x * cw, y);
    else ctx.lineTo(x0 + x * cw, y);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath();
  ctx.moveTo(x0 + u * cw, y0 - 2);
  ctx.lineTo(x0 + u * cw, y0 + ch);
  ctx.stroke();
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText("strain: the chirp rises in pitch, then rings down", x0, y0 + ch + 12);
}

// ------------------------------------------------------------------ tidal disruption event (incremental test-particle integration)
const TP = 260;
const tx = new Float32Array(TP);
const ty = new Float32Array(TP);
const tvx = new Float32Array(TP);
const tvy = new Float32Array(TP);
const tdeLoop = mulberry(77);
const TOFF = new Float32Array(TP * 3);
for (let i = 0; i < TP * 3; i++) TOFF[i] = tdeLoop() - 0.5;

function tdeInit() {
  // Parabolic orbit around GM=1 with pericentre 0.12, starting at r0 = 1.5.
  const rp = 0.12;
  const r0 = 1.5;
  const p = 2 * rp;
  const cosNu = p / r0 - 1; // r = p/(1+cos nu)
  const nu = -Math.acos(clamp(cosNu, -1, 1)); // inbound
  const x = r0 * Math.cos(nu);
  const y = r0 * Math.sin(nu);
  const v = Math.sqrt(2 / r0);
  const L = Math.sqrt(p); // specific angular momentum for GM=1
  const vr = -Math.sqrt(Math.max(0, v * v - (L / r0) ** 2)); // inbound
  const vt = L / r0;
  const bx = (vr * x) / r0 + (vt * -y) / r0;
  const by = (vr * y) / r0 + (vt * x) / r0;
  const bl = Math.hypot(bx, by);
  for (let i = 0; i < TP; i++) {
    tx[i] = x + TOFF[i * 3]! * 0.1;
    ty[i] = y + TOFF[i * 3 + 1]! * 0.1;
    // Tides freeze a flat spread of specific energy into the debris: about half ends up bound, half unbound.
    // We give each test particle its energy up front (the star is drawn larger than real to make this readable).
    const eps = TOFF[i * 3 + 2]! * 2 * 0.75;
    const ri = Math.hypot(tx[i]!, ty[i]!);
    const sp = Math.sqrt(Math.max(0.05, 2 * (eps + 1 / ri)));
    tvx[i] = (bx / bl) * sp;
    tvy[i] = (by / bl) * sp;
  }
}
tdeInit();

function tde({ ctx, w, h, u, restart }: PhenArgs) {
  const cx = w * 0.46;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const scale = 19 * s; // px per sim unit
  // advance the simulation to phase u incrementally (a few steps per frame, so no allocation and no big jumps)
  const dtSim = 0.01;
  const target = u * 2.6; // sim time at this phase; free-fall to pericentre takes ~0.9, so it happens near u = 0.35
  const state = tde as unknown as { simT?: number };
  // The integrator overshoots `target` by up to one step, so only a real backward scrub (or a restart) resets it.
  if (restart || state.simT === undefined || target < state.simT - dtSim * 1.5) {
    tdeInit();
    state.simT = 0;
  }
  let steps = 0;
  while (state.simT! < target && steps++ < 80) {
    for (let i = 0; i < TP; i++) {
      const r2 = tx[i]! * tx[i]! + ty[i]! * ty[i]! + 0.0009;
      const inv = 1 / (r2 * Math.sqrt(r2));
      tvx[i] = tvx[i]! - tx[i]! * inv * dtSim;
      tvy[i] = tvy[i]! - ty[i]! * inv * dtSim;
      tx[i] = tx[i]! + tvx[i]! * dtSim;
      ty[i] = ty[i]! + tvy[i]! * dtSim;
    }
    state.simT! += dtSim;
  }
  // flare grows after the pericentre passage (u ~ 0.35)
  const flare = smoothstep(0.38, 0.52, u) * Math.pow(1 - clamp((u - 0.52) / 0.48, 0, 1) * 0.55, 1.2);
  glow(ctx, cx, cy, (10 + 40 * flare) * s, [255, 190, 130], 0.2 + 0.55 * flare);
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(cx, cy, 3.4 * s, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,180,120,0.55)";
  ctx.lineWidth = 1;
  ctx.stroke();
  for (let i = 0; i < TP; i++) {
    const x = cx + tx[i]! * scale;
    const y = cy + ty[i]! * scale;
    if (x < -10 || x > w + 10 || y < -10 || y > h) continue;
    const r2 = tx[i]! * tx[i]! + ty[i]! * ty[i]!;
    const hot = clamp(1 - Math.sqrt(r2) * 1.4, 0, 1);
    ctx.fillStyle = `rgba(${230 + 25 * hot},${200 + 40 * hot - 50 * (1 - hot)},${140 + 100 * hot},0.9)`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = "rgba(210,215,210,0.9)";
  ctx.font = "11px system-ui, sans-serif";
  cap(ctx, w, "A star on a near-parabolic orbit is stretched by tides, then half the debris falls in.", h - 76);
  curve(ctx, w, h, u, (x) => (x < 0.38 ? 0.03 : 0.03 + 0.97 * smoothstep(0.38, 0.52, x) * Math.pow(1 - clamp((x - 0.52) / 0.48, 0, 1) * 0.9, 1.4)), "flare: fast rise, ~t^(-5/3) decay");
}

// ------------------------------------------------------------------ hypernova / GRB jet
function grb({ ctx, w, h, u }: PhenArgs) {
  const cx = w * 0.4;
  const cy = h * 0.4;
  const s = Math.min(w, h * 0.8) / 100;
  const R = 26 * s;
  const uc = 0.3; // core collapse
  const sg = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, 2, cx, cy, R);
  sg.addColorStop(0, "#b8d4ff");
  sg.addColorStop(1, "#4a6fc7");
  const p = clamp((u - uc) / (1 - uc), 0, 1);
  const hot = u >= uc;
  // star
  ctx.fillStyle = sg;
  ctx.globalAlpha = hot ? clamp(1 - p * 1.8, 0.15, 1) : 1;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  // layered interior (onion)
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  for (let k = 1; k <= 3; k++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (R * k) / 4, 0, TAU);
    ctx.stroke();
  }
  if (!hot) {
    glow(ctx, cx, cy, R * 0.5, [255, 255, 255], 0.35 * (u / uc));
    ctx.fillStyle = "rgba(210,215,210,0.9)";
    ctx.font = "11px system-ui, sans-serif";
    cap(ctx, w, "a spinning massive star runs out of fuel", h - 76);
  } else {
    // jet: a narrow cone along the vertical axis. Opening angle exaggerated (~10 deg).
    const reach = Math.min(1, p * 2.2) * Math.max(w, h);
    const cone = 0.09;
    const flash = smoothstep(0.02, 0.12, p) * Math.exp(-p * 2.2);
    for (const dir of [-1, 1]) {
      const g = ctx.createLinearGradient(cx, cy, cx, cy + dir * reach);
      g.addColorStop(0, `rgba(190,215,255,${0.75 * flash + 0.1})`);
      g.addColorStop(1, "rgba(190,215,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - Math.tan(cone) * reach, cy + dir * reach);
      ctx.lineTo(cx + Math.tan(cone) * reach, cy + dir * reach);
      ctx.closePath();
      ctx.fill();
      // shocked head
      ctx.fillStyle = `rgba(255,230,190,${0.7 * (1 - p)})`;
      for (let i = 0; i < 40; i++) {
        const d = reach * (0.55 + 0.45 * RV[i]!);
        ctx.fillRect(cx + (RS[i]! - 0.5) * Math.tan(cone) * d * 1.6, cy + dir * d, 2, 2);
      }
    }
    // black hole + disc
    glow(ctx, cx, cy, 14 * s, [255, 200, 140], 0.5 * (1 - p * 0.5));
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.arc(cx, cy, 2.6 * s, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,190,130,0.7)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 8 * s, 2.2 * s, 0, 0, TAU);
    ctx.stroke();
    // exploding envelope (broad supernova)
    ctx.strokeStyle = `rgba(255,170,110,${0.5 * (1 - p)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, R + p * 30 * s, 0, TAU);
    ctx.stroke();
  }
  curve(ctx, w, h, u, (x) => (x < uc + 0.03 ? 0.02 : 0.02 + 0.98 * (0.5 + 0.5 * Math.sin(x * 90)) * Math.exp(-(x - uc - 0.03) * 6) * smoothstep(uc + 0.03, uc + 0.06, x)), "gamma rays: spiky, over seconds to minutes");
}

const TABLE: Record<PhenomenonId, (a: PhenArgs) => void> = { nova, kilonova, pulsar, magnetar, flare, cycle, wolfrayet, xrb, merger, tde, grb };

export function drawPhenomenon(id: PhenomenonId, a: PhenArgs) {
  TABLE[id](a);
}
