import { useEffect, useMemo, useState } from "react";
import { MISSIONS, readMissionProgress, binaryAnswer, checkDistance, checkTransit, makeBinary, makeCepheid, makeIdentify, makeTransit, planetRadiusEarth, type MissionId } from "@/modules/observe/missions";
import { ELEMENTS, LINES, absorptionSpectrum, CLASS_ORDER, CLASS_TEMPS } from "@/modules/observe/spectra";
import { blackbodyRGB, cepheidAbsMag, fmt, rgbCss, semiMajorAU, transitDurationHours, transitFlux } from "@/modules/observe/physics";
import { SpectrumStrip, type Overlay } from "./spectrum-strip";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { Btn, Card, Chip, Note, NumField, Slider, Stat, canvasCls } from "./ui";

const KEY = "observe:missions-v1";
function loadDone(): Record<string, boolean> {
  try { return readMissionProgress(localStorage.getItem(KEY)); } catch { return {}; }
}
function saveDone(d: Record<string, boolean>) {
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage unavailable */ }
}

type Verdict = { ok: boolean; text: string } | null;
function VerdictLine({ v }: { v: Verdict }) {
  if (!v) return null;
  return <p role="status" className={`mt-2 text-sm ${v.ok ? "text-giant" : "text-danger"}`}>{v.text}</p>;
}

// ----- 1. identify -----
function Identify({ onWin }: { onWin: () => void }) {
  const [seed, setSeed] = useState(11);
  const [shown, setShown] = useState<Set<string>>(new Set());
  const [v, setV] = useState<Verdict>(null);
  const c = useMemo(() => makeIdentify(seed), [seed]);
  const flux = useMemo(() => absorptionSpectrum(c.T, 740), [c]);
  const overlays: Overlay[] = LINES.filter((l) => shown.has(l.el)).map((l) => ({ line: l, color: ELEMENTS.find((e) => e.id === l.el)?.color ?? "#fff" }));
  const answer = (cls: string) => {
    const ok = cls === c.cls;
    setV({ ok, text: ok ? `Correct: class ${c.cls}, about ${fmt(c.T, 3)} K.` : `Not ${cls}. It is class ${c.cls} (${fmt(c.T, 3)} K). Compare which lines are strong.` });
    if (ok) onWin();
  };
  return (
    <>
      <p className="mb-2 text-sm">A star's spectrum arrives with no label. Use the colour and the lines (switch element overlays on to match them) and name its spectral class.</p>
      <div className="mb-2 flex items-center gap-2"><span className="size-8 rounded-full" style={{ background: rgbCss(blackbodyRGB(c.T)) }} aria-hidden /><span className="text-xs text-muted">Apparent colour</span></div>
      <SpectrumStrip flux={flux} overlays={overlays} />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ELEMENTS.map((e) => <Chip key={e.id} active={shown.has(e.id)} color={e.color} onClick={() => setShown((s) => { const n = new Set(s); if (n.has(e.id)) n.delete(e.id); else n.add(e.id); return n; })}>{e.label}</Chip>)}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {CLASS_ORDER.map((k) => <Btn key={k} onClick={() => answer(k)}>{k}</Btn>)}
      </div>
      <Note>Hints: He II points to O; strong Balmer lines to A; Ca II H&K and metals to F–K; molecular TiO bands to M. Typical temperatures: {CLASS_ORDER.map((k) => `${k} ${CLASS_TEMPS[k]} K`).join(", ")}.</Note>
      <VerdictLine v={v} />
      <div className="mt-2"><Btn onClick={() => { setSeed((s) => s + 1); setV(null); setShown(new Set()); }}>New star</Btn></div>
    </>
  );
}

// ----- 2. cepheid -----
function Cepheid({ onWin }: { onWin: () => void }) {
  const [seed, setSeed] = useState(21);
  const c = useMemo(() => makeCepheid(seed), [seed]);
  const [M, setM] = useState(NaN);
  const [d, setD] = useState(NaN);
  const [unit, setUnit] = useState<"pc" | "kpc">("kpc");
  const [hint, setHint] = useState(false);
  const [v, setV] = useState<Verdict>(null);
  const ref = useCanvas((ctx, w, h, t) => {
    ctx.strokeStyle = CANVAS_COLORS.grid; ctx.strokeRect(30, 8, w - 38, h - 28);
    ctx.strokeStyle = CANVAS_COLORS.primary; ctx.lineWidth = 2; ctx.beginPath();
    const span = c.period * 3;
    for (let i = 0; i <= 160; i++) {
      const x = (span * i) / 160; const ph = (x / c.period) % 1;
      const mag = ph < 0.25 ? ph / 0.25 : 1 - (ph - 0.25) / 0.75; // fast rise, slow fall (brightness)
      const y = 14 + (1 - mag) * (h - 50) + 10;
      const px = 30 + ((w - 38) * i) / 160; if (i) ctx.lineTo(px, y); else ctx.moveTo(px, y);
    }
    ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = CANVAS_COLORS.muted; ctx.font = "11px sans-serif";
    ctx.fillText("time (days)", w - 70, h - 4); ctx.fillText("light", 2, 14);
    const px = 30 + ((w - 38) * ((t * 1.5) % (c.period * 3))) / (c.period * 3);
    ctx.fillStyle = "rgba(231,226,214,.4)"; ctx.fillRect(px, 8, 1, h - 28);
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.fillText(`${(c.period * 3).toFixed(0)}`, w - 24, h - 14);
  }, true);
  const check = () => {
    const mOk = Math.abs(M - cepheidAbsMag(c.period)) <= 0.15;
    const dPc = unit === "kpc" ? d * 1000 : d;
    const dOk = checkDistance(dPc, c.trueDistPc);
    const ok = mOk && dOk;
    setV({ ok, text: ok ? `Correct: M ≈ ${cepheidAbsMag(c.period).toFixed(2)}, distance ≈ ${fmt(c.trueDistPc / 1000)} kpc.` : `${mOk ? "M is good." : `M should be about ${cepheidAbsMag(c.period).toFixed(2)}.`} ${dOk ? "Distance is good." : `Distance should be about ${fmt(c.trueDistPc / 1000)} kpc (±15%).`}` });
    if (ok) onWin();
  };
  return (
    <>
      <p className="mb-2 text-sm">This Cepheid pulses every <b>{c.period.toFixed(1)} days</b> and has an average apparent magnitude <b>m = {c.m.toFixed(2)}</b> (V band, extinction ignored). How far away is it?</p>
      <canvas ref={ref} className={canvasCls} style={{ height: 110 }} role="img" aria-label="Cepheid light curve" />
      <div className="mt-2 grid grid-cols-2 gap-2">
        <NumField label="Absolute magnitude M" value={M} onChange={setM} />
        <div className="flex items-end gap-1.5"><div className="flex-1"><NumField label="Distance" value={d} onChange={setD} /></div><Chip active={unit === "kpc"} onClick={() => setUnit("kpc")}>kpc</Chip><Chip active={unit === "pc"} onClick={() => setUnit("pc")}>pc</Chip></div>
      </div>
      <div className="mt-2 flex gap-2"><Btn kind="primary" onClick={check} disabled={!isFinite(M) || !isFinite(d)}>Check</Btn><Btn onClick={() => setHint((x) => !x)}>{hint ? "Hide hint" : "Hint"}</Btn><Btn onClick={() => { setSeed((s) => s + 1); setV(null); setM(NaN); setD(NaN); }}>New Cepheid</Btn></div>
      {hint ? <Note tone="warn">Leavitt law: M = −2.43 (log₁₀P − 1) − 4.05. Distance modulus: m − M = 5 log₁₀(d / 10 pc), so d = 10^((m − M + 5)/5) pc.</Note> : null}
      <VerdictLine v={v} />
    </>
  );
}

// ----- 3. transit -----
function Transit({ onWin }: { onWin: () => void }) {
  const [seed, setSeed] = useState(31);
  const c = useMemo(() => makeTransit(seed), [seed]);
  const [P, setP] = useState(5);
  const [t0, setT0] = useState(1);
  const [depth, setDepth] = useState(0.005);
  const [v, setV] = useState<Verdict>(null);
  const model = useMemo(() => {
    const a = semiMajorAU(c.ms, P);
    const k = Math.sqrt(depth);
    const T14 = transitDurationHours(P, c.rs, a, k) / 24;
    return { k, T14 };
  }, [P, depth, c]);
  const rpFit = planetRadiusEarth(depth, c.rs);
  const rms = useMemo(() => {
    let s = 0;
    for (let i = 0; i < c.t.length; i++) { const d = c.flux[i] - transitFlux(c.t[i], t0, P, model.T14, depth, model.k); s += d * d; }
    return Math.sqrt(s / c.t.length) / c.noise;
  }, [c, t0, P, depth, model]);
  const ref = useCanvas((ctx, w, h) => {
    const pl = 8, pb = 8, ymin = 1 - 0.018, ymax = 1 + 0.003;
    const X = (t: number) => pl + (t / c.t[c.t.length - 1]) * (w - pl - 6);
    const Y = (f: number) => h - pb - ((f - ymin) / (ymax - ymin)) * (h - pb - 8);
    ctx.fillStyle = CANVAS_COLORS.moon;
    for (let i = 0; i < c.t.length; i++) { ctx.beginPath(); ctx.arc(X(c.t[i]), Y(c.flux[i]), 1.5, 0, 7); ctx.fill(); }
    ctx.strokeStyle = CANVAS_COLORS.primary; ctx.lineWidth = 2; ctx.beginPath();
    const n = Math.max(200, w);
    for (let i = 0; i < n; i++) { const t = (c.t[c.t.length - 1] * i) / (n - 1); const y = Y(transitFlux(t, t0, P, model.T14, depth, model.k)); if (i) ctx.lineTo(X(t), y); else ctx.moveTo(X(t), y); }
    ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = CANVAS_COLORS.muted; ctx.font = "11px sans-serif"; ctx.fillText("brightness vs time", 10, 14);
  });
  const check = () => {
    const r = checkTransit(P, rpFit, c);
    setV({ ok: r.ok, text: r.ok ? `Detected: a ${fmt(r.truthRp)} R⊕ planet every ${c.period.toFixed(2)} days.` : `${r.okP ? "Period is good." : `Period is off (true ${c.period.toFixed(2)} d).`} ${r.okR ? "Radius is good." : `Radius is off (true ${fmt(r.truthRp)} R⊕).`}` });
    if (r.ok) onWin();
  };
  return (
    <>
      <p className="mb-2 text-sm">Light curve of a star with R = <b>{c.rs.toFixed(2)} R☉</b>, M = <b>{c.ms.toFixed(2)} M☉</b>. Slide the model (orange) over the dips to measure the planet's period and radius.</p>
      <canvas ref={ref} className={canvasCls} style={{ height: 190 }} role="img" aria-label="Noisy light curve with a fitted transit model" />
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        <Slider label="Period" value={P} min={1.5} max={9} step={0.01} onChange={setP} format={(x) => `${x.toFixed(2)} d`} />
        <Slider label="First transit time" value={t0} min={0} max={9} step={0.01} onChange={setT0} format={(x) => `${x.toFixed(2)} d`} />
        <Slider label="Dip depth" value={depth} min={0.0003} max={0.016} step={0.0001} onChange={setDepth} format={(x) => `${(x * 100).toFixed(2)} %`} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2"><Stat label="Planet radius" value={`${fmt(rpFit)} R⊕`} hint="√depth × star" /><Stat label="Fit quality" value={rms.toFixed(2)} hint="1.0 = noise level" /><Stat label="Duration" value={`${(model.T14 * 24).toFixed(1)} h`} /></div>
      <div className="mt-2 flex gap-2"><Btn kind="primary" onClick={check}>Check fit</Btn><Btn onClick={() => { setSeed((s) => s + 1); setV(null); }}>New star</Btn></div>
      <Note>Needs period within 4% and radius within 15%. Limb darkening is ignored.</Note>
      <VerdictLine v={v} />
    </>
  );
}

// ----- 4. binary -----
function Binary({ onWin }: { onWin: () => void }) {
  const [seed, setSeed] = useState(41);
  const c = useMemo(() => makeBinary(seed), [seed]);
  const ans = useMemo(() => binaryAnswer(c), [c]);
  const [tot, setTot] = useState(NaN);
  const [mA, setMA] = useState(NaN);
  const [hint, setHint] = useState(false);
  const [v, setV] = useState<Verdict>(null);
  const ref = useCanvas((ctx, w, h, t) => {
    const cx = w / 2, cy = h / 2;
    const s = (Math.min(w, h) * 0.42) / c.a; // px per arcsec
    const ang = c.phase + (t / 8) * Math.PI * 2;
    ctx.strokeStyle = CANVAS_COLORS.grid;
    for (const r of [c.a1, c.a2]) { ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, 7); ctx.stroke(); }
    ctx.fillStyle = CANVAS_COLORS.muted; ctx.beginPath(); ctx.arc(cx, cy, 2, 0, 7); ctx.fill();
    ctx.fillStyle = CANVAS_COLORS.primary; ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * c.a1 * s, cy + Math.sin(ang) * c.a1 * s, 7, 0, 7); ctx.fill();
    ctx.fillStyle = CANVAS_COLORS.moon; ctx.beginPath(); ctx.arc(cx - Math.cos(ang) * c.a2 * s, cy - Math.sin(ang) * c.a2 * s, 5, 0, 7); ctx.fill();
    ctx.fillStyle = CANVAS_COLORS.muted; ctx.font = "11px sans-serif";
    ctx.fillText("A (orange) and B (blue) circle their common centre; orbit drawn circular", 6, 14);
    ctx.fillRect(10, h - 14, 0.5 * s, 2); ctx.fillText("0.5″", 12 + 0.5 * s, h - 8);
  }, true);
  const check = () => {
    const tOk = Math.abs(tot - ans.total) / ans.total <= 0.12;
    const aOk = Math.abs(mA - ans.m1) / ans.m1 <= 0.15;
    const ok = tOk && aOk;
    setV({ ok, text: ok ? `Correct: total ${ans.total.toFixed(2)} M☉; A is ${ans.m1.toFixed(2)} M☉, B is ${ans.m2.toFixed(2)} M☉.` : `${tOk ? "Total is good." : `Total should be about ${ans.total.toFixed(2)} M☉.`} ${aOk ? "A is good." : `A should be about ${ans.m1.toFixed(2)} M☉ (the star nearer the centre of mass is the heavier one).`}` });
    if (ok) onWin();
  };
  return (
    <>
      <p className="mb-2 text-sm">A visual binary: both stars can be seen and tracked. Measure: relative orbit semi-major axis <b>a = {c.a.toFixed(3)}″</b>, period <b>P = {c.period} yr</b>, parallax <b>{c.parallax.toFixed(3)}″</b>. Star A orbits the centre of mass at <b>{c.a1.toFixed(3)}″</b>, star B at <b>{c.a2.toFixed(3)}″</b>.</p>
      <canvas ref={ref} className={canvasCls} style={{ height: 190 }} role="img" aria-label="Two stars orbiting their common centre of mass" />
      <div className="mt-2 grid grid-cols-2 gap-2"><NumField label="Total mass" unit="M☉" value={tot} onChange={setTot} /><NumField label="Mass of star A" unit="M☉" value={mA} onChange={setMA} /></div>
      <div className="mt-2 flex gap-2"><Btn kind="primary" onClick={check} disabled={!isFinite(tot) || !isFinite(mA)}>Check</Btn><Btn onClick={() => setHint((x) => !x)}>{hint ? "Hide hint" : "Hint"}</Btn><Btn onClick={() => { setSeed((s) => s + 1); setV(null); setTot(NaN); setMA(NaN); }}>New binary</Btn></div>
      {hint ? <Note tone="warn">Physical size: a(AU) = a″ / parallax″. Kepler III: M_total = a(AU)³ / P(yr)². Balance about the centre of mass: m_A · a_A = m_B · a_B, so m_A = M_total · a_B / (a_A + a_B).</Note> : null}
      <VerdictLine v={v} />
    </>
  );
}

export function MissionsTab() {
  const [id, setId] = useState<MissionId>("identify");
  const [done, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => setDone(loadDone()), []);
  const win = (m: MissionId) => () => setDone((d) => { if (d[m]) return d; const n = { ...d, [m]: true }; saveDone(n); return n; });
  const mission = MISSIONS.find((m) => m.id === id)!;
  const count = MISSIONS.filter((m) => done[m.id]).length;
  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {MISSIONS.map((m) => <Chip key={m.id} active={m.id === id} onClick={() => setId(m.id)}>{done[m.id] ? "✓ " : ""}{m.title}</Chip>)}
      </div>
      <Card title={`${mission.title}  ·  ${count}/${MISSIONS.length} complete`}>
        <p className="mb-2 text-xs text-muted">{mission.brief}</p>
        {id === "identify" ? <Identify onWin={win("identify")} /> : id === "cepheid" ? <Cepheid onWin={win("cepheid")} /> : id === "transit" ? <Transit onWin={win("transit")} /> : <Binary onWin={win("binary")} />}
      </Card>
    </div>
  );
}
