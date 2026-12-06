import { useEffect, useMemo, useRef, useState } from "react";
import { buildTrack, trackPosition, instabilityStrip, inInstabilityStrip, spectralClass, formatAge, hayashiTeff, msLuminosity, msRadius, teffFromLR, CLASS_MASS, TSUN_K, type PhaseId } from "@/modules/astro/physics";
import { useCanvasLoop } from "./use-canvas";
import { teffColor, glow, label, PALETTE } from "./viz";

const LT_MIN = 3.4, LT_MAX = 4.85, LL_MIN = -4.8, LL_MAX = 6.6; // logT runs backwards on screen
const PHASE_NAMES: Record<PhaseId, string> = { pms: "Pre-main sequence", ms: "Main sequence", sg: "Subgiant", rgb: "Red giant branch", hb: "Helium burning (horizontal branch / clump)", agb: "Asymptotic giant branch", pn: "Post-AGB / planetary nebula", wd: "White dwarf", rsg: "Red supergiant", bsg: "Blue / yellow supergiant", end: "Core collapse" };
const CLASSES = ["O", "B", "A", "F", "G", "K", "M"] as const;
const SPEC_BANDS: Array<[string, number, string]> = [["O", 4.7, "#8aa4ff"], ["B", 4.4, "#a8bcff"], ["A", 3.95, "#d6e0ff"], ["F", 3.82, "#fff3d0"], ["G", 3.74, "#ffd98a"], ["K", 3.62, "#f08a4b"], ["M", 3.45, "#e5533d"]];

export function HrView({ onPhase }: { onPhase: (phase: PhaseId, mass: number) => void }) {
  const [mass, setMass] = useState(1);
  const [p, setP] = useState(0.02);
  const [playing, setPlaying] = useState(false);
  const track = useMemo(() => buildTrack(mass), [mass]);
  const pos = trackPosition(track, p);
  const teff = Math.pow(10, pos.logT), L = Math.pow(10, pos.logL), R = Math.sqrt(L) / Math.pow(teff / TSUN_K, 2);
  const live = useRef({ track, p, mass, playing });
  useEffect(() => { live.current = { track, p, mass, playing }; });
  useEffect(() => { onPhase(pos.phase, mass); }, [pos.phase, mass, onPhase]);
  const pRef = useRef(p);
  useEffect(() => { pRef.current = p; }, [p]);

  const draw = useCanvasLoop((ctx, w, h, t, dt) => {
    const s = live.current;
    if (s.playing && dt > 0) {
      const np = Math.min(1, pRef.current + dt / 22);
      pRef.current = np;
      setP(np);
      if (np >= 1) setPlaying(false);
    }
    const pad = { l: 44, r: 10, t: 22, b: 30 };
    const X = (lt: number) => pad.l + ((LT_MAX - lt) / (LT_MAX - LT_MIN)) * (w - pad.l - pad.r);
    const Y = (ll: number) => pad.t + ((LL_MAX - ll) / (LL_MAX - LL_MIN)) * (h - pad.t - pad.b);
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    // spectral colour strip
    for (let i = 0; i < SPEC_BANDS.length; i++) {
      const x0 = X(SPEC_BANDS[i][1]), x1 = i + 1 < SPEC_BANDS.length ? X(SPEC_BANDS[i + 1][1]) : X(LT_MIN);
      ctx.fillStyle = SPEC_BANDS[i][2]; ctx.globalAlpha = 0.2; ctx.fillRect(Math.min(x0, x1), pad.t - 14, Math.abs(x1 - x0), 12); ctx.globalAlpha = 1;
      label(ctx, SPEC_BANDS[i][0], (x0 + x1) / 2, pad.t - 8, "#cfd3d6", 10, "center");
    }
    // grid + axes
    ctx.strokeStyle = "#1c242c"; ctx.lineWidth = 1;
    for (const tk of [40000, 20000, 10000, 6000, 4000, 3000]) { const x = X(Math.log10(tk)); ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, h - pad.b); ctx.stroke(); label(ctx, `${tk >= 1000 ? tk / 1000 + "k" : tk}`, x, h - pad.b + 11, PALETTE.muted, 10, "center"); }
    for (let ll = -4; ll <= 6; ll += 2) { const y = Y(ll); ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke(); label(ctx, `10${ll < 0 ? "⁻" : ""}${"⁰¹²³⁴⁵⁶⁷⁸⁹"[Math.abs(ll)]}`, pad.l - 4, y, PALETTE.muted, 10, "right"); }
    label(ctx, "Surface temperature (K)  ← hotter", w / 2, h - 7, PALETTE.muted, 10, "center");
    ctx.save(); ctx.translate(10, h / 2); ctx.rotate(-Math.PI / 2); label(ctx, "Luminosity (L☉)", 0, 0, PALETTE.muted, 10, "center"); ctx.restore();
    // iso-radius lines
    ctx.setLineDash([2, 4]); ctx.strokeStyle = "#2c353d";
    for (const r of [0.01, 1, 100, 1000]) { ctx.beginPath(); for (let lt = LT_MIN; lt <= LT_MAX; lt += 0.05) { const ll = 2 * Math.log10(r) + 4 * (lt - Math.log10(TSUN_K)); const x = X(lt), y = Y(ll); if (lt === LT_MIN) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.setLineDash([]);
    // Hayashi forbidden zone (right of the Hayashi line, approximate band)
    const hx = X(Math.log10(hayashiTeff(1)) - 0.02); ctx.fillStyle = "rgba(227,106,74,0.05)"; ctx.fillRect(X(LT_MIN), pad.t, hx - X(LT_MIN), h - pad.t - pad.b);
    ctx.setLineDash([4, 3]); ctx.strokeStyle = "rgba(227,106,74,0.5)"; ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, h - pad.b); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, "Hayashi limit", hx - 4, Y(-4.4), "rgba(227,106,74,0.8)", 9, "right");
    // instability strip
    ctx.fillStyle = "rgba(111,207,151,0.13)"; ctx.beginPath();
    for (let ll = 0.8; ll <= 5.5; ll += 0.25) { const e = instabilityStrip(ll); if (ll === 0.8) ctx.moveTo(X(e.blue), Y(ll)); else ctx.lineTo(X(e.blue), Y(ll)); }
    for (let ll = 5.5; ll >= 0.8; ll -= 0.25) ctx.lineTo(X(instabilityStrip(ll).red), Y(ll));
    ctx.closePath(); ctx.fill(); label(ctx, "instability strip", X(3.88), Y(5.9), "rgba(111,207,151,0.9)", 9, "center");
    // population regions
    ctx.globalAlpha = 0.5; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.strokeStyle = "#3a4650"; ctx.beginPath();
    for (let m = 0.1, first = true; m <= 80; m *= 1.12) { const L2 = msLuminosity(m), R2 = msRadius(m); const x = X(Math.log10(teffFromLR(L2, R2))), y = Y(Math.log10(L2)); if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y); }
    ctx.stroke(); ctx.globalAlpha = 1;
    label(ctx, "main sequence", X(4.35), Y(2.2) + 24, "#9aa5b1", 10, "left");
    label(ctx, "giants", X(3.62), Y(2.6), "#9aa5b1", 10, "center");
    label(ctx, "supergiants", X(3.9), Y(5.6) + 14, "#9aa5b1", 10, "center");
    label(ctx, "white dwarfs", X(4.2), Y(-3.2), "#9aa5b1", 10, "center");
    ctx.globalAlpha = 0.18; ctx.fillStyle = "#cfe1ff"; ctx.beginPath(); ctx.ellipse(X(4.15), Y(-2.6), Math.abs(X(3.8) - X(4.5)) / 2, Math.abs(Y(-1.6) - Y(-3.9)) / 2, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
    // full track (faint), then travelled part
    const wps = s.track.waypoints;
    ctx.lineWidth = 1.5; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(231,226,214,0.28)"; ctx.setLineDash([3, 4]); ctx.beginPath();
    wps.forEach((wp, i) => { const x = X(wp.logT), y = Y(wp.logL); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = PALETTE.primary; ctx.lineWidth = 2.5; ctx.beginPath();
    const steps = 160;
    for (let i = 0; i <= steps; i++) { const q = (pRef.current * i) / steps; const tp = trackPosition(s.track, q); const x = X(tp.logT), y = Y(tp.logL); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    // star marker
    const cur = trackPosition(s.track, pRef.current);
    const cx = X(cur.logT), cy = Y(cur.logL);
    const Rr = Math.sqrt(Math.pow(10, cur.logL)) / Math.pow(Math.pow(10, cur.logT) / TSUN_K, 2);
    const rpx = Math.max(4, Math.min(16, 4 + Math.log10(Math.max(0.01, Rr) * 100) * 2.6));
    const col = teffColor(Math.pow(10, cur.logT));
    glow(ctx, cx, cy, rpx * 3 + Math.sin(t * 3) * 1.5, col, 0.55);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(cx, cy, rpx, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1; ctx.stroke();
    // Sun reference
    ctx.fillStyle = "#e3a445"; ctx.beginPath(); ctx.arc(X(Math.log10(TSUN_K)), Y(0), 2.5, 0, Math.PI * 2); ctx.fill(); label(ctx, "☉ now", X(Math.log10(TSUN_K)) + 5, Y(0) - 8, "#e3a445", 9);
  }, playing);

  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const y = (e.clientY - r.top) * e.currentTarget.clientHeight / Math.max(1, r.height);
    const fy = (y - 22) / Math.max(1, e.currentTarget.clientHeight - 52);
    const ll = LL_MAX - fy * (LL_MAX - LL_MIN);
    // pick the mass whose main-sequence luminosity matches the tapped height (main-sequence band only, 0.1-60 Msun)
    const lo = msLuminosity(0.1), hi = msLuminosity(60);
    const target = Math.pow(10, Math.max(Math.log10(lo), Math.min(Math.log10(hi), ll)));
    let a = 0.1, b = 60; for (let i = 0; i < 40; i++) { const m = Math.sqrt(a * b); if (msLuminosity(m) < target) a = m; else b = m; }
    setMass(Number(Math.sqrt(a * b).toFixed(2))); setP(0.02); pRef.current = 0.02; setPlaying(false);
  };

  const cls = spectralClass(Math.pow(10, trackPosition(track, 0.15).logT));
  const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1 touch-none" onPointerDown={onTap} aria-label="Hertzsprung-Russell diagram" />
      <div className="max-h-[46%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 chip-row">
          {CLASSES.map((c) => <button key={c} type="button" className={`${btn} ${Math.abs(CLASS_MASS[c] - mass) < 1e-6 ? "border-primary text-primary" : ""}`} onClick={() => { setMass(CLASS_MASS[c]); setP(0.02); pRef.current = 0.02; setPlaying(false); }}>{c}</button>)}
          <button type="button" className={btn} onClick={() => { setMass(0.05); setP(0.5); pRef.current = 0.5; setPlaying(false); }}>brown</button>
        </div>
        <label className="flex items-center gap-2"><span className="w-20 shrink-0 text-muted">Mass {mass.toPrecision(2)} M☉</span>
          <input className="min-h-11 min-w-0 flex-1" type="range" min={Math.log10(0.02)} max={Math.log10(60)} step={0.01} value={Math.log10(mass)} onChange={(e) => { setMass(Number(Math.pow(10, Number(e.target.value)).toPrecision(2))); setP(0.02); pRef.current = 0.02; setPlaying(false); }} aria-label="Initial mass" /></label>
        <div className="flex items-center gap-2"><button type="button" className={`${btn} w-16`} onClick={() => { if (p >= 1) { setP(0); pRef.current = 0; } setPlaying((v) => !v); }}>{playing ? "Pause" : "Play"}</button>
          <input className="min-h-11 min-w-0 flex-1" type="range" min={0} max={1} step={0.001} value={p} onChange={(e) => { setP(Number(e.target.value)); pRef.current = Number(e.target.value); setPlaying(false); }} aria-label="Life progress" /></div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
          <span className="text-muted">Phase</span><span>{PHASE_NAMES[pos.phase]}</span>
          <span className="text-muted">Age</span><span>{formatAge(pos.ageMyr)}</span>
          <span className="text-muted">Teff · class</span><span>{Math.round(teff).toLocaleString()} K · {spectralClass(teff)}{inInstabilityStrip(pos.logT, pos.logL) ? " · in instability strip (pulsating)" : ""}</span>
          <span className="text-muted">Luminosity · radius</span><span>{L >= 100 ? Math.round(L).toLocaleString() : L.toPrecision(3)} L☉ · {R >= 10 ? Math.round(R) : R.toPrecision(2)} R☉</span>
          <span className="text-muted">Fate</span><span>{track.fate}</span>
        </div>
        <p className="text-xs leading-snug text-muted">{pos.label ? <span className="text-fg">{pos.label}. </span> : null}{track.fateText} Tap the diagram to choose a main-sequence mass (starting class {cls}). Tracks are schematic, not stellar-evolution models; ages are approximate.</p>
      </div>
    </div>
  );
}
