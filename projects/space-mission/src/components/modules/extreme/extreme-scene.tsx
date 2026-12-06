import { useCallback, useEffect, useRef, useState } from "react";
import { StatusBadge, ToyChip } from "./status-badge";
import { Emitter, drawHawking, drawKardashev, drawWarp, drawWormhole } from "./draw-toys";
import type { Status } from "@/modules/extreme/status";
import { HAWKING_STAGES, hawkingMission, type HawkingResult } from "@/modules/extreme/missions";
import {
  M_JUP, M_SUN, AU, T_CMB, bhEntropyOverKB, cmbCrossoverMass, dysonShellMass, dysonShellTemperature, evaporationTime, exoticMassScale,
  fmtDuration, fmtLength, fmtMass, hawkingPower, hawkingTemperature, kardashevIndex, massAtTime, probeGalaxyCrossingYears, schwarzschildRadius,
  sci, yearsToGrow, powerForKardashev,
} from "@/modules/extreme/physics";

type Tab = "hawking" | "wormhole" | "warp" | "kardashev";
const TABS: { id: Tab; label: string }[] = [
  { id: "hawking", label: "Hawking clock" },
  { id: "wormhole", label: "Wormhole" },
  { id: "warp", label: "Warp bubble" },
  { id: "kardashev", label: "Kardashev ladder" },
];

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setR(m.matches);
    const on = () => setR(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return r;
}

function Range(p: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return (
    <label className="block">
      <div className="flex justify-between text-xs text-muted">
        <span>{p.label}</span>
        <span className="text-fg">{p.show}</span>
      </div>
      <input type="range" className="min-h-11 w-full" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} aria-label={p.label} />
    </label>
  );
}
const Stat = ({ k, v }: { k: string; v: string }) => (
  <div className="rounded-lg border border-border bg-surface-2 px-2 py-1">
    <div className="text-[11px] text-muted">{k}</div>
    <div className="text-sm">{v}</div>
  </div>
);
const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm hover:border-primary/40";
const btnOn = "min-h-11 min-w-11 rounded-lg border border-primary bg-primary/15 px-3 text-sm text-primary";

const PROGRESS_KEY = "extreme:hawking-progress";
function loadDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "[]");
    return Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string" && HAWKING_STAGES.some((s) => s.id === x)))] : [];
  } catch {
    return [];
  }
}

export default function ExtremeScene({ onExit }: { onExit: () => void }) {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>("hawking");
  // Hawking
  const [logM, setLogM] = useState(11);
  const [f, setF] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [result, setResult] = useState<HawkingResult | null>(null);
  // Wormhole
  const [wMode, setWMode] = useState<"er" | "mt">("mt");
  const [logB, setLogB] = useState(2);
  const [tilt, setTilt] = useState(0.55);
  // Warp
  const [warpV, setWarpV] = useState(2);
  const [warpR, setWarpR] = useState(1.4);
  const [warpS, setWarpS] = useState(3);
  // Kardashev
  const [growth, setGrowth] = useState(2.5);
  const [years, setYears] = useState(0);
  const [au, setAu] = useState(1);
  const [pv, setPv] = useState(0.1);
  const [hop, setHop] = useState(10);
  const [pause, setPause] = useState(500);

  useEffect(() => setDone(loadDone()), []);

  const wrap = useRef<HTMLDivElement>(null);
  const cvs = useRef<HTMLCanvasElement>(null);
  const sRef = useRef({ tab, f, playing, wMode, tilt, warpV, warpR, warpS, years, growth, reduced });
  sRef.current = { tab, f, playing, wMode, tilt, warpV, warpR, warpS, years, growth, reduced };
  const anim = useRef({ emitter: new Emitter(), flash: 0, spin: 0, prog: 0, xs: -5, t: 0, lastF: 0, dirty: true, finished: false });

  const M = 10 ** logM;
  const tau = evaporationTime(M);
  const stage = HAWKING_STAGES[stageIdx];

  const setFExt = useCallback((v: number) => {
    anim.current.lastF = v;
    anim.current.finished = v >= 1;
    anim.current.flash = 0;
    setF(v);
  }, []);

  // Main loop
  useEffect(() => {
    const canvas = cvs.current;
    const box = wrap.current;
    if (!canvas || !box) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = box.clientWidth;
      h = box.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      anim.current.dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    let raf = 0;
    let last = performance.now();
    let sinceUi = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = sRef.current;
      const a = anim.current;
      const moving = !s.reduced;
      if (moving) a.t += dt;
      if (s.tab === "hawking") {
        if (s.playing && moving && a.lastF < 1) {
          a.lastF = Math.min(1, a.lastF + dt / 9);
          sinceUi += dt;
          if (sinceUi > 0.06 || a.lastF >= 1) {
            sinceUi = 0;
            setF(a.lastF);
          }
          if (a.lastF >= 1) {
            a.flash = 1;
            a.finished = true;
            setPlaying(false);
          }
        }
        if (a.flash > 0 && moving) a.flash = Math.max(0, a.flash - dt / 1.2);
        const m = Math.cbrt(Math.max(0, 1 - a.lastF));
        const r0 = Math.min(w, h) * 0.2;
        if (moving && a.lastF < 1) a.emitter.step(dt, w / 2, h / 2, Math.max(1.5, r0 * m), Math.min(160, 22 / (m * m)), 70 + 40 / m);
        else if (moving) a.emitter.step(dt, w / 2, h / 2, 1, 0, 0);
        if (moving || a.dirty || s.playing) drawHawking(ctx, w, h, { f: a.lastF, flash: a.flash, em: a.emitter });
      } else if (s.tab === "wormhole") {
        if (moving) {
          a.spin += dt * 0.25;
          a.prog = (a.prog + dt / 7) % 1.35;
        } else a.prog = 0.5;
        if (moving || a.dirty) drawWormhole(ctx, w, h, { mode: s.wMode, tilt: s.tilt, spin: a.spin, prog: Math.min(1, a.prog) });
      } else if (s.tab === "warp") {
        if (moving) {
          a.xs += dt * Math.abs(s.warpV) * 0.8;
          if (a.xs > 6) a.xs = -6;
        } else a.xs = -1;
        if (moving || a.dirty) drawWarp(ctx, w, h, { v: s.warpV, radius: s.warpR, sigma: s.warpS, xs: a.xs });
      } else {
        if (moving || a.dirty) drawKardashev(ctx, w, h, { power: 2e13 * Math.pow(1 + s.growth / 100, s.years), t: a.t });
      }
      a.dirty = false;
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // any param change => redraw (matters under reduced motion)
  useEffect(() => {
    anim.current.dirty = true;
  }, [tab, f, wMode, tilt, warpV, warpR, warpS, years, growth, reduced, logM]);

  const onMass = (v: number) => {
    setLogM(v);
    setPlaying(false);
    setFExt(0);
    setResult(null);
    anim.current.emitter.reset();
  };
  const play = () => {
    if (reduced) {
      setFExt(1);
      return;
    }
    if (anim.current.lastF >= 1) setFExt(0);
    setPlaying((p) => !p);
  };
  const testMass = () => {
    const r = hawkingMission(stage, M);
    setResult(r);
    if (r.ok) {
      const next = done.includes(stage.id) ? done : [...done, stage.id];
      setDone(next);
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
      } catch {
        /* storage may be unavailable */
      }
    }
    setFExt(0);
    anim.current.emitter.reset();
    if (reduced) setFExt(1);
    else setPlaying(true);
  };

  const tabStatus: Status = tab === "hawking" ? "strong" : tab === "wormhole" ? (wMode === "er" ? "established" : "speculative") : "speculative";
  const badgeNote =
    tab === "hawking" ? "theory; never observed" : tab === "wormhole" ? (wMode === "er" ? "maths only; not traversable" : "needs exotic matter") : tab === "warp" ? "needs exotic energy" : "hypothetical civilisations";

  const T = hawkingTemperature(M);
  const mNow = massAtTime(M, f * tau);
  const gp = hawkingPower(M);
  const b = 10 ** logB;
  const exo = exoticMassScale(b);
  const pNow = 2e13 * Math.pow(1 + growth / 100, years);
  const kNow = kardashevIndex(pNow);
  const yToI = yearsToGrow(2e13, 1e16, growth / 100);
  const rAu = au * AU;

  return (
    <div className="flex h-full w-full flex-col bg-black text-fg">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <button type="button" className={btn} onClick={onExit} aria-label="Exit extreme physics lab">
          ← Exit
        </button>
        <h2 className="text-sm font-semibold">Extreme physics lab</h2>
        <ToyChip />
      </header>
      <nav className="flex gap-1.5 overflow-x-auto border-b border-border bg-surface px-3 py-1.5" role="tablist" aria-label="Toy visualisations">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`shrink-0 ${tab === t.id ? btnOn : btn}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      <div ref={wrap} className="relative min-h-[28vh] flex-1">
        <canvas ref={cvs} className="absolute inset-0 h-full w-full" role="img" aria-label={`${TABS.find((t) => t.id === tab)?.label} illustration`} />
        <div className="pointer-events-none absolute left-2 top-2 flex flex-wrap items-center gap-1.5">
          <StatusBadge status={tabStatus} />
          <span className="rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-muted">{badgeNote}</span>
        </div>
      </div>
      <section className="max-h-[48vh] space-y-2 overflow-y-auto border-t border-border bg-surface p-3 text-sm">
        {tab === "hawking" ? (
          <>
            <Range label="Black-hole mass" value={logM} min={3} max={31} step={0.05} onChange={onMass} show={fmtMass(M)} />
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={btn} onClick={() => onMass(8)}>
                Cargo ship-ish 10⁸ kg
              </button>
              <button type="button" className={btn} onClick={() => onMass(11)}>
                Mountain 10¹¹ kg
              </button>
              <button type="button" className={btn} onClick={() => onMass(Math.log10(cmbCrossoverMass()))}>
                CMB crossover
              </button>
              <button type="button" className={btn} onClick={() => onMass(Math.log10(M_SUN))}>
                1 M☉
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              <Stat k="Horizon radius" v={fmtLength(schwarzschildRadius(M))} />
              <Stat k="Hawking temperature" v={`${sci(T)} K`} />
              <Stat k="Radiated power" v={`${sci(gp)} W`} />
              <Stat k="Lifetime (photon-only)" v={fmtDuration(tau)} />
              <Stat k="Entropy S/k_B" v={sci(bhEntropyOverKB(M))} />
              <Stat k="vs CMB (2.7 K)" v={T < T_CMB ? "colder: grows now" : "hotter: net evaporates"} />
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className={btn} onClick={play}>
                {playing ? "Pause" : f >= 1 ? "Replay" : "Run clock"}
              </button>
              <button type="button" className={btn} onClick={() => (setPlaying(false), setFExt(0), anim.current.emitter.reset())}>
                Reset
              </button>
              <div className="min-w-0 flex-1">
                <Range label="Time elapsed" value={f} min={0} max={1} step={0.001} onChange={(v) => (setPlaying(false), setFExt(v))} show={`${fmtDuration(f * tau)} · ${fmtMass(mNow)} left`} />
              </div>
            </div>
            <p className="text-xs text-muted">
              M(t) = M₀(1 − t/τ)^⅓: at 99% of the lifetime, ~22% of the initial mass remains. Radius ∝ M; glow and colour are exaggerated (real emission from big holes is far below visible light). Lifetime is the photon-only estimate; counting every particle species shortens it.
            </p>
            {f >= 1 ? (
              <div className="rounded-lg border border-danger/50 bg-danger/10 p-2 text-xs">
                <StatusBadge status="speculative" /> The very end is unknown: a final burst, a Planck-scale remnant, or something else. This needs quantum gravity, which we do not have.
              </div>
            ) : null}
            <div className="rounded-lg border border-border p-2">
              <div className="mb-1 flex items-center justify-between">
                <strong>Mission: Evaporate a black hole</strong>
                <span className="text-xs text-muted">{done.length}/{HAWKING_STAGES.length} done</span>
              </div>
              <div className="mb-1 flex flex-wrap gap-1.5">
                {HAWKING_STAGES.map((st, i) => (
                  <button key={st.id} type="button" className={i === stageIdx ? btnOn : btn} onClick={() => (setStageIdx(i), setResult(null))}>
                    {done.includes(st.id) ? "✓ " : ""}
                    {i + 1}. {st.title}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">{stage.brief} Target ≤ {fmtDuration(stage.target)}.</p>
              <div className="mt-1 flex items-center gap-2">
                <button type="button" className={btnOn} onClick={testMass}>
                  Test this mass
                </button>
                {result ? <span className={`text-xs ${result.ok ? "text-giant" : "text-danger"}`}>{result.ok ? `Success! τ = ${fmtDuration(result.tau)}` : result.reason}</span> : null}
              </div>
            </div>
          </>
        ) : null}

        {tab === "wormhole" ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" className={wMode === "er" ? btnOn : btn} onClick={() => setWMode("er")}>
                Einstein–Rosen bridge
              </button>
              <button type="button" className={wMode === "mt" ? btnOn : btn} onClick={() => setWMode("mt")}>
                Traversable (Morris–Thorne)
              </button>
            </div>
            <Range label="View angle" value={tilt} min={0.1} max={1.35} step={0.01} onChange={setTilt} show={`${Math.round((tilt * 180) / Math.PI)}°`} />
            {wMode === "mt" ? (
              <>
                <Range label="Throat radius b" value={logB} min={0} max={5} step={0.05} onChange={setLogB} show={fmtLength(b)} />
                <div className="grid grid-cols-2 gap-1.5">
                  <Stat k="Negative mass scale ≈ b c²/G" v={`−${sci(exo)} kg`} />
                  <Stat k="in familiar units" v={exo > 0.1 * M_SUN ? `${(exo / M_SUN).toPrecision(2)} M☉` : `${(exo / M_JUP).toPrecision(2)} Jupiter masses`} />
                </div>
                <div className="rounded-lg border border-danger/50 bg-danger/10 p-2 text-xs">
                  <StatusBadge status="speculative" className="mr-1" />
                  A traversable throat needs matter with negative energy density that violates the null energy condition. None is known in the amount required. Profile drawn: r = b·cosh(z/b), a zero-tidal toy. The mass scale is order-of-magnitude and model-dependent.
                </div>
              </>
            ) : (
              <div className="rounded-lg border border-border p-2 text-xs">
                <StatusBadge status="established" className="mr-1" />
                The Einstein–Rosen bridge is real mathematics (Schwarzschild: r = r_s + z²/4r_s, Flamm's paraboloid). It is not a passage: the red ring is the throat pinching shut before a traveller (even light) can cross, and holes formed by collapsing stars do not have it.
              </div>
            )}
            <p className="text-xs text-muted">Embedding diagram: a 2D slice of space drawn as a curved surface. Distances are in units of the throat radius.</p>
          </>
        ) : null}

        {tab === "warp" ? (
          <>
            <Range label="Ship speed (× light, toy)" value={warpV} min={0} max={3} step={0.05} onChange={setWarpV} show={`${warpV.toFixed(2)} c`} />
            <Range label="Bubble radius" value={warpR} min={0.6} max={2.4} step={0.05} onChange={setWarpR} show={`${warpR.toFixed(2)} units`} />
            <Range label="Wall steepness σ" value={warpS} min={1} max={8} step={0.1} onChange={setWarpS} show={warpS.toFixed(1)} />
            <div className="rounded-lg border border-danger/50 bg-danger/10 p-2 text-xs">
              <StatusBadge status="speculative" className="mr-1" />
              Alcubierre (1994): the metric contracts space ahead (blue) and expands it behind (amber) while the ship stays at rest inside. Required energy scales roughly as v² and grows for thin walls. The original design needs negative energy of order −10⁶⁴ kg (Pfenning &amp; Ford 1997); reduced designs still need star-scale amounts. Later positive-energy proposals (2021) are subluminal or disputed.
            </div>
            <p className="text-xs text-muted">Sketch only: the grid amplitude is normalised so lines never fold, so it is not to scale and not a solution of Einstein's equations. The colour shows the sign of the volume expansion θ = v_s (x/r) f′(r). The crew could not steer or stop it, since the bubble interior is causally disconnected from its front wall.</p>
          </>
        ) : null}

        {tab === "kardashev" ? (
          <>
            <Range label="Energy-use growth per year" value={growth} min={0.5} max={5} step={0.1} onChange={setGrowth} show={`${growth.toFixed(1)}%`} />
            <Range label="Years from now" value={years} min={0} max={3000} step={5} onChange={setYears} show={`${years} yr`} />
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              <Stat k="Power" v={`${sci(pNow)} W`} />
              <Stat k="Sagan index K" v={kNow.toFixed(2)} />
              <Stat k="Today's K" v="≈ 0.73" />
              <Stat k="Years to Type I" v={`${Math.round(yToI)} yr (${(growth).toFixed(1)}%/yr)`} />
            </div>
            <p className="text-xs text-muted">
              Sagan: K = (log₁₀P − 6)/10. Round numbers: Type I ≈ 10¹⁶ W, II ≈ 10²⁶ W, III ≈ 10³⁶ W (Kardashev's original values were ≈4×10¹², 4×10²⁶, 4×10³⁷ W). Power for K = 1.5 is {sci(powerForKardashev(1.5))} W. Exponential growth cannot continue for thousands of years; this is an illustration, not a forecast.
            </p>
            <div className="rounded-lg border border-danger/50 bg-danger/10 p-2 text-xs">
              <StatusBadge status="speculative" className="mr-1" />
              No Type II or III civilisation is known. Dyson spheres and von Neumann probes below are thought experiments.
            </div>
            <div className="rounded-lg border border-border p-2">
              <strong className="text-xs">Dyson shell (thin, one-sided radiator)</strong>
              <Range label="Shell radius" value={au} min={0.3} max={3} step={0.05} onChange={setAu} show={`${au.toFixed(2)} AU`} />
              <div className="grid grid-cols-2 gap-1.5">
                <Stat k="Equilibrium temperature" v={`${Math.round(dysonShellTemperature(rAu))} K`} />
                <Stat k="Mass at 1 m thick (1000 kg/m³)" v={`${sci(dysonShellMass(rAu, 1, 1000))} kg ≈ ${(dysonShellMass(rAu, 1, 1000) / M_JUP).toPrecision(2)} M_Jup`} />
              </div>
              <p className="mt-1 text-xs text-muted">A shell would shine in the infrared at hundreds of kelvin. Rigid shells are mechanically unstable, so a swarm of orbiting collectors is the realistic variant.</p>
            </div>
            <div className="rounded-lg border border-border p-2">
              <strong className="text-xs">Von Neumann probes crossing the Milky Way</strong>
              <Range label="Probe speed" value={pv} min={0.01} max={0.5} step={0.01} onChange={setPv} show={`${(pv * 100).toFixed(0)}% c`} />
              <Range label="Hop distance" value={hop} min={1} max={50} step={1} onChange={setHop} show={`${hop} ly`} />
              <Range label="Pause to replicate" value={pause} min={0} max={2000} step={10} onChange={setPause} show={`${pause} yr`} />
              <Stat k="Time to cover 100,000 ly" v={`${sci(probeGalaxyCrossingYears(pv, hop, pause))} yr`} />
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
