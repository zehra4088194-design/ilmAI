// Vector canvas views for the launch scene. Pure drawing: no React. Avoids per-frame allocation (cached gradients, preallocated stars).
import type { Session } from "@/modules/launch/session";
import { fmtClock, TRAIL_N } from "@/modules/launch/session";
import type { Flight } from "@/modules/launch/sim";
import type { VehicleSpec } from "@/modules/launch/vehicles";
import { R_EARTH } from "@/modules/launch/physics";

export type ViewId = "pad" | "track" | "onboard" | "cutaway" | "booster" | "control";
export const VIEWS: { id: ViewId; label: string }[] = [
  { id: "pad", label: "Pad cam" }, { id: "track", label: "Tracking" }, { id: "onboard", label: "Onboard" },
  { id: "cutaway", label: "Cutaway" }, { id: "booster", label: "Booster" }, { id: "control", label: "Mission control" },
];

const STARS = (() => {
  const a = new Float32Array(240);
  let s = 12345;
  for (let i = 0; i < a.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; a[i] = s / 4294967296; }
  return a;
})();
const gradCache = new Map<string, CanvasGradient>();
function sky(ctx: CanvasRenderingContext2D, w: number, h: number, altM: number) {
  const k = Math.min(1, altM / 90000);
  const bucket = Math.round(k * 48);
  const key = `${Math.round(h)}:${bucket}`;
  let g = gradCache.get(key);
  if (!g) {
    const kk = bucket / 48;
    const mix = (a: number, b: number) => Math.round(a + (b - a) * kk);
    g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgb(${mix(70, 2)},${mix(130, 4)},${mix(215, 14)})`);
    g.addColorStop(1, `rgb(${mix(170, 8)},${mix(205, 14)},${mix(240, 32)})`);
    if (gradCache.size > 400) gradCache.clear();
    gradCache.set(key, g);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (altM > 30000) {
    const a = Math.min(1, (altM - 30000) / 50000);
    ctx.fillStyle = `rgba(255,255,255,${a * 0.85})`;
    for (let i = 0; i < STARS.length; i += 2) ctx.fillRect(STARS[i] * w, STARS[i + 1] * h * 0.9, 1.4, 1.4);
  }
}

const LAUNCH_COL = "#e8edf2";
function rocketRatios(spec: VehicleSpec) {
  const wr = Math.min(0.14, Math.max(0.06, spec.diameter / spec.height));
  return wr;
}

/** Draw the rocket with its base centred at (0,0), pointing up (-y). Caller applies translate/rotate. */
export function drawRocket(ctx: CanvasRenderingContext2D, spec: VehicleSpec, f: Flight, hPx: number, time: number, flame: boolean, reduced: boolean) {
  const wPx = hPx * rocketRatios(spec);
  const stages = spec.stages;
  let total = 0;
  for (let i = f.stage; i < stages.length; i++) total += stages[i].dry + stages[i].prop;
  total += 1;
  const capH = hPx * 0.1; // payload fairing / capsule
  const bodyH = hPx - capH;
  // boosters
  const s0 = stages[0];
  if (s0.boosters && f.bOn) {
    const n = Math.min(4, s0.boosters.count);
    const bw = wPx * 0.55, bh = bodyH * 0.55;
    ctx.fillStyle = "#f4f4f0"; ctx.strokeStyle = "#6a727a"; ctx.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const off = (wPx / 2 + bw / 2) * side * (n > 2 && i > 1 ? 0.5 : 1);
      ctx.fillRect(off - bw / 2, -bh, bw, bh); ctx.strokeRect(off - bw / 2, -bh, bw, bh);
      ctx.beginPath(); ctx.moveTo(off - bw / 2, -bh); ctx.lineTo(off, -bh - bw); ctx.lineTo(off + bw / 2, -bh); ctx.fill();
      if (flame && f.thrust > 0) {
        const fl = bh * 0.7 * (0.85 + (reduced ? 0 : 0.15 * Math.sin(time * 40 + i)));
        ctx.fillStyle = "rgba(255,170,60,.9)"; ctx.beginPath(); ctx.moveTo(off - bw / 2, 0); ctx.lineTo(off, fl); ctx.lineTo(off + bw / 2, 0); ctx.fill(); ctx.fillStyle = "#f4f4f0";
      }
    }
  }
  // stages
  let y = 0;
  for (let i = f.stage; i < stages.length; i++) {
    const st = stages[i];
    const hh = ((st.dry + st.prop) / total) * bodyH;
    ctx.fillStyle = i % 2 === 0 ? LAUNCH_COL : "#cfd6dc";
    ctx.fillRect(-wPx / 2, y - hh, wPx, hh);
    ctx.strokeStyle = "#69727b"; ctx.lineWidth = 1; ctx.strokeRect(-wPx / 2, y - hh, wPx, hh);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(-wPx / 2 + wPx * 0.78, y - hh, wPx * 0.22, hh);
    y -= hh;
  }
  // nose
  ctx.fillStyle = "#d7dde2";
  ctx.beginPath(); ctx.moveTo(-wPx / 2, y); ctx.lineTo(-wPx / 2, y - capH * 0.45);
  ctx.quadraticCurveTo(-wPx / 2, y - capH, 0, y - capH); ctx.quadraticCurveTo(wPx / 2, y - capH, wPx / 2, y - capH * 0.45); ctx.lineTo(wPx / 2, y); ctx.closePath(); ctx.fill();
  if (!f.fairingOn) { ctx.strokeStyle = "#e3a445"; ctx.beginPath(); ctx.moveTo(-wPx / 2, y); ctx.lineTo(wPx / 2, y); ctx.stroke(); }
  // flame
  if (flame && f.thrust > 0) {
    const frac = Math.min(1.2, f.thrust / (stages[f.stage].thrustVac + 1));
    const flicker = reduced ? 1 : 0.88 + 0.12 * Math.sin(time * 37);
    const fl = hPx * (0.12 + 0.35 * frac) * flicker * (f.alt > 60000 ? 1.6 : 1);
    const fw = wPx * (f.alt > 60000 ? 1.5 : 0.9);
    ctx.fillStyle = "rgba(255,150,40,.85)";
    ctx.beginPath(); ctx.moveTo(-fw / 2, 0); ctx.lineTo(0, fl); ctx.lineTo(fw / 2, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,240,200,.95)";
    ctx.beginPath(); ctx.moveTo(-fw / 4, 0); ctx.lineTo(0, fl * 0.55); ctx.lineTo(fw / 4, 0); ctx.closePath(); ctx.fill();
  }
}

function groundBand(ctx: CanvasRenderingContext2D, w: number, y: number, h: number, color: string) {
  ctx.fillStyle = color; ctx.fillRect(0, y, w, h - y);
}

/* ------------------------------------------------------------ pad cam ------------------------------------------------------------ */
export function drawPad(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, time: number, reduced: boolean) {
  const f = s.flight;
  const alt = s.mode === "prelaunch" ? 0 : f.alt;
  sky(ctx, w, h, Math.min(alt * 0.6, 30000));
  const gy = h * 0.86;
  groundBand(ctx, w, gy, h, "#27331f");
  ctx.fillStyle = "#3a3f44"; ctx.fillRect(w * 0.3, gy - 6, w * 0.4, 8);
  // camera: fixed on the pad, rocket rises out of the frame; zoom out as it climbs
  const spec = s.spec;
  const zoom = Math.max(0.12, 1 / (1 + alt / 150));
  const hPx = Math.min(h * 0.62, spec.height * 4.2) * zoom;
  const cx = w * 0.5, base = gy - Math.min(alt * (h * 0.0035) * zoom * 0.6, h * 1.4);
  ctx.save();
  // service tower (static)
  ctx.strokeStyle = "#8a6a4a"; ctx.lineWidth = 2;
  const tx = w * 0.3, tH = Math.min(h * 0.62, spec.height * 4.2) * 1.05;
  ctx.strokeRect(tx - 10, gy - tH, 20, tH);
  for (let y = gy - tH; y < gy; y += 14) { ctx.beginPath(); ctx.moveTo(tx - 10, y); ctx.lineTo(tx + 10, y + 14); ctx.stroke(); }
  // lightning masts
  ctx.beginPath(); ctx.moveTo(w * 0.78, gy); ctx.lineTo(w * 0.78, gy - h * 0.5); ctx.stroke();
  ctx.translate(cx, base);
  const thrusting = s.mode !== "prelaunch" && f.thrust > 0;
  drawRocket(ctx, spec, f, hPx, time, thrusting, reduced);
  ctx.restore();
  // exhaust / steam cloud on the pad
  if (s.mode !== "prelaunch" && f.t > -4 && alt < 400) {
    const k = Math.min(1, (f.t + 4) / 8);
    ctx.fillStyle = `rgba(235,235,235,${0.55 * (1 - Math.min(1, alt / 400))})`;
    for (let i = 0; i < 9; i++) {
      const dx = (i - 4) * w * 0.045 * (0.6 + k);
      ctx.beginPath(); ctx.arc(cx + dx, gy - 4 - (i % 3) * 6, w * 0.04 * (0.7 + k * 1.2), 0, 6.283); ctx.fill();
    }
  }
  if (!reduced && s.mode === "ascent" && f.t > 0 && f.t < 12) { ctx.translate(0, 0); }
}

/* ------------------------------------------------------------ tracking cam ------------------------------------------------------------ */
export function drawTrack(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, time: number, reduced: boolean) {
  const f = s.flight;
  const alt = f.alt;
  sky(ctx, w, h, alt);
  const km = alt / 1000;
  // Earth limb
  const limb = h * (km < 3 ? 0.92 + (km / 3) * 0.1 : Math.min(1.35, 1.02 - 0.0) + 0);
  const lim = km < 2 ? h * (0.9 + km * 0.06) : km < 120 ? h * (1.02 - Math.min(0.2, (km - 2) / 118 * 0.2) + 0) : h * 0.82;
  void limb;
  const Rpx = Math.max(w * 0.9, w * (3.2 - Math.min(2.3, km / 60)));
  if (km < 2) groundBand(ctx, w, lim, h, "#27331f");
  else {
    ctx.fillStyle = "#16406e";
    ctx.beginPath(); ctx.arc(w / 2, lim + Rpx, Rpx, 0, 6.283); ctx.fill();
    ctx.strokeStyle = `rgba(120,190,255,${km > 100 ? 0.9 : 0.5})`; ctx.lineWidth = km > 100 ? 3 : 1.5;
    ctx.beginPath(); ctx.arc(w / 2, lim + Rpx, Rpx, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  // parallax ticks (downrange motion)
  const dr = f.th * R_EARTH;
  ctx.fillStyle = "rgba(255,255,255,.12)";
  const sp = 80;
  const off = ((dr / (20 + km * 8)) % sp + sp) % sp;
  for (let x = -off; x < w; x += sp) ctx.fillRect(x, lim - 3, 2, 3);
  // trail of altitude vs downrange from history
  const hs = s.hist;
  if (hs.n > 2) {
    ctx.strokeStyle = "rgba(255,200,120,.6)"; ctx.lineWidth = 1.5; ctx.beginPath();
    const maxA = Math.max(5, f.alt / 1000, 1);
    for (let i = 0; i < hs.n; i += 2) {
      const x = w * 0.15 + (hs.t[i] / Math.max(60, f.t)) * w * 0.55;
      const y = h * 0.88 - (hs.alt[i] / maxA) * h * 0.7;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // rocket
  const hPx = Math.max(34, Math.min(h * 0.34, s.spec.height * 2.2));
  ctx.save();
  ctx.translate(w * 0.62, h * 0.55);
  const tilt = ((90 - Math.min(90, Math.max(0, f.fpa))) * Math.PI) / 180 * (f.alt > 100 ? 1 : 0);
  ctx.rotate(tilt);
  const shake = reduced || f.alt > 20000 ? 0 : Math.min(1.5, f.q / 20000) * 1.2;
  if (shake) ctx.translate(Math.sin(time * 90) * shake, Math.cos(time * 77) * shake);
  drawRocket(ctx, s.spec, f, hPx, time, f.thrust > 0, reduced);
  ctx.restore();
  // separated stage
  if (s.sepT >= 0 && f.t - s.sepT < 60 && f.stage > 0) {
    const k = f.t - s.sepT;
    ctx.save(); ctx.translate(w * 0.62 - k * 2.5, h * 0.55 + 20 + k * k * 0.9);
    ctx.rotate(0.3 + k * 0.05); ctx.fillStyle = "#b9c0c6"; ctx.fillRect(-4, -hPx * 0.3, 8, hPx * 0.3); ctx.restore();
  }
}

/* ------------------------------------------------------------ onboard ------------------------------------------------------------ */
export function drawOnboard(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, time: number, reduced: boolean) {
  const f = s.flight;
  sky(ctx, w, h, f.alt);
  const pitch = s.mode === "prelaunch" ? 90 : Math.max(0, Math.min(90, f.fpa));
  // looking along the axis: horizon shifts down as the vehicle pitches over, and tilts by a roll angle for the roll programme
  const roll = f.liftoffT >= 0 && f.t - f.liftoffT < 20 ? Math.sin(Math.min(1, (f.t - f.liftoffT) / 18) * Math.PI) * 0.5 : 0;
  const horizonY = h * (0.5 + (pitch / 90) * 0.9);
  ctx.save();
  ctx.translate(w / 2, h / 2); ctx.rotate(roll); ctx.translate(-w / 2, -h / 2);
  const km = f.alt / 1000;
  ctx.fillStyle = km < 100 ? "#2a4a2c" : "#16406e";
  ctx.beginPath();
  const Rpx = w * (1.4 + Math.max(0, 3 - km / 40));
  ctx.arc(w / 2, horizonY + Rpx, Rpx, 0, 6.283); ctx.fill();
  ctx.strokeStyle = "rgba(160,210,255,.7)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w / 2, horizonY + Rpx, Rpx, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  ctx.restore();
  // fairing / cabin frame with vibration
  const sh = reduced ? 0 : Math.min(2, (f.q / 30000 + f.gForce * 0.1)) * (f.thrust > 0 ? 1 : 0);
  ctx.save(); if (sh) ctx.translate(Math.sin(time * 80) * sh, Math.cos(time * 63) * sh);
  ctx.strokeStyle = "rgba(10,12,16,.92)"; ctx.lineWidth = Math.min(w, h) * 0.2;
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w * 0.62, h * 0.68, 0, 0, 6.283); ctx.stroke();
  ctx.restore();
  // HUD
  ctx.strokeStyle = "rgba(120,255,160,.8)"; ctx.fillStyle = "rgba(120,255,160,.9)"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(w / 2 - 14, h / 2); ctx.lineTo(w / 2 - 4, h / 2); ctx.moveTo(w / 2 + 4, h / 2); ctx.lineTo(w / 2 + 14, h / 2); ctx.moveTo(w / 2, h / 2 - 14); ctx.lineTo(w / 2, h / 2 - 4); ctx.stroke();
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillText(`ALT ${(f.alt / 1000).toFixed(1)} km`, 14, h * 0.34);
  ctx.fillText(`V ${(f.speed).toFixed(0)} m/s`, 14, h * 0.34 + 15);
  ctx.fillText(`${f.gForce.toFixed(1)} g`, w - 70, h * 0.34);
  ctx.fillText(`PITCH ${pitch.toFixed(0)}°`, w - 90, h * 0.34 + 15);
}

/* ------------------------------------------------------------ cutaway ------------------------------------------------------------ */
export function drawCutaway(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, _time: number) {
  const f = s.flight, spec = s.spec;
  ctx.fillStyle = "#0b0f13"; ctx.fillRect(0, 0, w, h);
  const H = h * 0.86, cx = w * 0.4, base = h * 0.94;
  const wPx = Math.min(w * 0.22, H * 0.2);
  const stages = spec.stages;
  let total = 0;
  for (const st of stages) total += st.dry + st.prop;
  total += 1;
  const bodyH = H * 0.88;
  let y = base;
  ctx.font = "11px ui-sans-serif, system-ui";
  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    const hh = ((st.dry + st.prop) / total) * bodyH;
    const gone = i < f.stage;
    ctx.strokeStyle = gone ? "#333" : "#8b97a0"; ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - wPx / 2, y - hh, wPx, hh);
    const frac = gone ? 0 : i === f.stage ? Math.max(0, f.prop / st.prop) : 1;
    const tankH = hh * 0.78;
    ctx.fillStyle = gone ? "#222" : "#3a6ea5";
    ctx.fillRect(cx - wPx / 2 + 3, y - hh + 3 + tankH * (1 - frac) * 0.5 + 0, wPx - 6, tankH * frac * 0.5);
    ctx.fillStyle = gone ? "#222" : "#c26a3a";
    ctx.fillRect(cx - wPx / 2 + 3, y - 3 - hh * 0.5 + (hh * 0.5 - 6) * (1 - frac), wPx - 6, (hh * 0.5 - 6) * frac);
    ctx.fillStyle = "#cfd6dc";
    ctx.fillText(`${st.name}${gone ? " (separated)" : ""}`, cx + wPx / 2 + 12, y - hh / 2 - 6);
    ctx.fillStyle = "#8d948c";
    ctx.fillText(`${st.propellant} · ${(frac * 100).toFixed(0)}% propellant`, cx + wPx / 2 + 12, y - hh / 2 + 8);
    ctx.fillText(`${st.engines}`, cx + wPx / 2 + 12, y - hh / 2 + 22);
    // engines
    if (!gone) { ctx.fillStyle = "#555"; ctx.beginPath(); ctx.moveTo(cx - wPx * 0.3, y); ctx.lineTo(cx - wPx * 0.4, y + 14); ctx.lineTo(cx + wPx * 0.4, y + 14); ctx.lineTo(cx + wPx * 0.3, y); ctx.fill(); }
    y -= hh;
  }
  // payload
  ctx.fillStyle = "#e3a445"; ctx.beginPath(); ctx.moveTo(cx - wPx / 2, y); ctx.quadraticCurveTo(cx - wPx / 2, y - H * 0.1, cx, y - H * 0.1); ctx.quadraticCurveTo(cx + wPx / 2, y - H * 0.1, cx + wPx / 2, y); ctx.closePath(); ctx.globalAlpha = 0.5; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = "#cfd6dc"; ctx.fillText(`${spec.payloadLabel}: ${(f.opt.payload / 1000).toFixed(1)} t`, cx + wPx / 2 + 12, y - 6);
  if (f.fairingOn) ctx.fillText(`${spec.fairingLabel}`, cx + wPx / 2 + 12, y - 20);
  ctx.fillStyle = "#3a6ea5"; ctx.fillRect(w - 80, 12, 10, 10); ctx.fillStyle = "#cfd6dc"; ctx.fillText("oxidiser", w - 64, 21);
  ctx.fillStyle = "#c26a3a"; ctx.fillRect(w - 80, 28, 10, 10); ctx.fillStyle = "#cfd6dc"; ctx.fillText("fuel", w - 64, 37);
  ctx.fillStyle = "#8d948c"; ctx.fillText("schematic: proportions follow stage masses", 12, h - 8);
}

/* ------------------------------------------------------------ booster cam ------------------------------------------------------------ */
export function drawBooster(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, time: number, reduced: boolean) {
  const b = s.booster;
  ctx.fillStyle = "#0b0f13"; ctx.fillRect(0, 0, w, h);
  if (!b) {
    ctx.fillStyle = "#8d948c"; ctx.font = "13px ui-sans-serif, system-ui"; ctx.textAlign = "center";
    ctx.fillText(s.spec.recovery ? "The booster appears here after stage separation." : "This vehicle is expendable: there is no booster to recover.", w / 2, h / 2);
    ctx.textAlign = "start"; return;
  }
  const altMax = 140000;
  const gy = h * 0.88;
  // altitude ruler; booster x relative to target
  const pxAlt = (a: number) => gy - (Math.sqrt(Math.max(0, a) / altMax)) * (gy - 16);
  const dx = b.x - b.xT;
  const range = Math.max(20000, Math.abs(b.xT) * 1.2);
  const px = (x: number) => w * 0.5 + (x - b.xT) / range * w * 0.42 * 2;
  ctx.fillStyle = "#1a2a1c"; ctx.fillRect(0, gy, w, h - gy);
  // target
  ctx.fillStyle = b.mode === "ship" ? "#3a4a5a" : "#4a4f55"; ctx.fillRect(w / 2 - 22, gy - 3, 44, 5);
  ctx.fillStyle = "#e3a445"; ctx.font = "10px ui-sans-serif"; ctx.fillText(b.mode === "ship" ? "drone ship" : b.mode === "catch" ? "tower arms" : "landing pad", w / 2 - 28, gy + 14);
  // trail
  ctx.strokeStyle = "rgba(255,200,120,.5)"; ctx.lineWidth = 1.2; ctx.beginPath();
  for (let i = 0; i < s.trailN; i++) { const x = px(s.trail[i * 2]), y = pxAlt(s.trail[i * 2 + 1]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
  ctx.stroke();
  // booster zoomed when low
  const bx = px(b.x), by = pxAlt(b.y);
  const near = b.y < 2500;
  const sc = near ? 1 + (1 - b.y / 2500) * 2.2 : 1;
  const bh = 26 * sc, bw = 5 * sc;
  ctx.save(); ctx.translate(Math.max(10, Math.min(w - 10, near ? w / 2 + dx * 0.2 : bx)), near ? gy - 8 - (b.y / 2500) * (h * 0.55) : by);
  ctx.rotate((90 - b.ang) * Math.PI / 180 * -1 + 0);
  ctx.fillStyle = "#e8edf2"; ctx.fillRect(-bw / 2, -bh, bw, bh);
  if (b.finsOut) { ctx.fillStyle = "#cfd6dc"; ctx.fillRect(-bw, -bh - 1, bw * 2, 2.5); }
  if (b.thrust > 0) { const fl = bh * 0.7 * (reduced ? 1 : 0.9 + 0.1 * Math.sin(time * 40)); ctx.fillStyle = "rgba(255,170,60,.9)"; ctx.beginPath(); ctx.moveTo(-bw / 2, 0); ctx.lineTo(0, fl); ctx.lineTo(bw / 2, 0); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = "#cfd6dc"; ctx.font = "11px ui-monospace, monospace";
  ctx.fillText(`${b.phase}  alt ${(b.y / 1000).toFixed(1)} km  v ${Math.hypot(b.vx, b.vy).toFixed(0)} m/s  prop ${(b.prop / 1000).toFixed(1)} t`, 10, 66);
  ctx.fillText(`distance to target ${(dx / 1000).toFixed(1)} km`, 10, 81);
  if (b.result) { ctx.fillStyle = b.result.ok ? "#6fe39a" : "#ff7a6a"; ctx.fillText(b.result.reason.slice(0, 46), 10, 96); }
  void TRAIL_N;
}

/* ------------------------------------------------------------ mission control ------------------------------------------------------------ */
export function drawControl(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, time: number) {
  const f = s.flight;
  ctx.fillStyle = "#07090c"; ctx.fillRect(0, 0, w, h);
  // main screen: ground track / profile
  const mx = 10, my = 10, mw = w - 20, mh = h * 0.5;
  ctx.fillStyle = "#0d1a24"; ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = "#1f3a4a"; ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(mx + (mw * i) / 8, my); ctx.lineTo(mx + (mw * i) / 8, my + mh); ctx.stroke(); }
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(mx, my + (mh * i) / 4); ctx.lineTo(mx + mw, my + (mh * i) / 4); ctx.stroke(); }
  const hs = s.hist;
  ctx.strokeStyle = "#6fe39a"; ctx.lineWidth = 2; ctx.beginPath();
  const tMax = Math.max(120, f.t);
  for (let i = 0; i < hs.n; i++) {
    const x = mx + (hs.t[i] / tMax) * mw;
    const y = my + mh - Math.min(1, hs.alt[i] / Math.max(100, f.alt / 1000 * 1.1)) * mh * 0.92;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#9fb3c0"; ctx.font = "10px ui-monospace, monospace"; ctx.textAlign = "right"; ctx.fillText("ALTITUDE vs TIME", mx + mw - 6, my + 12); ctx.textAlign = "start";
  // consoles
  const labels = ["FLIGHT", "PROP", "GNC", "RANGE", "RECOV", "COMM", "WEATHER", "PAYLOAD"];
  const cw = (w - 20) / 4, ch = (h - mh - 40) / 2;
  const prop = f.propFrac, alertOn = s.alertT != null;
  for (let i = 0; i < 8; i++) {
    const x = 10 + (i % 4) * cw, y = mh + 24 + Math.floor(i / 4) * (ch + 6);
    ctx.fillStyle = "#11171d"; ctx.fillRect(x + 2, y, cw - 4, ch);
    ctx.strokeStyle = "#26323c"; ctx.strokeRect(x + 2, y, cw - 4, ch);
    const bad = (i === 1 && prop < 0.05 && f.t > 5) || (i === 2 && alertOn) || (i === 4 && !!s.booster?.result && !s.booster.result.ok);
    const lamp = bad ? "#ff6a5a" : s.mode === "prelaunch" ? (i < s.pollN ? "#6fe39a" : "#e3a445") : "#6fe39a";
    ctx.fillStyle = lamp; ctx.beginPath(); ctx.arc(x + 12, y + 12, 4 + (bad && Math.sin(time * 8) > 0 ? 1.5 : 0), 0, 6.283); ctx.fill();
    ctx.fillStyle = "#cfd6dc"; ctx.font = "10px ui-sans-serif, system-ui"; ctx.fillText(labels[i], x + 22, y + 15);
    ctx.fillStyle = "#6a7a86"; ctx.font = "9px ui-monospace, monospace";
    const rows = i === 0 ? [fmtClock(s.mode === "prelaunch" ? s.clock : f.t), `stage ${f.stage + 1}`] : i === 1 ? [`prop ${(prop * 100).toFixed(0)}%`, `thr ${(f.throttle * 100).toFixed(0)}%`] : i === 2 ? [`pitch ${f.fpa.toFixed(0)}°`, `q ${(f.q / 1000).toFixed(1)} kPa`] : i === 3 ? [`alt ${(f.alt / 1000).toFixed(0)} km`, "corridor OK"] : i === 4 ? [s.booster ? s.booster.phase : "n/a", s.booster ? `${(s.booster.y / 1000).toFixed(0)} km` : ""] : i === 5 ? [f.alt > 80000 ? "TDRS/ground" : "ground", "nominal"] : i === 6 ? ["winds OK", "no lightning"] : [`${(f.opt.payload / 1000).toFixed(1)} t`, f.fairingOn ? "fairing on" : "exposed"];
    ctx.fillText(rows[0], x + 8, y + 32); ctx.fillText(rows[1], x + 8, y + 44);
  }
}

/* ------------------------------------------------------------ return phase (capsule / glide) ------------------------------------------------------------ */
export function drawReturn(ctx: CanvasRenderingContext2D, w: number, h: number, s: Session, time: number, reduced: boolean) {
  const c = s.capsule, g = s.glide;
  const glide = !!g && s.mode === "glide";
  const alt = glide ? g!.alt : c ? c.alt : 0;
  sky(ctx, w, h, alt);
  const km = alt / 1000;
  if (km < 2) groundBand(ctx, w, h * (0.96 - 0.1 * (1 - km / 2)), h, c && c.spec.landing === "ocean" ? "#1a4a7a" : "#3a4a28");
  else {
    const Rpx = Math.max(w * 0.9, w * (3.2 - Math.min(2.3, km / 60)));
    ctx.fillStyle = "#16406e"; ctx.beginPath(); ctx.arc(w / 2, h * 0.9 + Rpx, Rpx, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "rgba(120,190,255,.6)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w / 2, h * 0.9 + Rpx, Rpx, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
  const flux = glide ? g!.heatFlux : c ? c.heatFlux : 0;
  const glow = Math.min(1, flux / 1.5e6);
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  const sway = reduced ? 0 : Math.sin(time * 1.3) * (c && (c.drogueOn || c.mainOn) ? 0.08 : 0.02);
  if (glide) {
    ctx.rotate(-(g!.aoa * Math.PI) / 180 * 0.5 + 0.1);
    if (glow > 0.02) { ctx.fillStyle = `rgba(255,140,60,${0.55 * glow + 0.1})`; ctx.beginPath(); ctx.ellipse(-10, 14, 70 + 40 * glow, 22, 0, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = "#e8edf2"; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(60, -6); ctx.quadraticCurveTo(90, 0, 60, 6); ctx.lineTo(-70, 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2a2f35"; ctx.beginPath(); ctx.moveTo(-60, 8); ctx.lineTo(60, 6); ctx.lineTo(60, 10); ctx.lineTo(-60, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#cfd6dc"; ctx.beginPath(); ctx.moveTo(-70, 0); ctx.lineTo(-95, -30); ctx.lineTo(-60, -2); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-40, 4); ctx.lineTo(10, 4); ctx.lineTo(-20, 40); ctx.closePath(); ctx.fill();
  } else if (c) {
    ctx.rotate(sway);
    const sc = Math.min(1.6, 0.8 + c.spec.diameter / 5);
    if (c.mainOn || c.drogueOn) {
      const big = c.mainOn;
      const cw = (big ? 90 : 26) * sc * Math.min(1, (c.chute > 0 ? 1 : 0)), ch = big ? 55 : 16;
      ctx.strokeStyle = "rgba(230,230,230,.7)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-8, -18); ctx.lineTo(-cw * 0.7, -(big ? 95 : 70)); ctx.moveTo(8, -18); ctx.lineTo(cw * 0.7, -(big ? 95 : 70)); ctx.stroke();
      ctx.fillStyle = big ? "#ff9a4a" : "#f4f4f0";
      ctx.beginPath(); ctx.ellipse(0, -(big ? 95 : 70), cw, ch, 0, Math.PI, 0); ctx.fill();
    }
    if (c.phase === "escape-burn") {
      const fl = 50 * (reduced ? 1 : 0.85 + 0.15 * Math.sin(time * 50));
      ctx.fillStyle = "rgba(255,170,60,.9)"; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(0, fl + 20); ctx.lineTo(8, 0); ctx.fill();
    }
    if (glow > 0.02) { ctx.fillStyle = `rgba(255,150,70,${0.25 + 0.6 * glow})`; ctx.beginPath(); ctx.ellipse(0, 34 * sc, 36 * sc, (16 + 40 * glow) * sc, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = `rgba(255,230,170,${0.4 * glow})`; ctx.beginPath(); ctx.ellipse(0, 30 * sc, 24 * sc, 12 * sc * (1 + glow), 0, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = "#cfd6dc"; ctx.beginPath(); ctx.moveTo(-9 * sc, -16 * sc); ctx.lineTo(9 * sc, -16 * sc); ctx.lineTo(18 * sc, 18 * sc); ctx.lineTo(-18 * sc, 18 * sc); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#3a2a22"; ctx.beginPath(); ctx.ellipse(0, 19 * sc, 19 * sc, 5 * sc, 0, 0, 6.283); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#cfd6dc"; ctx.font = "11px ui-monospace, monospace";
  const sp = glide ? g!.speed : c ? c.speed : 0;
  const gl = glide ? g!.gLoad : c ? c.gLoad : 0;
  ctx.fillText(`${glide ? g!.phase : c ? c.phase : ""}   alt ${km.toFixed(1)} km   v ${sp.toFixed(0)} m/s   ${gl.toFixed(1)} g`, 10, h - 28);
  const bo = glide ? g!.blackout : !!c?.blackout;
  if (bo) { ctx.fillStyle = "#ff8a6a"; ctx.fillText("PLASMA BLACKOUT: radio signal lost", 10, h - 12); }
}
