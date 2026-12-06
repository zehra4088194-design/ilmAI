import { useEffect, useRef, useState } from "react";
import { jeansMass, eddingtonLuminosity, msLuminosity, eddingtonRatioMS, wdRadius, CHANDRA, CARBON_IGNITION_WD, TOV_RANGE, DEUTERIUM_LIMIT_MSUN, HYDROGEN_LIMIT_MSUN, neutrinoBurstEnergy, neutrinoCount, detectorEvents, HEAVIEST_NS } from "@/modules/astro/physics";
import { useCanvasLoop } from "./use-canvas";
import { glow, label, fmtSci, hash01, PALETTE } from "./viz";

type Sub = "ruler" | "calc" | "wd" | "nu";
const SUBS: Array<[Sub, string]> = [["ruler", "Mass ruler"], ["calc", "Jeans & Eddington"], ["wd", "White-dwarf lab"], ["nu", "Neutrino burst"]];
const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";

export function LimitsView({ onWd }: { onWd: (mass: number, exploded: boolean) => void }) {
  const [sub, setSub] = useState<Sub>("ruler");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="chip-row shrink-0 gap-1.5 border-b border-border bg-surface px-3 py-1.5">
        {SUBS.map(([id, name]) => <button key={id} type="button" className={`${btn} shrink-0 ${sub === id ? "border-primary text-primary" : ""}`} onClick={() => setSub(id)}>{name}</button>)}
      </div>
      <div className="min-h-0 flex-1">{sub === "ruler" ? <Ruler /> : sub === "calc" ? <Calc /> : sub === "wd" ? <WdLab onWd={onWd} /> : <Neutrinos />}</div>
    </div>
  );
}

// ---------------------------------------------------------------- ruler

const MARKS = [
  { m: DEUTERIUM_LIMIT_MSUN, name: "Deuterium limit", text: "~13 Jupiter masses (0.0124 M☉): below this an object only ever looks like a planet; above it burns deuterium briefly (brown dwarf)." },
  { m: HYDROGEN_LIMIT_MSUN, name: "Hydrogen limit", text: "~0.075 M☉ (~75–80 Jupiter masses): the core gets hot enough for sustained hydrogen fusion, so it's a true star." },
  { m: 0.35, name: "Fully convective", text: "Below ~0.35 M☉ stars are fully convective: they stay on the Hayashi track and burn all their hydrogen." },
  { m: 1.0, name: "Sun", text: "1 M☉ = 1.989×10³⁰ kg. Ends as a ~0.55–0.6 M☉ white dwarf." },
  { m: CHANDRA, name: "Chandrasekhar", text: "~1.44 M☉ (1.4558 for μe=2): maximum white-dwarf mass. Electron degeneracy pressure gives way." },
  { m: 2.5, name: "TOV limit", text: "Neutron stars top out at ~2.2–2.9 M☉ (the Tolman-Oppenheimer-Volkoff limit; equation of state unknown). Heaviest measured ~2.35 M☉ (PSR J0952-0607, as of 2026, approximate)." },
  { m: 8, name: "Core-collapse", text: "~8–10 M☉ and above ignite carbon and eventually collapse as supernovae (boundary model-dependent)." },
  { m: 20, name: "Black-hole fate", text: "Above roughly 20 M☉ the remnant tends to be a black hole (approximate; depends on metallicity and mass loss)." },
  { m: 150, name: "Eddington cap", text: "Radiation pressure nears gravity: stars above ~100–200 M☉ are rare and shed mass fast. R136a1 started near ~200 M☉." },
];
const MR_MIN = 0.001, MR_MAX = 250;

function Ruler() {
  const [sel, setSel] = useState(4);
  const live = useRef({ sel });
  useEffect(() => { live.current = { sel }; });
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const l = 16, r = w - 16, y0 = h * 0.58;
    const X = (m: number) => l + (Math.log10(m / MR_MIN) / Math.log10(MR_MAX / MR_MIN)) * (r - l);
    const bands: Array<[number, number, string, string]> = [[MR_MIN, DEUTERIUM_LIMIT_MSUN, "#3a4650", "planets"], [DEUTERIUM_LIMIT_MSUN, HYDROGEN_LIMIT_MSUN, "#7a4a32", "brown dwarfs"], [HYDROGEN_LIMIT_MSUN, MR_MAX, "#2f4f6f", "stars"]];
    for (const [a, b, c, n] of bands) { ctx.fillStyle = c; ctx.fillRect(X(a), y0 - 9, X(b) - X(a), 18); label(ctx, n, (X(a) + X(b)) / 2, y0, "#e7e2d6", 10, "center"); }
    ctx.fillStyle = "rgba(235,87,87,0.7)"; ctx.fillRect(X(TOV_RANGE[0]), y0 + 11, X(TOV_RANGE[1]) - X(TOV_RANGE[0]), 5); label(ctx, "TOV band 2.2–2.9", X(2.55), y0 + 26, "#eb5757", 9, "center");
    for (const e of [-3, -2, -1, 0, 1, 2]) { const x = X(Math.pow(10, e)); ctx.fillStyle = PALETTE.muted; ctx.fillRect(x, y0 + 38, 1, 5); label(ctx, `${Math.pow(10, e)}`, x, y0 + 52, PALETTE.muted, 9, "center"); }
    label(ctx, "Mass (M☉, log scale)", w / 2, y0 + 68, PALETTE.muted, 10, "center");
    MARKS.forEach((m, i) => {
      const x = X(m.m), up = i % 3, top = y0 - 24 - up * 26, on = live.current.sel === i;
      ctx.strokeStyle = on ? PALETTE.primary : "#4a5560"; ctx.lineWidth = on ? 2 : 1; ctx.beginPath(); ctx.moveTo(x, y0 - 9); ctx.lineTo(x, top + 6); ctx.stroke();
      glow(ctx, x, y0, on ? 14 + Math.sin(t * 4) * 2 : 7, on ? PALETTE.primary : "#9aa5b1", 0.7);
      const align: CanvasTextAlign = x > w - 70 ? "right" : x < 70 ? "left" : "center";
      label(ctx, m.name, x, top, on ? PALETTE.primary : PALETTE.fg, 10, align);
    });
  });
  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect(); const px = e.clientX - rect.left, w = rect.width, l = 16, r = w - 16;
    const m = MR_MIN * Math.pow(MR_MAX / MR_MIN, (px - l) / (r - l));
    let best = 0, d = 1e9; MARKS.forEach((k, i) => { const dd = Math.abs(Math.log(k.m / m)); if (dd < d) { d = dd; best = i; } }); setSel(best);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1 touch-none" onPointerDown={onTap} aria-label="Ruler of mass thresholds" />
      <div className="max-h-[46%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <div className="chip-row gap-1.5">{MARKS.map((m, i) => <button key={m.name} type="button" className={`${btn} shrink-0 ${sel === i ? "border-primary text-primary" : ""}`} onClick={() => setSel(i)}>{m.name}</button>)}</div>
        <p className="text-xs leading-snug"><b>{MARKS[sel].name}.</b> {MARKS[sel].text}</p>
        <p className="text-xs text-muted">Tap the ruler or a chip. Neutron-star and BH boundaries are approximate (as of Dec 2026).</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Jeans + Eddington

function Calc() {
  const [T, setT] = useState(10);
  const [logn, setLogn] = useState(4);
  const [m, setM] = useState(50);
  const mj = jeansMass(T, Math.pow(10, logn));
  const lEdd = eddingtonLuminosity(m), lMs = msLuminosity(m), ratio = eddingtonRatioMS(m);
  const row = "flex items-center gap-2";
  return (
    <div className="h-full overflow-y-auto p-3 text-sm">
      <section className="mb-4 space-y-2 rounded-xl border border-border bg-surface p-3">
        <h3 className="font-semibold">Jeans mass: will this cloud collapse?</h3>
        <label className={row}><span className="w-32 shrink-0 text-muted">T = {T} K</span><input className="min-h-11 min-w-0 flex-1" type="range" min={5} max={200} value={T} onChange={(e) => setT(Number(e.target.value))} aria-label="Temperature" /></label>
        <label className={row}><span className="w-32 shrink-0 text-muted">n = 10^{logn.toFixed(1)} cm⁻³</span><input className="min-h-11 min-w-0 flex-1" type="range" min={1} max={8} step={0.1} value={logn} onChange={(e) => setLogn(Number(e.target.value))} aria-label="Number density" /></label>
        <p className="text-lg font-semibold text-primary">M_J ≈ {mj >= 100 ? Math.round(mj).toLocaleString() : mj.toPrecision(2)} M☉</p>
        <p className="text-xs leading-snug text-muted">A clump heavier than M_J collapses under gravity; lighter ones are held up by thermal pressure. Warm, thin gas needs huge masses to collapse; cold dense cores (10 K, 10⁴ cm⁻³) need only a few M☉, and the Jeans mass falls as collapse proceeds, so clouds fragment into many stars. Mean molecular weight 2.33 (molecular gas); turbulence and magnetic fields ignored.</p>
      </section>
      <section className="space-y-2 rounded-xl border border-border bg-surface p-3">
        <h3 className="font-semibold">Eddington limit: how bright can a star be?</h3>
        <label className={row}><span className="w-32 shrink-0 text-muted">M = {m} M☉</span><input className="min-h-11 min-w-0 flex-1" type="range" min={1} max={300} value={m} onChange={(e) => setM(Number(e.target.value))} aria-label="Stellar mass" /></label>
        <p className="text-xs">L_Edd = {fmtSci(lEdd)} L☉ · main-sequence L = {fmtSci(lMs)} L☉ · L/L_Edd = <b className={ratio > 0.8 ? "text-danger" : ""}>{ratio.toFixed(2)}</b></p>
        <div className="h-3 overflow-hidden rounded bg-surface-2"><div className="h-full" style={{ width: `${Math.min(100, ratio * 100)}%`, background: ratio > 0.8 ? PALETTE.danger : PALETTE.primary }} /></div>
        <p className="text-xs leading-snug text-muted">L_Edd = 4πGMm_p c/σ_T ≈ 3.3×10⁴ (M/M☉) L☉. Stars on the main sequence approach it above ~50 M☉ and drive strong winds; this simple mass-luminosity relation flattens just under the limit. Real very massive stars are cut off near 100–200 M☉.</p>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- white dwarf lab

function WdLab({ onWd }: { onWd: (mass: number, exploded: boolean) => void }) {
  const [mass, setMass] = useState(1.0);
  const [boom, setBoom] = useState<number | null>(null); // time of explosion
  const [auto, setAuto] = useState(false);
  const live = useRef({ mass, boom, auto });
  useEffect(() => { live.current = { mass, boom, auto }; });
  useEffect(() => { onWd(mass, boom !== null); }, [mass, boom, onWd]);
  const tRef = useRef(0);
  const massRef = useRef(mass);
  useEffect(() => { massRef.current = mass; }, [mass]);
  const draw = useCanvasLoop((ctx, w, h, t, dt) => {
    tRef.current = t;
    const s = live.current;
    if (s.auto && s.boom === null && dt > 0) {
      const nm = Math.min(CARBON_IGNITION_WD, massRef.current + dt * 0.03);
      massRef.current = nm; setMass(nm);
      if (nm >= CARBON_IGNITION_WD) { setBoom(t); setAuto(false); }
    }
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    // left: R(M) curve; right: star scene
    const split = w * 0.46;
    const pad = { l: 38, r: 8, t: 20, b: 28 };
    const X = (m: number) => pad.l + (m / 1.5) * (split - pad.l - pad.r);
    const Y = (r: number) => pad.t + (1 - r / 0.02) * (h - pad.t - pad.b);
    ctx.strokeStyle = "#1c242c"; for (const r of [0, 0.005, 0.01, 0.015, 0.02]) { ctx.beginPath(); ctx.moveTo(pad.l, Y(r)); ctx.lineTo(split - pad.r, Y(r)); ctx.stroke(); label(ctx, r.toFixed(3), pad.l - 4, Y(r), PALETTE.muted, 9, "right"); }
    for (const m of [0, 0.5, 1, 1.44]) label(ctx, `${m}`, X(m), h - pad.b + 11, PALETTE.muted, 9, "center");
    label(ctx, "WD mass (M☉)", split / 2, h - 6, PALETTE.muted, 10, "center");
    label(ctx, "Radius (R☉)", pad.l, 10, PALETTE.muted, 10, "left");
    ctx.strokeStyle = PALETTE.primary; ctx.lineWidth = 2; ctx.beginPath();
    for (let m = 0.15; m <= CHANDRA - 0.003; m += 0.01) { const x = X(m), y = Y(Math.min(0.02, wdRadius(m))); if (m === 0.15) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.strokeStyle = PALETTE.danger; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X(CHANDRA), pad.t); ctx.lineTo(X(CHANDRA), h - pad.b); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, "M_Ch 1.44", X(CHANDRA) - 3, pad.t + 8, PALETTE.danger, 9, "right");
    label(ctx, "ignites 1.38", X(CARBON_IGNITION_WD) - 3, pad.t + 22, "#f2994a", 9, "right");
    const m = massRef.current, rr = Math.min(0.02, wdRadius(m));
    glow(ctx, X(m), Y(rr), 10, "#cfe1ff", 0.9);
    // scene
    const sx = split + (w - split) / 2, sy = h * 0.5, scale = (w - split) * 0.2;
    const wdr = 6 + (rr / 0.0112) * 12;
    const b = s.boom !== null ? t - s.boom : -1;
    if (b < 0) {
      // companion + stream
      const cx = sx + (w - split) * 0.3, cy = sy - h * 0.18;
      glow(ctx, cx, cy, scale * 1.4, "#ff7a45", 0.8); ctx.fillStyle = "#ff7a45"; ctx.beginPath(); ctx.arc(cx, cy, scale * 0.8, 0, Math.PI * 2); ctx.fill();
      label(ctx, "companion (giant)", cx, cy - scale * 1.1, PALETTE.muted, 9, "center");
      for (let i = 0; i < 14; i++) { const f = (t * 0.5 + i / 14) % 1; const x = cx + (sx - cx) * f + Math.sin(f * 6 + i) * 4, y = cy + (sy - cy) * f; ctx.fillStyle = `rgba(255,200,120,${0.8 - f * 0.4})`; ctx.fillRect(x, y, 2, 2); }
      glow(ctx, sx, sy, wdr * 2.8, "#cfe1ff", 0.55); ctx.fillStyle = "#dfeaff"; ctx.beginPath(); ctx.arc(sx, sy, wdr, 0, Math.PI * 2); ctx.fill();
      label(ctx, `white dwarf ${m.toFixed(2)} M☉`, sx, sy + wdr + 16, PALETTE.fg, 11, "center");
    } else {
      const rad = Math.min(1, b / 2.4);
      glow(ctx, sx, sy, 20 + rad * (w - split) * 0.7, `rgba(255,${230 - rad * 120 | 0},${160 - rad * 100 | 0},1)`, 1 - rad * 0.7);
      for (let i = 0; i < 40; i++) { const a = hash01(i) * 6.283, d = rad * (w - split) * (0.15 + hash01(i + 9) * 0.35); ctx.fillStyle = `rgba(255,${180 + hash01(i) * 70 | 0},120,${1 - rad})`; ctx.fillRect(sx + Math.cos(a) * d, sy + Math.sin(a) * d, 2, 2); }
      label(ctx, "Type Ia supernova: no remnant", sx, sy + 70, "#fff0c8", 11, "center");
    }
  }, auto || boom !== null);
  const exploded = boom !== null;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="White dwarf radius versus mass" />
      <div className="max-h-[44%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <div className="flex gap-2">
          <button type="button" className={`${btn} flex-1`} disabled={exploded} onClick={() => { const nm = Math.min(CARBON_IGNITION_WD, mass + 0.04); setMass(nm); if (nm >= CARBON_IGNITION_WD) setBoom(tRef.current); }}>Accrete +0.04 M☉</button>
          <button type="button" className={`${btn} ${auto ? "border-primary text-primary" : ""}`} disabled={exploded} onClick={() => setAuto((v) => !v)}>{auto ? "Stop" : "Auto"}</button>
          <button type="button" className={btn} onClick={() => { setMass(1.0); massRef.current = 1.0; setBoom(null); setAuto(false); }}>Reset</button>
        </div>
        <p className="text-xs leading-snug">{exploded ? `Carbon ignited at ${CARBON_IGNITION_WD} M☉, just under the Chandrasekhar mass: the whole white dwarf was destroyed in seconds, leaving ~0.6 M☉ of radioactive Ni-56 to power the light curve.` : `Mass ${mass.toFixed(2)} M☉, radius ${(wdRadius(mass) * 109.1).toFixed(2)} R⊕ (Earth radii). It shrinks as it gains mass: more mass, smaller star. At M_Ch the radius would reach zero; before that, carbon ignites.`}</p>
        <p className="text-xs text-muted">Nauenberg mass-radius relation for a carbon-oxygen WD (μe = 2). Above M_Ch a collapsing core becomes a neutron star, held up to ~{TOV_RANGE[0]}–{TOV_RANGE[1]} M☉ (heaviest measured {HEAVIEST_NS.mass} M☉); heavier cores become black holes.</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- neutrinos

function Neutrinos() {
  const [dist, setDist] = useState(168000);
  const [go, setGo] = useState<number | null>(null);
  const tRef = useRef(0);
  const live = useRef({ go });
  useEffect(() => { live.current = { go }; });
  const E = neutrinoBurstEnergy(), N = neutrinoCount(E);
  const events = detectorEvents(dist);
  const draw = useCanvasLoop((ctx, w, h, t) => {
    tRef.current = t;
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.5, R0 = Math.min(w, h) * 0.07;
    const g = live.current.go;
    const a = g === null ? -1 : t - g;
    // core
    if (a < 0) { glow(ctx, cx, cy, R0 * 2.4, "#cfd8dc", 0.35 + 0.1 * Math.sin(t * 4)); ctx.fillStyle = "#cfd8dc"; ctx.beginPath(); ctx.arc(cx, cy, R0, 0, Math.PI * 2); ctx.fill(); label(ctx, "Iron core, ready to collapse", cx, cy + R0 + 20, PALETTE.muted, 11, "center"); return; }
    const collapse = Math.min(1, a / 0.8), burst = Math.max(0, a - 0.8);
    const r = R0 * (1 - 0.8 * collapse);
    ctx.fillStyle = "#e7f0ff"; ctx.beginPath(); ctx.arc(cx, cy, Math.max(3, r), 0, Math.PI * 2); ctx.fill();
    label(ctx, collapse < 1 ? "core collapses in < 1 s" : "proto-neutron star: ~12 km, ~10^11 K", cx, cy + R0 + 24, PALETTE.fg, 11, "center");
    if (burst > 0) {
      const rad = Math.min(Math.max(w, h), burst * 160);
      ctx.strokeStyle = `rgba(120,200,255,${Math.max(0, 1 - burst / 4)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 90; i++) { const ang = hash01(i) * 6.283, d = rad * (0.2 + hash01(i + 5) * 0.8); ctx.fillStyle = `rgba(150,215,255,${0.9 * Math.max(0, 1 - burst / 5)})`; ctx.fillRect(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d, 2, 2); }
      label(ctx, "neutrinos escape; light is trapped for hours", cx, 18, "#8fd3ff", 11, "center");
      if (burst > 1.2) { const rr = (burst - 1.2) * 28; ctx.strokeStyle = `rgba(255,190,110,${Math.max(0, 0.7 - burst / 12)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, Math.min(rr, R0 * 6), 0, Math.PI * 2); ctx.stroke(); label(ctx, "shock (hours later)", cx, cy - R0 * 6 - 8, "#ffbe6e", 10, "center"); }
    }
  }, go !== null);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Core-collapse neutrino burst" />
      <div className="max-h-[48%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        <button type="button" className={`${btn} w-full border-primary text-primary`} onClick={() => setGo(tRef.current)}>{go === null ? "Collapse the core" : "Replay"}</button>
        <p className="text-xs leading-snug">Binding energy radiated ≈ <b>{fmtSci(E)} J</b> ({fmtSci(E * 1e7)} erg): about {fmtSci(N)} neutrinos of ~12 MeV in ~10 s. This is ~99% of the collapse energy and outshines the whole visible Universe in light during those seconds.</p>
        <label className="flex items-center gap-2 text-xs"><span className="w-32 shrink-0 text-muted">Distance {dist >= 1000 ? `${(dist / 1000).toFixed(dist < 10000 ? 1 : 0)}k` : dist} ly</span><input className="min-h-11 min-w-0 flex-1" type="range" min={Math.log10(300)} max={Math.log10(3e6)} step={0.01} value={Math.log10(dist)} onChange={(e) => setDist(Math.round(Math.pow(10, Number(e.target.value))))} aria-label="Distance to the supernova" /></label>
        <p className="text-xs leading-snug">A Super-Kamiokande-class detector would record ≈ <b>{events >= 100 ? Math.round(events).toLocaleString() : events.toFixed(1)}</b> events (~7,000 at 10 kpc). SN 1987A (168,000 ly): just 24 neutrinos in the 1980s detectors, ~3 hours before the light.</p>
        <p className="text-xs text-muted">Event rate is a simple 1/d² scaling for a 22.5 kt water detector; approximate.</p>
      </div>
    </div>
  );
}
