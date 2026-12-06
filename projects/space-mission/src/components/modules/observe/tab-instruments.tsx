import { useEffect, useMemo, useRef, useState } from "react";
import { INSTRUMENTS, type InstrumentKind } from "@/modules/observe/data";
import { airy, arcsecToRad, chirpMass, chirpWaveform, diffractionLimitRad, fIsco, fmt, radToArcsec, schwarzschildRadiusKm } from "@/modules/observe/physics";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { Btn, Card, Chip, Note, Slider, Stat, canvasCls } from "./ui";

const KINDS: { id: InstrumentKind | "all"; label: string }[] = [
  { id: "all", label: "All" }, { id: "optical", label: "Optical" }, { id: "infrared", label: "Infrared" }, { id: "radio", label: "Radio" },
  { id: "xray", label: "X-ray / UV" }, { id: "neutrino", label: "Neutrino" }, { id: "cosmic", label: "Cosmic ray" }, { id: "gw", label: "Gravitational wave" }, { id: "tool", label: "Tools" },
];

const TARGETS: { name: string; arcsec: number }[] = [
  { name: "Moon", arcsec: 1800 }, { name: "Jupiter", arcsec: 45 }, { name: "Albireo A–B", arcsec: 35 }, { name: "Betelgeuse disc", arcsec: 0.044 }, { name: "M87* shadow", arcsec: 42e-6 },
];
const PRESETS: { name: string; lam: number; D: number; ground: boolean }[] = [
  { name: "Human eye", lam: 550e-9, D: 0.005, ground: false },
  { name: "Hubble", lam: 550e-9, D: 2.4, ground: false },
  { name: "Keck (no AO)", lam: 2.2e-6, D: 10, ground: true },
  { name: "JWST", lam: 2e-6, D: 6.5, ground: false },
  { name: "ALMA", lam: 1.3e-3, D: 16000, ground: false },
  { name: "EHT", lam: 1.3e-3, D: 1.07e7, ground: false },
];

function Resolution() {
  const [lam, setLam] = useState(550e-9);
  const [D, setD] = useState(2.4);
  const [sepArc, setSepArc] = useState(0.1);
  const [atm, setAtm] = useState<"space" | "seeing" | "ao">("space");
  const theta = diffractionLimitRad(lam, D);
  const thetaArc = radToArcsec(theta);
  const seeingFwhm = 1; // arcsec, typical good site
  const seeingSigma = seeingFwhm / 2.355;

  const ref = useCanvas((ctx, w, h) => {
    const s = sepArc;
    const eff = atm === "seeing" ? Math.max(thetaArc, seeingFwhm * 1.22) : thetaArc;
    const span = Math.max(s * 0.5, eff * 1.5) * 1.6;
    const N = Math.max(200, w);
    const prof = (x: number, c: number) => {
      const dx = x - c;
      if (atm === "seeing") return Math.exp(-0.5 * (dx / Math.max(seeingSigma, thetaArc * 0.42)) ** 2);
      const v = (Math.PI * dx) / radToArcsec((lam / D));
      const a = airy(v);
      return a;
    };
    const ys = new Float32Array(N);
    let m = 0;
    for (let i = 0; i < N; i++) {
      const x = -span + (2 * span * i) / (N - 1);
      ys[i] = prof(x, -s / 2) + prof(x, s / 2);
      if (ys[i] > m) m = ys[i];
    }
    const mid = prof(0, -s / 2) + prof(0, s / 2);
    const resolved = mid / m < 0.9;
    const X = (i: number) => (i / (N - 1)) * w;
    ctx.fillStyle = resolved ? "rgba(115,150,122,0.15)" : "rgba(227,106,74,0.12)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CANVAS_COLORS.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const y = h - 20 - (ys[i] / (m || 1)) * (h - 44);
      if (i) ctx.lineTo(X(i), y); else ctx.moveTo(X(i), y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = CANVAS_COLORS.text;
    ctx.font = "12px sans-serif";
    ctx.fillText(resolved ? "Two sources: resolved" : "Blurred into one blob", 8, 16);
    // sources
    ctx.fillStyle = CANVAS_COLORS.moon;
    for (const c of [-s / 2, s / 2]) {
      const px = ((c + span) / (2 * span)) * w;
      ctx.beginPath(); ctx.arc(px, h - 10, 3.5, 0, 7); ctx.fill();
    }
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.font = "11px sans-serif";
    const spanTxt = (a: number) => (a >= 1 ? `${fmt(a)}"` : a >= 1e-3 ? `${fmt(a * 1e3)} mas` : `${fmt(a * 1e6)} µas`);
    ctx.fillText(`width of view: ${spanTxt(2 * span)}`, w - 150, 16);
  });

  const unit = (a: number) => (a >= 1 ? `${fmt(a)} arcsec` : a >= 1e-3 ? `${fmt(a * 1e3)} milliarcsec` : `${fmt(a * 1e6)} microarcsec`);
  const effArc = atm === "seeing" ? Math.max(thetaArc, 1.22 * seeingFwhm) : thetaArc;

  return (
    <Card title="Angular resolution">
      <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
        {PRESETS.map((p) => (
          <Chip key={p.name} active={p.lam === lam && p.D === D} onClick={() => { setLam(p.lam); setD(p.D); setAtm(p.ground ? "seeing" : "space"); }}>{p.name}</Chip>
        ))}
      </div>
      <canvas ref={ref} className={canvasCls} style={{ height: 150 }} role="img" aria-label="Brightness profile of two nearby point sources" />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Slider label="Wavelength" value={Math.log10(lam)} min={-9} max={0} step={0.01} onChange={(v) => setLam(10 ** v)} format={() => (lam < 1e-6 ? `${fmt(lam * 1e9)} nm` : lam < 1e-3 ? `${fmt(lam * 1e6)} µm` : lam < 1 ? `${fmt(lam * 1e3)} mm` : `${fmt(lam)} m`)} />
        <Slider label="Aperture or baseline D" value={Math.log10(D)} min={-3} max={7.2} step={0.01} onChange={(v) => setD(10 ** v)} format={() => (D < 1 ? `${fmt(D * 100)} cm` : D < 1000 ? `${fmt(D)} m` : `${fmt(D / 1000)} km`)} />
        <Slider label="Separation of the two sources" value={Math.log10(sepArc)} min={-6} max={3.3} step={0.01} onChange={(v) => setSepArc(10 ** v)} format={() => unit(sepArc)} />
        <div className="flex flex-wrap items-end gap-1.5">
          <Chip active={atm === "space"} onClick={() => setAtm("space")}>Ideal / space</Chip>
          <Chip active={atm === "seeing"} onClick={() => setAtm("seeing")}>Ground, seeing 1″</Chip>
          <Chip active={atm === "ao"} onClick={() => setAtm("ao")}>Ground + adaptive optics</Chip>
        </div>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label="Diffraction limit 1.22 λ/D" value={unit(thetaArc)} />
        <Stat label="Effective resolution" value={unit(effArc)} hint={atm === "seeing" ? "limited by atmospheric blur" : atm === "ao" ? "AO restores the diffraction limit (best case)" : undefined} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {TARGETS.map((t) => <Chip key={t.name} onClick={() => setSepArc(t.arcsec)}>{t.name}: {t.arcsec >= 1 ? `${t.arcsec}″` : t.arcsec >= 1e-3 ? `${t.arcsec * 1e3} mas` : `${t.arcsec * 1e6} µas`}</Chip>)}
      </div>
      <Note>Rayleigh criterion: two sources are just resolved when separated by 1.22 λ/D. Interferometers use their baseline as D. Seeing is modelled as a 1″ Gaussian blur (typical good site, approximate). Adaptive optics is shown at the ideal limit; real systems reach roughly 30 to 80% Strehl in the infrared, less in visible light. Angular sizes are approximate. ({`${fmt(arcsecToRad(1))}`} rad per arcsecond.)</Note>
    </Card>
  );
}

function Chirp() {
  const [m1, setM1] = useState(36);
  const [m2, setM2] = useState(29);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<{ ctx: AudioContext | null; stop?: () => void }>({ ctx: null });
  useEffect(() => () => { audio.current.stop?.(); }, [m1, m2]);
  const wf = useMemo(() => chirpWaveform(m1, m2, 20, 3200), [m1, m2]);
  const M = m1 + m2;

  const ref = useCanvas((ctx, w, h) => {
    const mid = h * 0.36;
    ctx.strokeStyle = CANVAS_COLORS.grid;
    ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();
    ctx.strokeStyle = CANVAS_COLORS.moon;
    ctx.beginPath();
    const n = wf.h.length;
    for (let px = 0; px < w; px++) {
      const i0 = Math.floor((px / w) * n), i1 = Math.max(i0 + 1, Math.floor(((px + 1) / w) * n));
      let mx = -1, mn = 1;
      for (let i = i0; i < i1 && i < n; i++) { if (wf.h[i] > mx) mx = wf.h[i]; if (wf.h[i] < mn) mn = wf.h[i]; }
      ctx.moveTo(px + 0.5, mid - mx * mid * 0.9);
      ctx.lineTo(px + 0.5, mid - mn * mid * 0.9);
    }
    ctx.stroke();
    // frequency track
    const base = h - 14, top = h * 0.62;
    ctx.strokeStyle = CANVAS_COLORS.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const fmax = Math.max(wf.f[n - 1], 100);
    for (let i = 0; i < n; i += 4) {
      const x = (i / (n - 1)) * w;
      const y = base - (wf.f[i] / fmax) * (base - top);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.font = "11px sans-serif";
    ctx.fillText("strain h (normalised)", 6, 12);
    ctx.fillText(`frequency: ${wf.f[0].toFixed(0)} Hz → ${wf.f[n - 1].toFixed(0)} Hz`, 6, top - 4);
    ctx.fillText(`${wf.duration.toFixed(2)} s`, w - 44, h - 2);
  });

  const play = () => {
    if (playing) { audio.current.stop?.(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const K = 256;
    const fr = new Float32Array(K);
    const gn = new Float32Array(K);
    for (let i = 0; i < K; i++) {
      const f = wf.f[Math.floor((i / (K - 1)) * (wf.f.length - 1))];
      fr[i] = f;
      gn[i] = 0.25 * (f / wf.f[wf.f.length - 1]) ** (2 / 3);
    }
    const dur = wf.duration * 3; // stretched x3 so it is easy to hear
    osc.type = "sine";
    osc.frequency.setValueCurveAtTime(fr, ctx.currentTime, dur);
    gain.gain.setValueCurveAtTime(gn, ctx.currentTime, dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.05);
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true; osc.onended = null;
      try { osc.stop(); } catch { /* already stopped */ }
      osc.disconnect(); gain.disconnect();
      void ctx.close().catch(() => { /* context already closed */ });
      setPlaying(false); audio.current.stop = undefined; audio.current.ctx = null;
    };
    osc.onended = stop;
    audio.current.stop = stop;
    audio.current.ctx = ctx;
    if (ctx.state === "suspended") void ctx.resume().catch(stop);
    setPlaying(true);
  };

  return (
    <Card title="Gravitational-wave chirp demo">
      <canvas ref={ref} className={canvasCls} style={{ height: 200 }} role="img" aria-label="Chirp waveform and frequency track for a black-hole merger" />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Slider label="Black hole 1" value={m1} min={5} max={80} step={1} onChange={setM1} format={(v) => `${v} M☉`} />
        <Slider label="Black hole 2" value={m2} min={5} max={80} step={1} onChange={setM2} format={(v) => `${v} M☉`} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Chirp mass" value={`${fmt(chirpMass(m1, m2))} M☉`} />
        <Stat label="Merger pitch ~" value={`${fmt(fIsco(M))} Hz`} hint="at ISCO, ringdown higher" />
        <Stat label="Horizon size" value={`${fmt(schwarzschildRadiusKm(M))} km`} hint="Schwarzschild radius, total mass" />
        <Stat label="From 20 Hz" value={`${wf.duration.toFixed(2)} s`} />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Btn onClick={play}>{playing ? "Stop sound" : "▶ Hear the chirp"}</Btn>
        <span className="text-xs text-muted">Sound plays the same pitch track, stretched 3× in time.</span>
      </div>
      <Note>Leading-order (Newtonian) inspiral only: amplitude and pitch are right in trend, not numerical-relativity accurate, and the merger and ringdown are not modelled. GW150914 (about 36 + 29 M☉, 14 Sept 2015) swept from 35 to about 250 Hz in 0.2 s. Strain at Earth is near 10⁻²¹, i.e. a 4 km LIGO arm changes by about 10⁻¹⁸ m.</Note>
    </Card>
  );
}

export function InstrumentsTab() {
  const [kind, setKind] = useState<InstrumentKind | "all">("all");
  const list = INSTRUMENTS.filter((i) => kind === "all" || i.kind === kind || (kind === "xray" && i.kind === "uv"));
  return (
    <div className="flex flex-col gap-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {KINDS.map((k) => <Chip key={k.id} active={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</Chip>)}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {list.map((i) => (
          <details key={i.id} className="rounded-xl border border-border bg-surface p-3">
            <summary className="min-h-11 min-w-11 cursor-pointer text-sm font-medium">{i.name} <span className="text-xs text-muted">· {i.where}</span></summary>
            <p className="mt-2 text-sm leading-relaxed">{i.blurb}</p>
            <ul className="mt-1 list-disc pl-5 text-xs text-muted">{i.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          </details>
        ))}
      </div>
      <Note>Instrument details are approximate, as of 2025; planned facilities (ELT, LISA, SKA) have schedules that may change.</Note>
      <Resolution />
      <Chirp />
    </div>
  );
}
