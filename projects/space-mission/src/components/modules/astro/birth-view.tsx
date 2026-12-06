import { useEffect, useMemo, useRef, useState } from "react";
import { sampleImf, mulberry32, imf, imfFractionAbove, msLuminosity, msRadius, teffFromLR, spectralClass, msLifetimeMyr, jeansMass } from "@/modules/astro/physics";
import { useCanvasLoop } from "./use-canvas";
import { glow, label, hash01, teffColor, PALETTE } from "./viz";

type Sub = "collapse" | "imf";
const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";

export function BirthView() {
  const [sub, setSub] = useState<Sub>("collapse");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="chip-row shrink-0 gap-1.5 border-b border-border bg-surface px-3 py-1.5">
        <button type="button" className={`${btn} ${sub === "collapse" ? "border-primary text-primary" : ""}`} onClick={() => setSub("collapse")}>Cloud to star</button>
        <button type="button" className={`${btn} ${sub === "imf" ? "border-primary text-primary" : ""}`} onClick={() => setSub("imf")}>Initial mass function</button>
      </div>
      <div className="min-h-0 flex-1">{sub === "collapse" ? <Collapse /> : <Imf />}</div>
    </div>
  );
}

const STAGES = [
  { at: 0, name: "Molecular cloud", text: `A cold (10–20 K) cloud of H₂ and dust, ~10²–10⁶ molecules/cm³. A 10 K, 10⁴ cm⁻³ clump has a Jeans mass of ~${jeansMass(10, 1e4).toFixed(1)} M☉: if it is heavier, gravity wins.` },
  { at: 0.2, name: "Core collapse and fragmentation", text: "A dense core exceeds its Jeans mass and collapses, rotating faster as it shrinks. The Jeans mass falls as density rises, so the cloud fragments into many clumps." },
  { at: 0.4, name: "Protostar and accretion disc", text: "A hot, opaque protostar forms at the centre (Class 0, ~10⁴–10⁵ yr), fed through an accretion disc that conserves angular momentum." },
  { at: 0.6, name: "Bipolar jets (Herbig-Haro)", text: "Magnetic fields launch jets at 100–500 km/s along the rotation axis. Where they slam into gas they glow as Herbig-Haro objects, and they carry away angular momentum so the star can keep accreting." },
  { at: 0.8, name: "T Tauri star", text: "The envelope clears (Class II/III). The star is still contracting along the Hayashi track, with a planet-forming disc, flares and strong winds (~1–10 Myr)." },
  { at: 1, name: "Main-sequence star", text: "Core temperature reaches ~10 million K and hydrogen fusion ignites: the star settles onto the main sequence. Leftover disc material may form planets." },
];

function Collapse() {
  const [p, setP] = useState(0.45);
  const [playing, setPlaying] = useState(false);
  const pRef = useRef(p);
  const live = useRef({ playing });
  useEffect(() => { live.current = { playing }; });
  const draw = useCanvasLoop((ctx, w, h, t, dt) => {
    if (live.current.playing && dt > 0) { pRef.current = Math.min(1, pRef.current + dt / 30); setP(pRef.current); if (pRef.current >= 1) setPlaying(false); }
    const q = pRef.current;
    ctx.fillStyle = "#04050a"; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, S = Math.min(w, h * 1.1);
    // background stars
    ctx.fillStyle = "#fff"; for (let i = 0; i < 50; i++) { ctx.globalAlpha = 0.2 + hash01(i) * 0.4; ctx.fillRect(hash01(i + 1) * w, hash01(i + 2) * h, 1.2, 1.2); } ctx.globalAlpha = 1;
    // cloud: shrinks and flattens into a disc
    const cloudR = S * (0.46 - 0.34 * Math.min(1, q / 0.4)), flat = 1 - 0.8 * Math.max(0, Math.min(1, (q - 0.2) / 0.3));
    const clear = Math.max(0, Math.min(1, (q - 0.65) / 0.3));
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.2);
    for (let i = 0; i < 90; i++) {
      const a = hash01(i) * 6.283 + t * 0.05 * (1 + q * 4) * (hash01(i + 8) + 0.5), d = Math.sqrt(hash01(i + 3)) * cloudR * (1 - 0.3 * clear);
      const x = Math.cos(a) * d, y = Math.sin(a) * d * flat;
      const s = (S * 0.03 + hash01(i + 6) * S * 0.05) * (q < 0.4 ? 1 : 0.5 + 0.5 * (1 - clear));
      ctx.globalAlpha = (0.05 + hash01(i + 11) * 0.09) * (1 - clear * 0.7); ctx.fillStyle = q > 0.4 ? "#d5845a" : "#8a6a7a"; ctx.beginPath(); ctx.arc(x, y, s, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // disc (q > 0.35): thin ellipse with ring structure
    if (q > 0.35) {
      const dr = S * (0.1 + 0.2 * Math.min(1, (q - 0.35) / 0.3)) * (1 - clear * 0.3), da = Math.min(1, (q - 0.35) / 0.15) * (1 - clear * 0.6);
      for (let k = 0; k < 4; k++) { ctx.strokeStyle = `rgba(255,170,100,${0.22 * da})`; ctx.lineWidth = 3 + k; ctx.beginPath(); ctx.ellipse(0, 0, dr * (1 - k * 0.2), dr * 0.14 * (1 - k * 0.2), 0, 0, 6.283); ctx.stroke(); }
    }
    // jets (0.45 - 0.85)
    if (q > 0.45 && q < 0.9) {
      const ja = Math.min(1, (q - 0.45) / 0.15) * Math.min(1, (0.9 - q) / 0.1), L = S * 0.42 * ja;
      for (const sg of [-1, 1]) {
        const g = ctx.createLinearGradient(0, 0, 0, sg * L); g.addColorStop(0, "rgba(160,220,255,0.9)"); g.addColorStop(1, "rgba(160,220,255,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.lineTo(sg * 0 + 10 * ja, sg * L); ctx.lineTo(-10 * ja, sg * L); ctx.fill();
        for (let i = 0; i < 3; i++) { const f = ((t * 0.3 + i / 3) % 1) * ja, yy = sg * L * (0.35 + f * 0.65); glow(ctx, 0, yy, 6 + i * 2, "#ff6a8a", 0.8 * (1 - f)); }
        glow(ctx, 0, sg * L, 12, "#ff6a8a", 0.7);
      }
      if (q > 0.55) label(ctx, "Herbig-Haro knots", 14, -L - 10, "#ff9ab0", 10, "left");
    }
    ctx.restore();
    // central object
    if (q > 0.25) {
      const f = Math.min(1, (q - 0.25) / 0.2), final = q > 0.9;
      const col = final ? "#ffe9a8" : q > 0.4 ? "#ff8a50" : "#ffb070";
      glow(ctx, cx, cy, S * (0.04 + 0.05 * f) + (final ? S * 0.06 : 0), col, 0.9);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, S * (0.012 + 0.015 * f), 0, 6.283); ctx.fill();
    }
    label(ctx, STAGES.filter((s) => s.at <= q + 1e-6).slice(-1)[0].name, w / 2, 16, PALETTE.fg, 13, "center");
  }, playing);
  const stage = STAGES.filter((s) => s.at <= p + 1e-6).slice(-1)[0];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Star formation from a molecular cloud" />
      <div className="max-h-[42%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <div className="flex items-center gap-2"><button type="button" className={`${btn} w-16`} onClick={() => { if (p >= 1) { setP(0); pRef.current = 0; } setPlaying((v) => !v); }}>{playing ? "Pause" : "Play"}</button>
          <input className="min-h-11 min-w-0 flex-1" type="range" min={0} max={1} step={0.005} value={p} onChange={(e) => { setP(Number(e.target.value)); pRef.current = Number(e.target.value); setPlaying(false); }} aria-label="Stage" /></div>
        <p className="text-xs leading-snug"><b>{stage.name}.</b> {stage.text}</p>
        <p className="text-xs text-muted">Schematic; sizes and times are illustrative (low-mass star formation takes ~1–10 Myr; massive stars much less).</p>
      </div>
    </div>
  );
}

function Imf() {
  const [n, setN] = useState(0);
  const [seed, setSeed] = useState(1);
  const stars = useMemo(() => { const rnd = mulberry32(seed * 7919); const a: number[] = []; for (let i = 0; i < n; i++) a.push(sampleImf(rnd())); return a; }, [n, seed]);
  const live = useRef({ stars });
  useEffect(() => { live.current = { stars }; });
  const stats = useMemo(() => {
    const st = stars.filter((m) => m >= 0.08);
    const byClass: Record<string, number> = {};
    for (const m of st) { const L = msLuminosity(m), c = spectralClass(teffFromLR(L, msRadius(m))); byClass[c] = (byClass[c] ?? 0) + 1; }
    const total = stars.reduce((a, b) => a + b, 0);
    return { byClass, total, brown: stars.length - st.length, massive: stars.filter((m) => m >= 8).length, heaviest: stars.reduce((a, b) => Math.max(a, b), 0) };
  }, [stars]);
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const ph = h * 0.5, pad = { l: 36, r: 10, t: 14, b: 22 };
    const X = (m: number) => pad.l + (Math.log10(m / 0.01) / Math.log10(150 / 0.01)) * (w - pad.l - pad.r);
    const Y = (v: number) => pad.t + (1 - (Math.log10(v) + 2) / 8.2) * (ph - pad.t - pad.b);
    ctx.strokeStyle = "#1c242c";
    for (const m of [0.01, 0.1, 1, 10, 100]) { ctx.beginPath(); ctx.moveTo(X(m), pad.t); ctx.lineTo(X(m), ph - pad.b); ctx.stroke(); label(ctx, `${m}`, X(m), ph - pad.b + 10, PALETTE.muted, 9, "center"); }
    label(ctx, "Mass (M☉)", w / 2, ph - 3, PALETTE.muted, 9, "center"); label(ctx, "dN/dlogm (log, relative)", pad.l, 8, PALETTE.muted, 9, "left");
    ctx.strokeStyle = PALETTE.primary; ctx.lineWidth = 2; ctx.beginPath();
    let first = true; for (let m = 0.011; m < 149; m *= 1.05) { const v = imf(m) * m; const x = X(m), y = Y(Math.max(1e-2, v * 20)); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); }
    ctx.stroke();
    // sample histogram dots
    for (const m of live.current.stars.slice(0, 400)) { const x = X(m); ctx.fillStyle = m < 0.08 ? "#b07a5a" : teffColor(teffFromLR(msLuminosity(m), msRadius(m))); ctx.globalAlpha = 0.6; ctx.fillRect(x, ph - pad.b - 4 - (hash01(m * 977) * 12), 2, 2); } ctx.globalAlpha = 1;
    // cluster field
    const cx = w / 2, cy = ph + (h - ph) / 2, R = Math.min(w * 0.4, (h - ph) * 0.46);
    ctx.fillStyle = "#0a0d12"; ctx.fillRect(0, ph, w, h - ph);
    live.current.stars.slice(0, 500).forEach((m, i) => { const a = hash01(i) * 6.283 + t * 0.02, d = Math.pow(hash01(i + 3), 0.6) * R; const T = m < 0.08 ? 1800 : teffFromLR(msLuminosity(m), msRadius(m)); const r = m < 0.08 ? 1 : Math.min(5, 1 + Math.log10(1 + m) * 2.2); if (m >= 2) glow(ctx, cx + Math.cos(a) * d * 1.6, cy + Math.sin(a) * d * 0.7, r * 4, teffColor(T), 0.7); ctx.fillStyle = teffColor(T); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d * 1.6, cy + Math.sin(a) * d * 0.7, r, 0, 6.283); ctx.fill(); });
    if (live.current.stars.length === 0) label(ctx, "Press “Form a cluster” to sample the IMF", cx, cy, PALETTE.muted, 12, "center");
  });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Initial mass function" />
      <div className="max-h-[42%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <div className="flex gap-1.5"><button type="button" className={`${btn} flex-1 border-primary text-primary`} onClick={() => { setSeed((s) => s + 1); setN(1000); }}>Form a cluster of 1,000 stars</button><button type="button" className={btn} onClick={() => setN(0)}>Clear</button></div>
        {n > 0 ? <p className="text-xs leading-snug">Total {Math.round(stats.total)} M☉ (mean {(stats.total / n).toFixed(2)} M☉). Brown dwarfs: {stats.brown}. Stars ≥ 8 M☉: <b>{stats.massive}</b> (a supernova each; ~{(imfFractionAbove(8) * 100).toFixed(2)}% expected). Heaviest {stats.heaviest.toFixed(1)} M☉ (lives ~{msLifetimeMyr(stats.heaviest) < 1000 ? msLifetimeMyr(stats.heaviest).toFixed(0) + " Myr" : "Gyr"}). Classes: {["O", "B", "A", "F", "G", "K", "M"].map((c) => `${c} ${stats.byClass[c] ?? 0}`).join(" · ")}.</p> : null}
        <p className="text-xs leading-snug text-muted">Kroupa (2001) IMF: slope −0.3 (&lt;0.08 M☉), −1.3 (0.08–0.5), −2.3 (&gt;0.5). Most stars are faint M dwarfs; the rare massive ones dominate the light and the heavy-element yield. The curve is shown as dN/dlogm.</p>
      </div>
    </div>
  );
}
