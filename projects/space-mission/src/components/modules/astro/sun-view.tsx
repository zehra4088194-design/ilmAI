import { useEffect, useMemo, useRef, useState } from "react";
import { SUN, sunspotCycle, cmeTransitHours, noaaGScale } from "@/modules/astro/physics";
import { generateRegions, flareProbability, bestGuess, scoreGuess } from "@/modules/astro/missions";
import { useCanvasLoop } from "./use-canvas";
import { glow, label, hash01, PALETTE } from "./viz";

type Sub = "interior" | "cycle" | "flares" | "cme" | "helio" | "earth";
const SUBS: Array<[Sub, string]> = [["interior", "Interior"], ["cycle", "Sunspot cycle"], ["flares", "Flares"], ["cme", "CME"], ["helio", "Heliosphere"], ["earth", "Earth & aurora"]];
const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";

export function SunView({ onFlare }: { onFlare: (correct: number, answered: number) => void }) {
  const [sub, setSub] = useState<Sub>("interior");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="chip-row shrink-0 gap-1.5 border-b border-border bg-surface px-3 py-1.5">
        {SUBS.map(([id, name]) => <button key={id} type="button" className={`${btn} shrink-0 ${sub === id ? "border-primary text-primary" : ""}`} onClick={() => setSub(id)}>{name}</button>)}
      </div>
      <div className="min-h-0 flex-1">
        {sub === "interior" ? <Interior /> : sub === "cycle" ? <Cycle /> : sub === "flares" ? <Flares onFlare={onFlare} /> : sub === "cme" ? <Cme /> : sub === "helio" ? <Helio /> : <Earth />}
      </div>
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="max-h-[44%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">{children}</div>;
}

function photosphere(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, t: number) {
  glow(ctx, cx, cy, R * 1.9, "#ff9a3c", 0.28);
  const g = ctx.createRadialGradient(cx - R * 0.2, cy - R * 0.2, R * 0.1, cx, cy, R);
  g.addColorStop(0, "#fff0b0"); g.addColorStop(0.7, "#ffc45a"); g.addColorStop(1, "#e08a2c");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
  ctx.globalAlpha = 0.12; ctx.fillStyle = "#a85a10";
  for (let i = 0; i < 70; i++) { const a = hash01(i) * 6.283, d = Math.sqrt(hash01(i + 3)) * R, s = R * 0.05 * (0.6 + hash01(i + 9)) * (1 + 0.15 * Math.sin(t * 0.8 + i)); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, s, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore(); ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- interior

const SUN_LAYERS = [
  { name: "Core", r0: 0, r1: 0.25, color: "#fff4c0", text: `0–0.25 R☉. ${SUN.coreTempMK} million K, ~${SUN.coreDensityGcc} g/cm³. Fusion (pp chain; CNO ~1%) here: ~${(SUN.massConvertedTonnesPerS / 1e6).toFixed(1)} million tonnes of mass become energy every second, from ~600 million tonnes of hydrogen fused.` },
  { name: "Radiative zone", r0: 0.25, r1: 0.713, color: "#f2b64b", text: "0.25–0.71 R☉. Energy flows outward as photons random-walking through dense plasma, taking ~10⁴–10⁵ (estimates up to ~170,000) years to emerge. Neutrinos leave in ~2 seconds." },
  { name: "Tachocline", r0: 0.69, r1: 0.74, color: "#ffffff", text: "A thin shear layer at ~0.71 R☉ where the rigidly rotating interior meets the differentially rotating convection zone; likely seat of the solar dynamo." },
  { name: "Convective zone", r0: 0.713, r1: 1, color: "#e0762a", text: "0.71–1 R☉ (the outer 29% by radius). Hot plasma rises, cools and sinks in giant cells; granules at the surface are the tops of these cells, ~1,000 km across." },
  { name: "Photosphere", r0: 1, r1: 1.0, color: "#ffd070", text: "The visible surface, ~500 km thick at 5,772 K (effective). Sunspots (~3,800 K) and faculae appear here. Where the Sun turns transparent to light." },
  { name: "Chromosphere", r0: 1, r1: 1.0, color: "#ff5a6a", text: "~2,000 km above the photosphere; temperature rises from ~4,000 K to ~25,000 K. Seen as a red rim at total eclipses (H-alpha 656 nm); spicules leap up through it." },
  { name: "Corona", r0: 1, r1: 1.0, color: "#cfe1ff", text: "The extended outer atmosphere, 1–3 million K (peaks at several MK in flares), ~200× hotter than the surface, the coronal heating problem. Visible in eclipses; source of the solar wind." },
];

function Interior() {
  const [sel, setSel] = useState(0);
  const live = useRef({ sel });
  useEffect(() => { live.current = { sel }; });
  const photon = useRef({ x: 0, y: 0, k: 0, carry: 0 });
  const draw = useCanvasLoop((ctx, w, h, t, dt) => {
    ctx.fillStyle = "#050608"; ctx.fillRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.34, cx = w / 2, cy = h / 2;
    // corona + chromosphere
    const rays = 36; ctx.globalAlpha = 0.18; ctx.strokeStyle = "#cfe1ff"; ctx.lineWidth = 2;
    for (let i = 0; i < rays; i++) { const a = (i / rays) * 6.283 + hash01(i) * 0.1, len = R * (0.35 + hash01(i + 1) * 0.5) * (1 + 0.05 * Math.sin(t + i)); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a) * (R + len), cy + Math.sin(a) * (R + len)); ctx.stroke(); }
    ctx.globalAlpha = 1; glow(ctx, cx, cy, R * 1.7, "#bcd4ff", 0.14);
    ctx.strokeStyle = "#ff5a6a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R + 2, 0, Math.PI * 2); ctx.stroke();
    // right side photosphere, left side cutaway
    photosphere(ctx, cx, cy, R, t);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cx, h); ctx.clip();
    const lay: Array<[number, string]> = [[1, "#e0762a"], [0.713, "#f2b64b"], [0.25, "#fff4c0"]];
    for (const [r, c] of lay) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, R * r, 0, Math.PI * 2); ctx.fill(); }
    // convection cells
    ctx.strokeStyle = "rgba(90,30,0,0.55)"; ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { const a = Math.PI / 2 + (i / 14) * Math.PI + 0.1, rr = R * (0.77 + 0.1 * Math.sin(t * 1.5 + i * 2)); const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; ctx.beginPath(); ctx.arc(x, y, R * 0.05, 0, Math.PI * 2); ctx.stroke(); }
    // photon random walk in the radiative zone
    const p = photon.current;
    p.carry += dt * 180;
    const steps = Math.floor(p.carry); p.carry -= steps;
    if (dt > 0) { for (let s = 0; s < steps; s++) { p.x += (Math.random() - 0.5) * R * 0.05; p.y += (Math.random() - 0.5) * R * 0.05; p.k++; if (Math.hypot(p.x, p.y) > R * 0.7) { p.x = 0; p.y = 0; p.k = 0; } } }
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(cx + p.x, cy + p.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#7ad7ff"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx - R * 1.35, cy - R * 0.25); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, "ν", cx - R * 1.38, cy - R * 0.32, "#7ad7ff", 14, "center");
    ctx.restore();
    ctx.strokeStyle = "#07090c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    const sl = live.current.sel;
    if (sl <= 3) { const L = SUN_LAYERS[sl]; ctx.strokeStyle = PALETTE.primary; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R * (L.r1 === 0 ? 0.01 : (L.r0 + L.r1) / 2), Math.PI / 2, Math.PI * 1.5); ctx.stroke(); }
    label(ctx, "cutaway (not all layers to scale)", cx, 14, PALETTE.muted, 10, "center");
  });
  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const R = Math.min(r.width, r.height) * 0.34;
    const d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / R;
    if (d < 0.25) setSel(0); else if (d < 0.69) setSel(1); else if (d < 0.74) setSel(2); else if (d < 1) setSel(3); else if (d < 1.03) setSel(4); else if (d < 1.1) setSel(5); else setSel(6);
  };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1 touch-none" onPointerDown={onTap} aria-label="Cutaway of the Sun" />
      <Panel>
        <div className="chip-row gap-1.5">{SUN_LAYERS.map((l, i) => <button key={l.name} type="button" className={`${btn} shrink-0 ${sel === i ? "border-primary text-primary" : ""}`} onClick={() => setSel(i)}>{l.name}</button>)}</div>
        <p className="text-xs leading-snug"><b style={{ color: SUN_LAYERS[sel].color }}>{SUN_LAYERS[sel].name}.</b> {SUN_LAYERS[sel].text}</p>
        <p className="text-xs text-muted">Tap a layer. Light from the surface reaches Earth in 8 min 20 s.</p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- cycle

function Cycle() {
  const TODAY = 0.64; // Cycle 25 began Dec 2019: Dec 2026 is ~7 yr into an ~11-yr cycle
  const [phase, setPhase] = useState(TODAY);
  const live = useRef({ phase });
  useEffect(() => { live.current = { phase }; });
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const ph = live.current.phase;
    const R = Math.min(w * 0.3, h * 0.28), cx = w * 0.5, cy = h * 0.3;
    photosphere(ctx, cx, cy, R, t);
    const n = Math.round(sunspotCycle(ph) / 5);
    const latMean = 30 - 25 * ph; // Sporer's law: spots appear near +-30 deg and drift to the equator
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.clip();
    for (let i = 0; i < n * 2; i++) {
      const hemi = i % 2 ? 1 : -1, pair = i >> 1;
      const lat = (latMean + (hash01(pair * 3.1 + 1) - 0.5) * 12) * hemi * (Math.PI / 180), lon0 = hash01(pair * 7.7 + 2) * 6.283, lon = lon0 + t * 0.35;
      const c = Math.cos(lon); if (c <= 0.05) continue;
      const x = cx + R * Math.cos(lat) * Math.sin(lon), y = cy - R * Math.sin(lat), sz = R * 0.03 * (0.8 + hash01(pair + 4)) * (0.4 + c * 0.6);
      ctx.fillStyle = "#2a1408"; ctx.beginPath(); ctx.ellipse(x, y, sz * c + 0.5, sz, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#7a3a12"; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(x, y, sz * 1.9 * c + 0.5, sz * 1.9, 0, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
    }
    ctx.restore();
    label(ctx, `~${n * 2} spot groups visible (illustrative)`, cx, cy + R + 14, PALETTE.muted, 10, "center");
    // cycle plot
    const pl = 34, pr = w - 12, pt = h * 0.3 + R + 34, pb = h - 28;
    const X = (p: number) => pl + p * (pr - pl), Y = (v: number) => pb - (v / 200) * (pb - pt);
    ctx.strokeStyle = "#1c242c"; for (const v of [0, 50, 100, 150, 200]) { ctx.beginPath(); ctx.moveTo(pl, Y(v)); ctx.lineTo(pr, Y(v)); ctx.stroke(); label(ctx, `${v}`, pl - 4, Y(v), PALETTE.muted, 9, "right"); }
    ctx.strokeStyle = PALETTE.primary; ctx.lineWidth = 2; ctx.beginPath();
    for (let p = 0; p <= 1.001; p += 0.01) { const x = X(p), y = Y(sunspotCycle(p)); if (p === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.setLineDash([3, 3]); ctx.strokeStyle = "#6fcf97"; ctx.beginPath(); ctx.moveTo(X(TODAY), pt); ctx.lineTo(X(TODAY), pb); ctx.stroke(); ctx.setLineDash([]);
    label(ctx, "Dec 2026", X(TODAY) + 3, pt + 6, "#6fcf97", 9);
    glow(ctx, X(ph), Y(sunspotCycle(ph)), 9, "#fff", 0.9);
    label(ctx, "Smoothed sunspot number, one idealised ~11-year cycle (years 0–11)", w / 2, h - 8, PALETTE.muted, 10, "center");
  });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Sunspot cycle" />
      <Panel>
        <label className="flex items-center gap-2"><span className="w-24 shrink-0 text-muted">Year {(phase * 11).toFixed(1)}</span><input className="min-h-11 min-w-0 flex-1" type="range" min={0} max={1} step={0.005} value={phase} onChange={(e) => setPhase(Number(e.target.value))} aria-label="Cycle phase" /></label>
        <p className="text-xs leading-snug">Sunspots are cool (~3,800 K), magnetic knots. At minimum there may be none; as the cycle rises they appear near ±30° latitude and migrate toward the equator (Spörer’s law), tracing the “butterfly” pattern. Polarity flips each cycle, so the full magnetic (Hale) cycle is ~22 years.</p>
        <p className="text-xs text-muted">Cycle 25 began Dec 2019 (smoothed SSN 1.8) and peaked at ~161 in Oct 2024 (SILSO). This plot is an idealised shape, not data. Flare and CME rates follow the cycle.</p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- flares + prediction game

function Flares({ onFlare }: { onFlare: (correct: number, answered: number) => void }) {
  const [seed, setSeed] = useState(2026);
  const regions = useMemo(() => generateRegions(seed), [seed]);
  const [sel, setSel] = useState(0);
  const [answers, setAnswers] = useState<Record<number, { guess: string; ok: boolean; at: number }>>({});
  const live = useRef({ regions, sel, answers });
  useEffect(() => { live.current = { regions, sel, answers }; });
  const tRef = useRef(0);
  const answered = Object.keys(answers).length, correct = Object.values(answers).filter((a) => a.ok).length;
  useEffect(() => { onFlare(correct, answered); }, [correct, answered, onFlare]);
  const r = regions[sel];
  const guess = (g: "none" | "C" | "M" | "X") => { if (answers[sel]) return; setAnswers((a) => ({ ...a, [sel]: { guess: g, ok: scoreGuess(g, r.outcome), at: tRef.current } })); };
  const draw = useCanvasLoop((ctx, w, h, t) => {
    tRef.current = t;
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const R = Math.min(w, h) * 0.4, cx = w / 2, cy = h / 2;
    photosphere(ctx, cx, cy, R, t);
    const s = live.current;
    s.regions.forEach((rg, i) => {
      const lat = (rg.lat * Math.PI) / 180, lon = (rg.lon * Math.PI) / 180;
      const x = cx + R * Math.cos(lat) * Math.sin(lon), y = cy - R * Math.sin(lat), size = 4 + Math.sqrt(rg.areaMsh) / 4;
      ctx.fillStyle = "#2a1408"; ctx.beginPath(); ctx.arc(x, y, size * 0.6, 0, 6.283); ctx.fill();
      ctx.strokeStyle = i === s.sel ? "#fff" : "rgba(255,255,255,0.45)"; ctx.lineWidth = i === s.sel ? 2 : 1; ctx.beginPath(); ctx.arc(x, y, size + 3, 0, 6.283); ctx.stroke();
      label(ctx, `${i + 1}`, x, y - size - 10, "#fff", 11, "center");
      const a = s.answers[i];
      if (a) {
        const age = t - a.at; const col = rg.outcome === "X" ? "255,80,60" : rg.outcome === "M" ? "255,160,60" : rg.outcome === "C" ? "255,230,120" : "180,200,255";
        if (rg.outcome !== "none" && age < 3) { glow(ctx, x, y, size * (3 + age * 6), `rgb(${col})`, 1 - age / 3); }
        label(ctx, rg.outcome === "none" ? "quiet" : `${rg.outcome}-class`, x, y + size + 12, a.ok ? "#6fcf97" : "#e36a4a", 10, "center");
      }
    });
  });
  const onTap = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect(); const R = Math.min(rect.width, rect.height) * 0.4;
    let best = -1, d = 40;
    regions.forEach((rg, i) => { const lat = (rg.lat * Math.PI) / 180, lon = (rg.lon * Math.PI) / 180; const x = rect.width / 2 + R * Math.cos(lat) * Math.sin(lon), y = rect.height / 2 - R * Math.sin(lat); const dd = Math.hypot(e.clientX - rect.left - x, e.clientY - rect.top - y); if (dd < d) { d = dd; best = i; } });
    if (best >= 0) setSel(best);
  };
  const a = answers[sel];
  const pC = flareProbability(r.mag, r.areaMsh, "C"), pM = flareProbability(r.mag, r.areaMsh, "M"), pX = flareProbability(r.mag, r.areaMsh, "X");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" onPointerDown={onTap} aria-label="Active regions on the Sun" />
      <Panel>
        <div className="chip-row gap-1.5">{regions.map((rg, i) => <button key={rg.id} type="button" className={`${btn} shrink-0 ${sel === i ? "border-primary text-primary" : ""}`} onClick={() => setSel(i)}>{i + 1}{answers[i] ? (answers[i].ok ? " ✓" : " ✗") : ""}</button>)}</div>
        <p className="text-xs leading-snug"><b>AR {r.noaa}</b>: magnetic class <b>{r.mag}</b>, area {r.areaMsh} millionths of a hemisphere, {r.spots} spots. Largest flare in the next 24 h?</p>
        <div className="flex gap-1.5">{(["none", "C", "M", "X"] as const).map((g) => <button key={g} type="button" className={`${btn} flex-1 ${a?.guess === g ? "border-primary text-primary" : ""}`} disabled={!!a} onClick={() => guess(g)}>{g === "none" ? "Quiet" : `${g}-class`}</button>)}</div>
        {a ? <p className="text-xs">{a.ok ? "Correct" : "Missed"}: it produced <b>{r.outcome === "none" ? "no notable flare" : `an ${r.outcome}-class flare`}</b>. Forecaster’s rule of thumb would have said {bestGuess(r) === "none" ? "quiet" : bestGuess(r)}. Odds were C {pC.toFixed(0)}%, M {pM.toFixed(1)}%, X {pX.toFixed(1)}%.</p> : <p className="text-xs text-muted">Hint: C-class ≥ 1e-6, M ≥ 1e-5, X ≥ 1e-4 W/m² (GOES soft X-ray, each 10×). Complexity and size matter most.</p>}
        <div className="flex items-center justify-between text-xs"><span>Score: {correct}/{answered}{answered >= 5 ? (correct >= 3 ? " — mission complete" : " — try a new day") : ""}</span><button type="button" className={btn} onClick={() => { setSeed((s) => s + 1); setAnswers({}); setSel(0); }}>New day</button></div>
        <p className="text-xs text-muted">Illustrative: odds are scaled from typical published flare climatology by magnetic class (alpha 5/0.5/0.05% … beta-gamma-delta 95/55/15% for C/M/X), not live data.</p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- CME

function Cme() {
  const [speed, setSpeed] = useState(450);
  const [go, setGo] = useState<number | null>(null);
  const tRef = useRef(0);
  const live = useRef({ go, speed });
  useEffect(() => { live.current = { go, speed }; });
  const hours = cmeTransitHours(speed);
  const level = speed >= 2000 ? "G5 extreme possible" : speed >= 1500 ? "G4 severe possible" : speed >= 1000 ? "G3 strong possible" : speed >= 700 ? "G2 moderate possible" : speed >= 500 ? "G1 minor possible" : "likely quiet";
  const draw = useCanvasLoop((ctx, w, h, t) => {
    tRef.current = t;
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const sx = 40, ex = w - 40, cy = h / 2;
    glow(ctx, sx, cy, 50, "#ffb347", 0.9); ctx.fillStyle = "#ffd070"; ctx.beginPath(); ctx.arc(sx, cy, 20, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#4a90d9"; ctx.beginPath(); ctx.arc(ex, cy, 8, 0, 6.283); ctx.fill(); label(ctx, "Earth (1 AU)", ex, cy + 24, PALETTE.fg, 10, "center");
    ctx.strokeStyle = "#1c242c"; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(sx, cy); ctx.lineTo(ex, cy); ctx.stroke(); ctx.setLineDash([]);
    const g = live.current.go;
    if (g !== null) {
      const dur = 6, f = Math.min(1, (t - g) / dur), x = sx + 20 + f * (ex - sx - 28);
      ctx.fillStyle = "rgba(255,140,80,0.18)"; ctx.beginPath(); ctx.ellipse(x - 20 * f, cy, 10 + f * 70, 8 + f * (h * 0.32), 0, -Math.PI / 2, Math.PI / 2); ctx.fill();
      ctx.strokeStyle = "#ff8c50"; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x - 20 * f, cy, 10 + f * 70, 8 + f * (h * 0.32), 0, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      label(ctx, `t = ${(f * hours).toFixed(1)} h`, w / 2, 20, PALETTE.fg, 12, "center");
      if (f >= 1) { glow(ctx, ex, cy, 30 + 6 * Math.sin(t * 6), "#7dffa0", 0.7); label(ctx, "arrives: compresses the magnetosphere", ex - 8, cy - 30, "#7dffa0", 10, "right"); }
    } else label(ctx, "Launch a coronal mass ejection toward Earth", w / 2, 20, PALETTE.muted, 12, "center");
  }, go !== null);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Coronal mass ejection travelling to Earth" />
      <Panel>
        <label className="flex items-center gap-2"><span className="w-28 shrink-0 text-muted">{speed} km/s</span><input className="min-h-11 min-w-0 flex-1" type="range" min={300} max={3000} step={10} value={speed} onChange={(e) => { setSpeed(Number(e.target.value)); setGo(null); }} aria-label="CME speed" /></label>
        <div className="flex gap-1.5"><button type="button" className={`${btn} flex-1 border-primary text-primary`} onClick={() => setGo(tRef.current)}>Launch</button><button type="button" className={btn} onClick={() => { setSpeed(450); setGo(null); }}>Typical</button><button type="button" className={btn} onClick={() => { setSpeed(2400); setGo(null); }}>Carrington-class</button></div>
        <p className="text-xs leading-snug">Transit ≈ <b>{hours >= 48 ? `${(hours / 24).toFixed(1)} days` : `${hours.toFixed(1)} h`}</b> at constant speed; storm level: <b>{level}</b>. The 1859 CME took ~17.6 h (about 2,400 km/s average). Real severity depends mostly on how long the CME’s magnetic field points south (Bz); this slider is only a speed guide.</p>
        <p className="text-xs text-muted">X-rays arrive after 8 min, energetic protons within ~20 min–hours, the CME itself after 1–4 days.</p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- heliosphere

const HELIO_ITEMS = [
  { au: 1, name: "Earth", text: "1 AU = 149.6 million km. Solar wind here: ~400 km/s (slow) to ~750 km/s (fast), ~5 protons/cm³." },
  { au: 30, name: "Neptune", text: "Neptune orbits at 30 AU; the Kuiper belt extends to ~50 AU." },
  { au: 90, name: "Termination shock", text: "Where the supersonic wind abruptly slows to subsonic. Voyager 1 crossed at ~94 AU (Dec 2004); Voyager 2 at ~84 AU (Aug 2007)." },
  { au: 120, name: "Heliopause", text: "The edge of the Sun’s plasma bubble. Voyager 1 crossed at ~121 AU (Aug 2012), Voyager 2 at ~119 AU (Nov 2018): the first human-made objects in interstellar space." },
  { au: 170, name: "Voyager 1 (approx.)", text: "Voyager 1 is ~170 AU away, about one light-day, at 17 km/s (as of late 2026, approximate). Voyager 2 is ~143 AU." },
];
const hx = (au: number, w: number) => 30 + Math.sqrt(au / 190) * (w - 50);

function Helio() {
  const [sel, setSel] = useState(2);
  const live = useRef({ sel });
  useEffect(() => { live.current = { sel }; });
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const cy = h / 2, sx = hx(0, w);
    const hpx = hx(120, w), tsx = hx(90, w);
    // heliosphere bubble: blunt nose to the right, long tail left
    ctx.fillStyle = "rgba(122,215,255,0.07)"; ctx.strokeStyle = "rgba(122,215,255,0.6)"; ctx.lineWidth = 2; ctx.beginPath();
    ctx.moveTo(sx - 20, cy - h * 0.34); ctx.quadraticCurveTo(hpx + 10, cy - h * 0.34, hpx, cy); ctx.quadraticCurveTo(hpx + 10, cy + h * 0.34, sx - 20, cy + h * 0.34); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,200,120,0.8)"; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.ellipse(sx + (tsx - sx) * 0.12, cy, (tsx - sx) * 0.88, h * 0.22, 0, -Math.PI / 2, Math.PI / 2); ctx.stroke(); ctx.setLineDash([]);
    // wind particles
    ctx.fillStyle = "rgba(255,225,160,0.8)";
    for (let i = 0; i < 80; i++) { const ang = (hash01(i) - 0.5) * 2.2, f = (t * 0.12 + hash01(i + 4)) % 1; const au = f * 125, sp = au > 90 ? 0.55 : 1; const xx = hx(au * sp + (au > 90 ? 90 * 0.45 : 0), w), yy = cy + Math.sin(ang) * (xx - sx) * 0.55; ctx.fillRect(xx, yy, 1.5, 1.5); }
    glow(ctx, sx, cy, 24, "#ffb347", 0.9); ctx.fillStyle = "#ffd070"; ctx.beginPath(); ctx.arc(sx, cy, 6, 0, 6.283); ctx.fill();
    label(ctx, "interstellar medium →", w - 8, 14, PALETTE.muted, 10, "right");
    label(ctx, "(distance axis compressed: √AU)", 8, 14, PALETTE.muted, 10, "left");
    HELIO_ITEMS.forEach((it, i) => { const x = hx(it.au, w); const on = live.current.sel === i; ctx.strokeStyle = on ? PALETTE.primary : "#3a4650"; ctx.lineWidth = on ? 2 : 1; ctx.beginPath(); ctx.moveTo(x, cy - 16); ctx.lineTo(x, cy + 16); ctx.stroke(); label(ctx, it.name, Math.min(w - 40, x), cy + 28 + (i % 2) * 14, on ? PALETTE.primary : PALETTE.fg, 10, "center"); });
    const v1 = hx(170, w); ctx.fillStyle = "#7dffa0"; ctx.beginPath(); ctx.arc(v1, cy, 3, 0, 6.283); ctx.fill();
  });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="The heliosphere" />
      <Panel>
        <div className="chip-row gap-1.5">{HELIO_ITEMS.map((it, i) => <button key={it.name} type="button" className={`${btn} shrink-0 ${sel === i ? "border-primary text-primary" : ""}`} onClick={() => setSel(i)}>{it.name}</button>)}</div>
        <p className="text-xs leading-snug"><b>{HELIO_ITEMS[sel].name}.</b> {HELIO_ITEMS[sel].text}</p>
        <p className="text-xs text-muted">The real heliosphere’s shape is debated (comet-like, croissant-like or round) and no classic bow shock was found by IBEX. Schematic only. Distances approximate.</p>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- Earth, magnetosphere, aurora

const EFFECTS: Array<[number, string]> = [
  [5, "G1: weak grid fluctuations; aurora at high latitudes."],
  [6, "G2: high-latitude power systems may see voltage alarms; satellite drag rises slightly."],
  [7, "G3: HF radio fades; low-orbit satellites feel extra drag; GPS errors; aurora to mid-latitudes."],
  [8, "G4: grid protective systems can trip; surface charging on satellites; HF out for hours."],
  [9, "G5: transformers may be damaged, grids can collapse (Quebec 1989), satellites can be lost; aurora near the tropics."],
];

function Earth() {
  const [kp, setKp] = useState(2);
  const [carr, setCarr] = useState(false);
  const live = useRef({ kp, carr });
  useEffect(() => { live.current = { kp, carr }; });
  const effKp = carr ? 9 : kp;
  const standoff = carr ? 5 : 10.5 - 0.5 * effKp; // illustrative
  const auroraLat = carr ? 25 : 67 - 2.7 * effKp; // approximate equatorward edge, magnetic latitude
  const draw = useCanvasLoop((ctx, w, h, t) => {
    ctx.fillStyle = PALETTE.bg; ctx.fillRect(0, 0, w, h);
    const s = live.current; const k = s.carr ? 9 : s.kp;
    const so = s.carr ? 5 : 10.5 - 0.5 * k;
    const u = Math.min(w * 0.055, h * 0.06), ex = w * 0.5, ey = h * 0.5;
    // solar wind from left
    ctx.strokeStyle = "rgba(255,225,160,0.5)"; ctx.lineWidth = 1;
    const bsx = ex - (so * 1.4 + 1) * u;
    for (let i = 0; i < 14; i++) {
      const y0 = ey + (i - 6.5) * u * 1.3, off = (t * 60 + i * 23) % 40;
      for (let x = off; x < w; x += 40) {
        let yy = y0;
        if (x > bsx) { const push = Math.max(0, 1 - Math.abs(y0 - ey) / (u * (so * 1.4 + 4))); yy = y0 + Math.sign(y0 - ey || 1) * push * u * 3 * Math.min(1, (x - bsx) / (u * 6)); }
        if (x > ex - so * u + ((yy - ey) * (yy - ey)) / (u * 5 * so * 0.55) - 4) continue; // inside the magnetosphere: wind is excluded
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 8, yy); ctx.stroke();
      }
    }
    // bow shock + magnetopause (parabolic)
    const par = (stand: number, col: string, wd: number, dash: number[]) => { ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.setLineDash(dash); ctx.beginPath(); for (let yy = -h * 0.46; yy <= h * 0.46; yy += 4) { const x = ex - stand * u + (yy * yy) / (u * 5 * stand * 0.55); if (yy === -h * 0.46) ctx.moveTo(x, ey + yy); else ctx.lineTo(x, ey + yy); } ctx.stroke(); ctx.setLineDash([]); };
    par(so * 1.4 + 1, "rgba(255,200,120,0.7)", 1.5, [4, 3]); par(so, "rgba(122,215,255,0.9)", 2, []);
    label(ctx, "bow shock", ex - (so * 1.4 + 1) * u - 4, ey - h * 0.4, "#ffc878", 10, "right"); label(ctx, "magnetopause", ex - so * u + 4, ey - h * 0.36, "#7ad7ff", 10, "left");
    // dipole field lines r = L sin^2(theta)
    ctx.lineWidth = 1.2;
    for (const L of [1.6, 2.5, 4, 6, 8.5]) { if (L > so * 0.95) continue; ctx.strokeStyle = L < 3 ? "rgba(255,120,120,0.55)" : "rgba(160,200,255,0.45)"; ctx.beginPath(); for (let th = 0.05; th <= Math.PI - 0.05; th += 0.04) { const r = L * Math.sin(th) * Math.sin(th); const x = ex - Math.cos(th) * r * u * 1, y = ey - Math.sin(th) * r * u; if (th === 0.05) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); ctx.beginPath(); for (let th = 0.05; th <= Math.PI - 0.05; th += 0.04) { const r = L * Math.sin(th) * Math.sin(th); const x = ex - Math.cos(th) * r * u, y = ey + Math.sin(th) * r * u; if (th === 0.05) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); }
    // tail lines
    ctx.strokeStyle = "rgba(160,200,255,0.3)"; for (const o of [2.2, 3.4]) { ctx.beginPath(); ctx.moveTo(ex + 6 * u, ey - o * u); ctx.lineTo(w, ey - o * u * 1.2); ctx.moveTo(ex + 6 * u, ey + o * u); ctx.lineTo(w, ey + o * u * 1.2); ctx.stroke(); }
    label(ctx, "magnetotail (>200 R⊕)", w - 8, ey - 4 * u, PALETTE.muted, 10, "right");
    // Earth
    ctx.fillStyle = "#2f6fb8"; ctx.beginPath(); ctx.arc(ex, ey, u * 0.9, 0, 6.283); ctx.fill(); ctx.fillStyle = "#3f8f5a"; ctx.beginPath(); ctx.arc(ex - u * 0.2, ey - u * 0.1, u * 0.35, 0, 6.283); ctx.fill();
    // aurora ovals near the poles
    const a = 0.55 + 0.35 * Math.sin(t * 2), col = k >= 7 ? "rgba(255,70,90," : "rgba(90,255,150,";
    ctx.strokeStyle = `${col}${a})`; ctx.lineWidth = 2 + k * 0.4;
    ctx.beginPath(); ctx.arc(ex, ey, u * 0.95, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex, ey, u * 0.95, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    glow(ctx, ex, ey - u * 0.9, u * (0.8 + k * 0.1), "#6dffa0", 0.35 * a); glow(ctx, ex, ey + u * 0.9, u * (0.8 + k * 0.1), "#6dffa0", 0.35 * a);
    // Van Allen belts
    ctx.fillStyle = "rgba(255,160,90,0.12)"; ctx.beginPath(); ctx.ellipse(ex, ey, u * 2.2, u * 1.4, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = "rgba(255,120,200,0.09)"; ctx.beginPath(); ctx.ellipse(ex, ey, u * 5.2, u * 3.1, 0, 0, 6.283); ctx.fill();
    label(ctx, "Van Allen belts", ex, ey + u * 3.4, "#d99a7a", 9, "center");
    label(ctx, "Sun →", 8, 14, "#ffd070", 11, "left");
  });
  return (
    <div className="flex h-full min-h-0 flex-col">
      <canvas ref={draw} className="min-h-0 flex-1" aria-label="Earth's magnetosphere and aurora" />
      <Panel>
        <label className="flex items-center gap-2"><span className="w-28 shrink-0 text-muted">Kp {effKp} · {noaaGScale(effKp)}</span><input className="min-h-11 min-w-0 flex-1" type="range" min={0} max={9} step={1} value={kp} disabled={carr} onChange={(e) => setKp(Number(e.target.value))} aria-label="Geomagnetic Kp index" /></label>
        <div className="flex gap-1.5"><button type="button" className={`${btn} flex-1 ${carr ? "border-primary text-primary" : ""}`} onClick={() => setCarr((v) => !v)}>{carr ? "Back to normal" : "1859 Carrington Event"}</button></div>
        <p className="text-xs leading-snug">Magnetopause standoff ≈ <b>{standoff.toFixed(1)} R⊕</b> (illustrative; ~10 R⊕ when quiet). Aurora oval reaches about <b>{Math.round(auroraLat)}°</b> magnetic latitude. {carr ? "Carrington (1–2 Sep 1859): aurora seen near the tropics (Cuba, Hawaii), telegraphs sparked and worked unplugged. Estimated Dst ≈ −800 to −1,750 nT (uncertain); the May 2024 G5 storm reached ≈ −400 nT. A repeat today could damage satellites and transformers." : EFFECTS.filter(([g]) => g <= effKp).slice(-1)[0]?.[1] ?? "Quiet: the aurora stays near the poles."}</p>
        <p className="text-xs text-muted">Schematic; compression, aurora latitude and Van Allen belt sizes are approximate. Aurora: oxygen glows green (557.7 nm) low down and red (630 nm) high up; nitrogen glows blue/purple.</p>
      </Panel>
    </div>
  );
}
