import { useEffect, useMemo, useRef, useState } from "react";
import { E, OL, SEC_PER_GYR, SEC_PER_YR, ageNowSec, fmtTime, lnScaleFactor, log10ObservableRegionMetres, pow10, scaleFactor, scaleFactorNoLambda, temperatureK } from "@/modules/cosmos/cosmology";
import { EPOCHS, epochAt } from "@/modules/cosmos/data";
import { genWeb } from "@/modules/cosmos/web";
import { rng } from "@/modules/cosmos/rng";
import { completeMission } from "@/modules/cosmos/missions";
import { Badge, Btn, CodexBlock, LadderPanel, MissionsPanel, missionCount, st, useCanvasLoop, useReducedMotion, v, type DrawFn } from "./ui";
import { report } from "@/modules/campaign/events";
import { useMissionVersion } from "@/modules/cosmos/missions";

const TAU = Math.PI * 2;
const LT_MIN = -44;
const LT_MAX = 108;
const FONT = "12px Outfit, system-ui, sans-serif";
const sm = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lg = (yr: number) => Math.log10(yr * SEC_PER_YR);

// ---- precomputed scenery ----
const N_GAL = 1400;
const LG_N = 8;
type Scenery = {
  gx: Float32Array; gy: Float32Array; gw: Float32Array; gr: Float32Array; rank: Float32Array; jx: Float32Array; jy: Float32Array;
  nodes: { x: number; y: number; m: number }[]; edges: [number, number][];
  plasma: Float32Array; // x,y,phase,type per particle
  cmb: Float32Array; // x,y,r,amp
  chartL: Float32Array; chartE: Float32Array;
};
let SC: Scenery | null = null;
function scenery(): Scenery {
  if (SC) return SC;
  const web = genWeb(11, N_GAL, 22);
  const r = rng(404);
  const n = N_GAL + LG_N;
  const gx = new Float32Array(n), gy = new Float32Array(n), gw = new Float32Array(n), gr = new Float32Array(n), rank = new Float32Array(n), jx = new Float32Array(n), jy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (i < N_GAL) { gx[i] = web.x[i]; gy[i] = web.y[i]; gw[i] = web.w[i]; } else { gx[i] = r.gauss() * 0.012; gy[i] = r.gauss() * 0.012; gw[i] = 0.9; }
    gr[i] = Math.hypot(gx[i], gy[i]);
    rank[i] = i >= N_GAL ? 0.02 : Math.min(1, Math.max(0, 1 - gw[i] * 0.75 + r.next() * 0.25));
    jx[i] = r.next() * 2 - 1;
    jy[i] = r.next() * 2 - 1;
  }
  const plasma = new Float32Array(520 * 4);
  for (let i = 0; i < 520; i++) {
    plasma[i * 4] = r.next() * 2 - 1;
    plasma[i * 4 + 1] = r.next() * 2 - 1;
    plasma[i * 4 + 2] = r.next() * TAU;
    plasma[i * 4 + 3] = Math.floor(r.next() * 3);
  }
  const cmb = new Float32Array(200 * 4);
  for (let i = 0; i < 200; i++) {
    const th = r.next() * TAU, rad = Math.sqrt(r.next());
    cmb[i * 4] = Math.cos(th) * rad;
    cmb[i * 4 + 1] = Math.sin(th) * rad * 0.5;
    cmb[i * 4 + 2] = 0.02 + r.next() * 0.07;
    cmb[i * 4 + 3] = r.gauss();
  }
  const K = 60;
  const chartL = new Float32Array(K), chartE = new Float32Array(K);
  for (let i = 0; i < K; i++) {
    const t = ((i + 1) / K) * 40 * SEC_PER_GYR;
    chartL[i] = scaleFactor(t);
    chartE[i] = scaleFactorNoLambda(t);
  }
  SC = { gx, gy, gw, gr, rank, jx, jy, nodes: web.nodes, edges: web.edges, plasma, cmb, chartL, chartE };
  return SC;
}

const fmtT = (T: number | null) => (T === null ? "not defined (before reheating)" : T >= 1e3 ? `${T.toExponential(1).replace("e+", "×10^")} K` : `${T < 10 ? T.toFixed(2) : T.toFixed(0)} K`);

function epochTarget(id: string): number {
  const e = EPOCHS.find((x) => x.id === id);
  if (!e) return 17.6;
  if (id === "today") return Math.log10(ageNowSec());
  return (Math.log10(e.t0) + Math.log10(e.t1)) / 2;
}

export function TimelineScene({ onExit }: { onExit: () => void }) {
  const reduced = useReducedMotion();
  const start = Math.log10(ageNowSec());
  const target = useRef(start);
  const cur = useRef(start);
  const [lt, setLt] = useState(start);
  const [expansion, setExpansion] = useState(true);
  const [dm, setDm] = useState(true);
  const [de, setDe] = useState(true);
  const tg = useRef({ expansion: true, dm: true, de: true });
  tg.current = { expansion, dm, de };
  const [tour, setTour] = useState(false);
  const tourClock = useRef(0);
  const [ladder, setLadder] = useState(false);
  const [missions, setMissions] = useState(false);
  const lastUi = useRef(0);
  useMissionVersion();
  useMemo(() => scenery(), []);

  const goto = (x: number, jump = false) => {
    target.current = Math.max(LT_MIN, Math.min(LT_MAX, x));
    if (jump || reduced) cur.current = target.current;
  };

  const draw: DrawFn = (c, w, h, dt, time) => {
    const S = scenery();
    const d = target.current - cur.current;
    cur.current = reduced || Math.abs(d) < 2e-3 ? target.current : cur.current + d * Math.min(1, dt * 3.2);
    if (tourRef.current) {
      tourClock.current += dt;
      if (tourClock.current > 4.2) {
        tourClock.current = 0;
        const idx = EPOCHS.findIndex((e) => e.id === epochAt(Math.pow(10, target.current)).id);
        const next = EPOCHS[Math.min(EPOCHS.length - 1, idx + 1)];
        if (idx >= EPOCHS.length - 1) setTour(false);
        else target.current = epochTarget(next.id);
      }
    }
    const l = cur.current;
    const tt = Math.pow(10, l);
    const lna = lnScaleFactor(tt);
    const T = tg.current;
    const cx = w / 2, cy = h * 0.4, U = Math.min(w * 0.95, h * 0.62) / 2;
    c.fillStyle = "#02030a";
    c.fillRect(0, 0, w, h);
    c.textBaseline = "middle";
    c.font = FONT;
    const t2 = reduced ? 0 : time;

    // ---- plasma fog (hot, opaque universe) ----
    const fog = (l > -32 ? 1 : 0) * (1 - sm(13.1, 13.4, l));
    if (fog > 0.01) {
      const Tk = temperatureK(tt) ?? 1e27;
      const hot = sm(3.3, 4.3, Math.log10(Tk));
      const hue = 28 + 190 * hot;
      const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
      const lum = l < 3.1 ? 0.35 : 0.5;
      g.addColorStop(0, `hsla(${hue},${50 - 30 * hot}%,${70 + 20 * hot}%,${lum * fog})`);
      g.addColorStop(1, `hsla(${hue},60%,30%,${0.12 * fog})`);
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }

    // ---- inflation: zooming grid ----
    if (l > -36.2 && l < -31.6) {
      const f = sm(-36, -32, l);
      const sp = 12 * Math.exp(f * 5.2);
      c.strokeStyle = `rgba(200,170,255,${0.55 * (1 - sm(-32.2, -31.7, l))})`;
      c.lineWidth = 1;
      const off = ((sp * 3) % sp);
      c.beginPath();
      for (let x = cx - Math.ceil(w / sp / 2) * sp - off; x < w; x += sp) { c.moveTo(x, 0); c.lineTo(x, h); }
      for (let y = cy - Math.ceil(h / sp / 2) * sp - off; y < h; y += sp) { c.moveTo(0, y); c.lineTo(w, y); }
      c.stroke();
      c.fillStyle = "rgba(230,215,255,0.95)";
      c.textAlign = "center";
      c.fillText(`space stretches by ×${pow10(Math.round((f * 60) / Math.LN10))} (≥ 60 e-folds). SPECULATIVE`, cx, cy + U * 0.85);
      c.textAlign = "left";
    } else if (l <= -36.2) {
      c.fillStyle = "rgba(200,190,255,0.6)";
      for (let i = 0; i < 160; i++) {
        const k = i * 4 % S.plasma.length;
        const fl = 0.5 + 0.5 * Math.sin(t2 * 6 + S.plasma[k + 2] * 3);
        c.globalAlpha = 0.15 + 0.6 * fl;
        c.fillRect(cx + S.plasma[k] * U * 0.9, cy + S.plasma[k + 1] * U * 0.9, 1.6, 1.6);
      }
      c.globalAlpha = 1;
      c.fillStyle = "rgba(230,215,255,0.9)";
      c.textAlign = "center";
      c.fillText(l < -43 ? "Physics unknown: quantum gravity. SPECULATIVE" : "Quantum-foam cartoon. SPECULATIVE", cx, cy + U * 0.85);
      c.textAlign = "left";
    }

    // ---- hot particle eras ----
    if (l >= -32 && l < 3.2) {
      const jit = l < -5 ? 16 : l < 1 ? 10 - 3 * sm(-5, 1, l) : 5;
      const proton = sm(-6, -4, l);
      const heFrac = sm(1.1, 2.6, l);
      const n = 520;
      for (let i = 0; i < n; i++) {
        const k = i * 4;
        const ph = S.plasma[k + 2];
        const x = cx + S.plasma[k] * U + Math.sin(t2 * 3 + ph) * jit;
        const y = cy + S.plasma[k + 1] * U * 0.9 + Math.cos(t2 * 2.4 + ph * 1.7) * jit;
        const type = S.plasma[k + 3];
        if (l < -4) {
          if (i < proton * 160) {
            c.strokeStyle = "rgba(255,255,255,0.45)";
            c.lineWidth = 1;
            c.beginPath();
            c.arc(x, y, 7, 0, TAU);
            c.stroke();
            for (let q = 0; q < 3; q++) {
              c.fillStyle = ["#ff5a5a", "#5aff8a", "#6a8aff"][q];
              c.fillRect(x + Math.cos(q * 2.1) * 3.5 - 1.5, y + Math.sin(q * 2.1) * 3.5 - 1.5, 3, 3);
            }
          } else {
            c.fillStyle = ["#ff6a6a", "#6aff9a", "#7a9aff"][type];
            c.fillRect(x, y, 2.6, 2.6);
          }
        } else if (l < 1) {
          if (i < 160) { c.fillStyle = type === 0 ? "#e8e8e8" : "#a8a8b8"; c.beginPath(); c.arc(x, y, 3.6, 0, TAU); c.fill(); } else if (i < 330) { c.fillStyle = "#79b9ff"; c.fillRect(x, y, 1.8, 1.8); }
        } else {
          if (i < 36 * heFrac) {
            c.fillStyle = "#ffd36a";
            c.beginPath();
            c.arc(x, y, 6, 0, TAU);
            c.fill();
            c.fillStyle = "rgba(255,255,255,0.7)";
            for (let q = 0; q < 4; q++) c.fillRect(x + Math.cos(q * 1.57 + 0.7) * 2.4, y + Math.sin(q * 1.57 + 0.7) * 2.4, 2, 2);
          } else if (i < 200) { c.fillStyle = "#e8e8e8"; c.beginPath(); c.arc(x, y, 3, 0, TAU); c.fill(); } else if (i < 300) { c.fillStyle = "#79b9ff"; c.fillRect(x, y, 1.6, 1.6); }
        }
      }
      if (l > 1) {
        c.fillStyle = "rgba(255,230,170,0.95)";
        c.textAlign = "center";
        c.fillText(`about 3 minutes: ~${Math.round(75 + 0 * heFrac)}% hydrogen · ~25% helium by mass`, cx, cy + U * 0.92);
        c.textAlign = "left";
      }
    }
    if (l >= 3.2 && l < 13.35) {
      c.fillStyle = "rgba(255,235,200,0.5)";
      c.textAlign = "center";
      c.fillText(l < 13.08 ? "opaque plasma: light cannot travel far" : "electrons join nuclei: the fog clears", cx, cy + U * 0.9);
      c.textAlign = "left";
      for (let i = 0; i < 200; i++) {
        const k = i * 4;
        c.fillStyle = `rgba(255,220,170,${0.15 + 0.3 * Math.abs(Math.sin(t2 + S.plasma[k + 2]))})`;
        c.fillRect(cx + S.plasma[k] * U + Math.sin(t2 + S.plasma[k + 2]) * 4, cy + S.plasma[k + 1] * U * 0.9, 1.6, 1.6);
      }
    }

    // ---- CMB sky map ----
    const cmbA = sm(13.02, 13.25, l) * (1 - sm(13.7, 14.2, l));
    if (cmbA > 0.01) {
      const mw = Math.min(w * 0.92, 380), mh = mw / 2;
      c.save();
      c.globalAlpha = cmbA;
      c.beginPath();
      c.ellipse(cx, cy, mw / 2, mh / 2, 0, 0, TAU);
      c.clip();
      c.fillStyle = "#c8a24a";
      c.fillRect(cx - mw / 2, cy - mh / 2, mw, mh);
      for (let i = 0; i < 200; i++) {
        const a = S.cmb[i * 4 + 3];
        const x = cx + S.cmb[i * 4] * (mw / 2), y = cy + S.cmb[i * 4 + 1] * mh, rr = S.cmb[i * 4 + 2] * mw;
        const g = c.createRadialGradient(x, y, 0, x, y, rr);
        g.addColorStop(0, a > 0 ? "rgba(230,70,40,0.55)" : "rgba(40,80,230,0.55)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      c.restore();
      c.strokeStyle = `rgba(255,255,255,${0.35 * cmbA})`;
      c.beginPath();
      c.ellipse(cx, cy, mw / 2, mh / 2, 0, 0, TAU);
      c.stroke();
      c.fillStyle = `rgba(255,235,200,${cmbA})`;
      c.textAlign = "center";
      c.fillText("Cosmic microwave background (schematic sky map). Colours exaggerate ripples of ±0.003%.", cx, cy + mh / 2 + 18);
      c.textAlign = "left";
    }

    // ---- structure growth ----
    const sDm = T.dm ? sm(12.0, 17.3, l) : 0;
    const sBar = T.dm ? sm(13.3, 17.3, l) : 0.12 * sm(13.3, 17.3, l);
    const star = sm(15.6, 17.6, l);
    const aNow = ageNowSec();
    // display scale (expansion): a<1 compress; future depends on dark energy toggle
    let scl = 1;
    if (T.expansion) {
      if (tt < aNow) scl = 0.25 + 0.75 * Math.pow(Math.exp(lna), 0.25);
      else {
        const lnA = T.de ? lna : Math.log(scaleFactorNoLambda(tt));
        scl = Math.min(14, 1 + 0.55 * lnA);
      }
    } else if (tt >= aNow && !T.de) scl = 1;
    const alive = 1 - sm(19.6, 21.7, l);
    const red = sm(18.8, 20.8, l);
    const floor = l < lg(1e40) ? 0.05 : 0;
    const showGal = l >= 13.3 && l < lg(1e40);
    // dark-matter scaffolding
    if (T.dm && sDm > 0.01 && l < lg(1e14)) {
      c.globalCompositeOperation = "lighter";
      const dmFade = T.de && tt > aNow ? 1 - sm(18.3, 19.3, l) : 1;
      c.strokeStyle = `rgba(150,90,255,${0.4 * sDm * alive * dmFade})`;
      c.lineWidth = 2 + 3 * sDm;
      c.beginPath();
      for (const [ia, ib] of S.edges) {
        const a = S.nodes[ia], b = S.nodes[ib];
        c.moveTo(cx + a.x * U * 0.9 * scl, cy + a.y * U * 0.9 * scl);
        c.lineTo(cx + b.x * U * 0.9 * scl, cy + b.y * U * 0.9 * scl);
      }
      c.stroke();
      for (const nd of S.nodes) {
        const x = cx + nd.x * U * 0.9 * scl, y = cy + nd.y * U * 0.9 * scl;
        const rr = (6 + 26 * nd.m * sDm) * Math.min(2, scl);
        if (x < -50 || y < -50 || x > w + 50 || y > h + 50) continue;
        const g = c.createRadialGradient(x, y, 0, x, y, rr);
        g.addColorStop(0, `rgba(160,100,255,${0.5 * sDm * alive * dmFade})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      c.globalCompositeOperation = "source-over";
    }
    // reionisation bubbles
    const reion = sm(15.9, 16.55, l) * (1 - sm(16.9, 17.3, l));
    if (reion > 0.01) {
      c.globalCompositeOperation = "lighter";
      for (const nd of S.nodes) {
        const x = cx + nd.x * U * 0.9 * scl, y = cy + nd.y * U * 0.9 * scl;
        const rr = (10 + 70 * nd.m * sm(15.9, 16.9, l)) * 1;
        const g = c.createRadialGradient(x, y, 0, x, y, rr);
        g.addColorStop(0, `rgba(80,200,230,${0.3 * reion})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      c.globalCompositeOperation = "source-over";
    }
    // galaxies / stars
    if (showGal) {
      const n = N_GAL + LG_N;
      for (let i = 0; i < n; i++) {
        const rk = S.rank[i];
        const born = star > rk ? 1 : 0;
        const haze = l < 15.6 ? 0.07 * sBar : 0;
        if (!born && haze <= 0) continue;
        const r0 = S.gr[i];
        const bound = r0 < 0.04;
        // structure growth: from a near-uniform scatter to the web
        const px0 = S.jx[i] * 0.95 + (S.gx[i] - S.jx[i] * 0.95) * Math.min(1, sBar);
        const py0 = S.jy[i] * 0.95 + (S.gy[i] - S.jy[i] * 0.95) * Math.min(1, sBar);
        const k = bound ? 1 : scl;
        const x = cx + px0 * U * 0.9 * k, y = cy + py0 * U * 0.9 * k;
        if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue;
        let al = born ? (0.25 + 0.7 * S.gw[i]) * Math.min(1, (star - rk) * 6 + 0.2) : haze;
        if (born) {
          al *= Math.max(floor, alive);
          if (!bound && T.de && lna > 0 && tt > aNow) al *= 1 - sm(Math.max(1, 1 + 7 * (1 - r0)), Math.max(1, 1 + 7 * (1 - r0)) + 3, lna);
          if (!T.dm) al *= 0.35;
        }
        if (al < 0.02) continue;
        const rr = born ? 1 + 1.7 * S.gw[i] * (bound ? 1.6 : 1) : 1.2;
        const young = 1 - sm(16.6, 17.8, l);
        const rC = Math.round(190 + 65 * red + 0 * young), gC = Math.round(215 - 95 * red - 25 * (1 - young)), bC = Math.round(255 - 205 * red - 60 * (1 - young));
        c.fillStyle = `rgba(${rC},${gC},${bC},${Math.min(1, al)})`;
        c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
      if (l > 17.4 && l < 17.9) {
        c.strokeStyle = "rgba(227,164,69,0.9)";
        c.beginPath();
        c.arc(cx, cy, 9, 0, TAU);
        c.stroke();
        c.fillStyle = "rgba(227,164,69,1)";
        c.fillText("Milky Way", cx + 13, cy - 11);
      }
    }
    // far future: black holes
    if (l >= lg(1e40) && l < 107) {
      const shrink = 1 - sm(60, 106, l);
      for (let i = 0; i < 9; i++) {
        const x = cx + S.jx[i * 7] * U * 0.8, y = cy + S.jy[i * 7] * U * 0.7;
        const rr = (4 + (i % 3) * 3) * Math.max(0.15, shrink);
        const g = c.createRadialGradient(x, y, rr, x, y, rr * 4);
        g.addColorStop(0, `rgba(255,170,90,${0.25 * shrink})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - rr * 4, y - rr * 4, rr * 8, rr * 8);
        c.fillStyle = "#000";
        c.strokeStyle = "rgba(255,190,120,0.7)";
        c.beginPath();
        c.arc(x, y, rr, 0, TAU);
        c.fill();
        c.stroke();
      }
      c.fillStyle = "rgba(255,210,150,0.9)";
      c.textAlign = "center";
      c.fillText("black holes slowly evaporate (Hawking radiation, predicted, unobserved)", cx, cy + U * 0.9);
      c.textAlign = "left";
    }
    if (l >= 106.5) {
      c.fillStyle = "rgba(200,205,220,0.5)";
      for (let i = 0; i < 80; i++) c.fillRect(cx + S.jx[i] * U, cy + S.jy[i] * U * 0.8, 1, 1);
      c.fillStyle = "rgba(210,215,230,0.8)";
      c.textAlign = "center";
      c.fillText("maximum entropy: a cold, dilute sea of photons and particles", cx, cy + U * 0.9);
      c.textAlign = "left";
    }
    // dark-matter-off warning
    if (!T.dm && l > 15.5 && l < lg(1e11)) {
      c.fillStyle = "rgba(255,160,130,0.95)";
      c.textAlign = "center";
      c.fillText("No dark matter: ordinary matter alone clumps too slowly, so almost no galaxies form.", cx, cy - U * 0.96);
      c.textAlign = "left";
    }

    // ---- comoving grid (expansion) ----
    if (T.expansion && l > -31 && l < lg(1e12)) {
      const sp = 40 * scl;
      c.strokeStyle = "rgba(120,170,255,0.13)";
      c.lineWidth = 1;
      c.beginPath();
      for (let x = cx % sp; x < w; x += sp) { c.moveTo(x, 0); c.lineTo(x, h * 0.8); }
      for (let y = cy % sp; y < h * 0.8; y += sp) { c.moveTo(0, y); c.lineTo(w, y); }
      c.stroke();
    }

    // ---- a(t) chart: dark energy vs. matter-only ----
    {
      const cw = Math.min(150, w * 0.4), ch = 84, x0 = w - cw - 10, y0 = 98;
      c.fillStyle = "rgba(10,14,20,0.78)";
      c.fillRect(x0, y0, cw, ch);
      c.strokeStyle = "rgba(120,130,140,0.6)";
      c.strokeRect(x0 + 0.5, y0 + 0.5, cw, ch);
      const ymax = 5;
      const plot = (arr: Float32Array, col: string, dash: number[]) => {
        c.strokeStyle = col;
        c.setLineDash(dash);
        c.lineWidth = 1.5;
        c.beginPath();
        for (let i = 0; i < arr.length; i++) {
          const x = x0 + 4 + ((i + 1) / arr.length) * (cw - 8), y = y0 + ch - 14 - Math.min(1, arr[i] / ymax) * (ch - 26);
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
        c.setLineDash([]);
      };
      plot(S.chartE, "rgba(170,175,185,0.9)", [3, 3]);
      plot(S.chartL, "#e3a445", []);
      const gy = tt / SEC_PER_GYR;
      if (gy > 0.01 && gy <= 40) {
        const mx = x0 + 4 + (gy / 40) * (cw - 8);
        c.strokeStyle = "rgba(255,255,255,0.7)";
        c.beginPath();
        c.moveTo(mx, y0 + 6);
        c.lineTo(mx, y0 + ch - 14);
        c.stroke();
      }
      c.font = "10px Outfit, system-ui, sans-serif";
      c.fillStyle = "#e3a445";
      c.fillText("with dark energy", x0 + 6, y0 + 9);
      c.fillStyle = "rgba(180,185,195,0.95)";
      c.fillText("matter only", x0 + 6, y0 + 20);
      c.fillStyle = "rgba(180,185,195,0.8)";
      c.fillText("size vs time, 0 to 40 Gyr", x0 + 6, y0 + ch - 5);
      c.font = FONT;
    }

    if (time - lastUi.current > 0.1) {
      lastUi.current = time;
      setLt(l);
      if (l > 13.05 && l < 13.3) completeMission("cosmos:m-cmb");
      if (l > 100) {
        completeMission("cosmos:m-heat");
        report("time-travel", { to: "heat-death" });
      }
    }
  };
  const tourRef = useRef(false);
  tourRef.current = tour;
  const ref = useCanvasLoop(draw);

  useEffect(() => {
    if (!tour) return;
    tourClock.current = 3.5;
  }, [tour]);

  const tt = Math.pow(10, lt);
  const ep = epochAt(tt);
  const a = Math.exp(lnScaleFactor(tt));
  const z = 1 / a - 1;
  const Tk = temperatureK(tt);
  const lnA = lnScaleFactor(tt);
  const aTxt = lnA < -2.3 || lnA > 11.5 ? pow10(Math.round(lnA / Math.LN10)) : a.toPrecision(2);
  const idx = EPOCHS.findIndex((e) => e.id === ep.id);
  const yrs = tt / SEC_PER_YR;
  const regionExp = log10ObservableRegionMetres(tt);
  void E; void OL;
  return (
    <div style={st.root}>
      <canvas ref={ref} style={st.fill} aria-label="Visualisation of the universe at the chosen moment in cosmic history" />
      <div style={st.bar}>
        <div style={st.row}>
          <Btn onClick={onExit} title="Back to the zoom">✕ Exit</Btn>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: 15, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Cosmic Timeline</strong>
          <Btn active={ladder} onClick={() => { setLadder(!ladder); setMissions(false); }} title="Powers of Ten scale ladder">10ⁿ</Btn>
          <Btn active={missions} onClick={() => { setMissions(!missions); setLadder(false); }} title="Missions">★ {missionCount()}/9</Btn>
        </div>
      </div>
      {ladder ? <LadderPanel valueExp={regionExp} caption="Size then of the region that is today's observable universe" onClose={() => setLadder(false)} /> : null}
      {missions ? <MissionsPanel onClose={() => setMissions(false)} /> : null}
      <div style={st.sheet}>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ ...st.muted, minWidth: 34 }}>Time</span>
          <input type="range" aria-label="Cosmic time (logarithmic: seconds as a power of ten)" min={LT_MIN} max={LT_MAX} step={0.01} value={lt} onChange={(e) => { setTour(false); goto(parseFloat(e.target.value), true); setLt(parseFloat(e.target.value)); }} style={{ flex: 1, accentColor: "#e3a445", minHeight: 44 }} />
        </label>
        <div style={st.scrollX}>
          <Btn disabled={idx <= 0} onClick={() => { setTour(false); goto(epochTarget(EPOCHS[Math.max(0, idx - 1)].id)); }} title="Previous epoch">◀</Btn>
          <Btn active={tour} onClick={() => setTour(!tour)}>{tour ? "❚❚ Stop tour" : "▶ Tour all epochs"}</Btn>
          <Btn disabled={idx >= EPOCHS.length - 1} onClick={() => { setTour(false); goto(epochTarget(EPOCHS[Math.min(EPOCHS.length - 1, idx + 1)].id)); }} title="Next epoch">▶</Btn>
          <Btn onClick={() => { setTour(false); goto(Math.log10(ageNowSec())); }}>Today</Btn>
        </div>
        <div style={st.scrollX}>
          {EPOCHS.map((e) => <Btn key={e.id} active={e.id === ep.id} onClick={() => { setTour(false); goto(epochTarget(e.id)); }}>{e.name}</Btn>)}
        </div>
        <div style={st.scrollX}>
          <Btn active={expansion} onClick={() => setExpansion(!expansion)} title="Hubble expansion: space stretches, shown by the comoving grid">Expansion</Btn>
          <Btn active={dm} onClick={() => { if (dm && lt > 16.5) completeMission("cosmos:m-nodm"); setDm(!dm); }} title="Dark matter scaffolding (purple)">Dark matter</Btn>
          <Btn active={de} onClick={() => setDe(!de)} title="Dark energy: accelerating expansion in the future">Dark energy</Btn>
        </div>
        <div style={st.card}>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
            <strong>{ep.name}</strong>
            {ep.speculative ? <Badge>Speculative</Badge> : <Badge tone="ok">Observed / well tested</Badge>}
          </div>
          <div style={st.muted}>
            t = <b style={{ color: v("fg") }}>{yrs > 1e9 && yrs < 1e12 ? `${(yrs / 1e9).toFixed(yrs < 2e10 ? 2 : 0)} Gyr` : fmtTime(tt)}</b>
            {" · "}z {z > 1e4 ? pow10(Math.round(Math.log10(z))) : z > 10 ? z.toFixed(0) : z > 0.01 ? z.toFixed(2) : "0"}
            {" · "}T {fmtT(Tk)} · size a = {aTxt}
          </div>
          <div style={{ marginTop: 4 }}>{ep.blurb}</div>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16, ...st.muted }}>{ep.facts.slice(0, 1).map((f) => <li key={f}>{f}</li>)}</ul>
          <CodexBlock key={ep.id} id={codexFor(ep.id)} />
        </div>
        <div style={st.muted}>
          {dm ? "" : "Dark matter off: structure cannot grow in time. "}{de ? "" : "Dark energy off: a matter-only universe keeps decelerating (grey curve). "}Log time axis; schematic picture. Before 10⁻³² s and after ~10¹⁴ years are extrapolations.
        </div>
      </div>
    </div>
  );
}

function codexFor(id: string): string | undefined {
  const m: Record<string, string> = {
    inflation: "cosmos:inflation", bbn: "cosmos:nucleosynthesis", cmb: "cosmos:cmb", dark: "cosmos:dark-ages", pop3: "cosmos:dark-ages", reion: "cosmos:dark-ages",
    galaxies: "cosmos:first-galaxies", de: "cosmos:dark-energy", today: "cosmos:big-bang", stelliferous: "cosmos:fate", degenerate: "cosmos:fate", bh: "cosmos:fate", heat: "cosmos:fate",
    planck: "cosmos:big-bang", gut: "cosmos:big-bang", electroweak: "cosmos:big-bang", quark: "cosmos:big-bang", hadron: "cosmos:big-bang", photon: "cosmos:cmb",
  };
  return m[id];
}
export default TimelineScene;
