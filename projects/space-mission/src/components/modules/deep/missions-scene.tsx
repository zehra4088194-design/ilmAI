import { useEffect, useMemo, useRef, useState } from "react";
import { systemById, planetA, systemLum } from "@/modules/deep/data/systems";
import { HAB_TARGETS, TRAPPIST_CHAIN, TRAPPIST_LETTERS, checkHabOrbit, checkTrappist, periodsFromRatios, type HabTarget } from "@/modules/deep/missions";
import { HZ_STATUS_TEXT, fmt, fmtLockYears, habitableZone, keplerA, nearestResonance } from "@/modules/deep/physics";
import { teffToRgb } from "@/modules/deep/draw/color";
import { drawStarDisc, drawStarfield, makeStarfield, TAU, clamp } from "@/modules/deep/draw/primitives";
import { useCanvasLoop, usePrefersReducedMotion } from "./use-canvas";
import { Btn, Chip, ChipRow, Note, SceneShell, Slider, Stat } from "./ui";

const stars = makeStarfield(120, 57);
type Mode = "trappist" | "habitable";
const T1 = systemById("trappist1");
const T1_MASS = T1.host!.massSolar;
const PLANET_COLORS = ["#e0794a", "#d8955a", "#cfb067", "#7fc79a", "#6fb4d6", "#8f9be0", "#b7c3d9"];

export default function MissionsScene({ onExit }: { onExit: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<Mode>("trappist");

  // --- Build TRAPPIST-1: six neighbour period ratios, starting from plain 1.5 each.
  const [ratios, setRatios] = useState<number[]>([1.5, 1.5, 1.5, 1.5, 1.5, 1.5]);
  const [showHint, setShowHint] = useState(false);
  const [showHzT, setShowHzT] = useState(true);
  const check = useMemo(() => checkTrappist(ratios), [ratios]);
  const periods = check.periods;

  // --- Find a habitable orbit
  const [targetIdx, setTargetIdx] = useState(0);
  const [aLog, setALog] = useState(Math.log10(0.5));
  const [showHzH, setShowHzH] = useState(false);
  const [solved, setSolved] = useState<Record<string, boolean>>({});
  const target: HabTarget = HAB_TARGETS[targetIdx]!;
  const aAU = Math.pow(10, aLog);
  const hab = useMemo(() => checkHabOrbit(target, aAU), [target, aAU]);
  const hzH = useMemo(() => habitableZone(target.lumSolar, target.teffK), [target]);
  const solvedCount = Object.values(solved).filter(Boolean).length;

  const simDays = useRef(0);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const trappistHz = useMemo(() => habitableZone(systemLum(T1), T1.host!.teffK), []);
  const realA = useMemo(() => T1.planets.map((p) => planetA(T1, p)), []);

  const { canvasRef } = useCanvasLoop((ctx, w, h, t, dt) => {
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, w, h, stars);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.max(60, Math.min(w, h) / 2 - 16);
    if (!reduced) simDays.current += dt * (modeRef.current === "trappist" ? 3 : 0);
    if (mode === "trappist") {
      const aMax = 0.075;
      const r0 = maxR * 0.1;
      const px = (a: number) => r0 + (a / aMax) * (maxR - r0);
      if (showHzT) {
        ctx.beginPath();
        ctx.arc(cx, cy, px(trappistHz.optimisticOuter), 0, TAU);
        ctx.arc(cx, cy, px(trappistHz.optimisticInner), 0, TAU, true);
        ctx.fillStyle = "rgba(90,200,120,0.10)";
        ctx.fill("evenodd");
        ctx.beginPath();
        ctx.arc(cx, cy, px(trappistHz.conservativeOuter), 0, TAU);
        ctx.arc(cx, cy, px(trappistHz.conservativeInner), 0, TAU, true);
        ctx.fillStyle = "rgba(90,200,120,0.2)";
        ctx.fill("evenodd");
      }
      drawStarDisc(ctx, cx, cy, 7, teffToRgb(T1.host!.teffK));
      ctx.font = "11px system-ui, sans-serif";
      // hint rings: where the real planets are
      if (showHint) {
        ctx.setLineDash([2, 5]);
        ctx.strokeStyle = "rgba(227,164,69,0.5)";
        ctx.lineWidth = 1;
        for (const a of realA) {
          ctx.beginPath();
          ctx.arc(cx, cy, px(a), 0, TAU);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }
      periods.forEach((P, i) => {
        const a = keplerA(T1_MASS, P);
        const rad = px(a);
        const locked = i === 0 ? true : check.locked[i - 1]!;
        ctx.strokeStyle = locked ? "rgba(120,230,150,0.45)" : "rgba(180,190,210,0.25)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(rad, maxR * 1.4), 0, TAU);
        ctx.stroke();
        if (rad > maxR * 1.05) return;
        const ph = (TAU * simDays.current) / P + i * 1.1;
        const x = cx + Math.cos(ph) * rad;
        const y = cy + Math.sin(ph) * rad;
        ctx.fillStyle = PLANET_COLORS[i]!;
        ctx.beginPath();
        ctx.arc(x, y, 4.6, 0, TAU);
        ctx.fill();
        ctx.fillStyle = locked ? "#8fe3a8" : "#cfd3cc";
        ctx.fillText(TRAPPIST_LETTERS[i]!, x + 7, y - 6);
      });
      ctx.fillStyle = "rgba(160,165,160,0.75)";
      ctx.fillText("Orbits to scale. Green ring = locked into the right resonance. Everything fits inside Mercury's orbit.", 12, h - 12);
      return;
    }
    // habitable orbit mode: log radial scale around the target's zone
    const lo = Math.log10(hzH.optimisticInner * 0.12);
    const hi = Math.log10(hzH.optimisticOuter * 5);
    const px = (a: number) => maxR * 0.06 + ((Math.log10(a) - lo) / (hi - lo)) * (maxR * 0.94);
    if (showHzH) {
      ctx.beginPath();
      ctx.arc(cx, cy, px(hzH.optimisticOuter), 0, TAU);
      ctx.arc(cx, cy, px(hzH.optimisticInner), 0, TAU, true);
      ctx.fillStyle = "rgba(90,200,120,0.10)";
      ctx.fill("evenodd");
      ctx.beginPath();
      ctx.arc(cx, cy, px(hzH.conservativeOuter), 0, TAU);
      ctx.arc(cx, cy, px(hzH.conservativeInner), 0, TAU, true);
      ctx.fillStyle = "rgba(90,200,120,0.22)";
      ctx.fill("evenodd");
    }
    drawStarDisc(ctx, cx, cy, clamp(6 + Math.log10(1 + target.lumSolar * 50) * 3, 6, 15), teffToRgb(target.teffK));
    const rad = clamp(px(aAU), 4, maxR);
    ctx.strokeStyle = hab.ok ? "rgba(120,230,150,0.8)" : "rgba(180,190,210,0.35)";
    ctx.lineWidth = hab.ok ? 2 : 1;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, TAU);
    ctx.stroke();
    const ang = t * (0.35 / Math.max(0.08, Math.sqrt(aAU ** 3 / target.massSolar) * 0.5 + 0.1));
    const x = cx + Math.cos(reduced ? 0.8 : ang) * rad;
    const y = cy + Math.sin(reduced ? 0.8 : ang) * rad;
    const pg = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 6);
    pg.addColorStop(0, hab.ok ? "#bff5cf" : "#a9c5e6");
    pg.addColorStop(1, hab.ok ? "#2f8d57" : "#3a587f");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(x, y, 6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(160,165,160,0.75)";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText("Log scale. An Earth-mass, Earth-size test planet.", 12, h - 12);
  });

  // Record success as soon as the player is inside the zone.
  useEffect(() => {
    if (mode === "habitable" && hab.ok) setSolved((s) => (s[target.id] ? s : { ...s, [target.id]: true }));
  }, [mode, hab.ok, target.id]);

  return (
    <SceneShell title="Missions" subtitle={mode === "trappist" ? "Build TRAPPIST-1" : "Find a habitable orbit"} onExit={onExit}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ChipRow>
          <Chip active={mode === "trappist"} onClick={() => setMode("trappist")}>Build TRAPPIST-1</Chip>
          <Chip active={mode === "habitable"} onClick={() => setMode("habitable")}>Find a habitable orbit</Chip>
        </ChipRow>
        <canvas ref={canvasRef} className="min-h-0 w-full flex-1 touch-none" role="img" aria-label={mode === "trappist" ? "Seven planets orbiting a small red star" : `Test planet orbiting ${target.name}`} />
      </div>
      <aside className="max-h-[50%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 md:max-h-none md:w-[22rem] md:border-l md:border-t-0">
        {mode === "trappist" ? (
          <>
            <Note>
              <b>Goal:</b> rebuild TRAPPIST-1. Planet b is fixed at 1.51 days. Set how many times longer each planet's year is than its inner neighbour's so that every pair locks into the observed resonance: <b>8:5, 5:3, 3:2, 3:2, 4:3, 3:2</b> (within {1.5}%).
            </Note>
            {ratios.map((r, i) => {
              const [p, q] = TRAPPIST_CHAIN[i]!;
              const near = nearestResonance(r);
              return (
                <div key={i}>
                  <Slider
                    label={`${TRAPPIST_LETTERS[i + 1]} / ${TRAPPIST_LETTERS[i]} period ratio · target ${p}:${q}`}
                    value={r}
                    min={1.1}
                    max={2.2}
                    step={0.005}
                    onChange={(v) => setRatios((rs) => rs.map((x, k) => (k === i ? v : x)))}
                    format={(v) => `${v.toFixed(3)} ≈ ${near.p}:${near.q}`}
                  />
                  <p className={`text-[11px] ${check.locked[i] ? "text-[#8fe3a8]" : "text-muted"}`}>
                    {check.locked[i] ? "Locked ✓" : `${check.errorsPct[i]!.toFixed(1)}% from ${p}:${q}`} · period {fmt(periods[i + 1]!)} d
                  </p>
                </div>
              );
            })}
            <div className="flex flex-wrap gap-1.5">
              <Chip active={showHint} onClick={() => setShowHint(!showHint)}>Show real orbits</Chip>
              <Chip active={showHzT} onClick={() => setShowHzT(!showHzT)}>Habitable zone</Chip>
            </div>
            <Btn onClick={() => setRatios([1.5, 1.5, 1.5, 1.5, 1.5, 1.5])}>Reset</Btn>
            {check.solved ? (
              <Note tone="warn">
                Mission complete! All six pairs are in resonance, like the real system. Planets e, f and g (the green band) get Earth-like starlight. In real life such chains likely come from planets migrating inward together in the disc and locking into resonance.
              </Note>
            ) : (
              <p className="text-xs text-muted">{check.locked.filter(Boolean).length} of 6 pairs locked.</p>
            )}
            <p className="text-[10px] text-muted">Resonances: planet b makes 8 orbits while c makes 5, and so on. Orbit sizes come from Kepler's third law with a 0.0898 M☉ star. Real values: Agol et al. 2021.</p>
          </>
        ) : (
          <>
            <Note>
              <b>Goal:</b> place an Earth-like planet inside the <i>conservative habitable zone</i> of each of the five stars. Dim stars need close orbits, bright stars far ones. {solvedCount} of {HAB_TARGETS.length} done.
            </Note>
            <div className="flex flex-wrap gap-1.5">
              {HAB_TARGETS.map((t, i) => (
                <Chip key={t.id} active={i === targetIdx} onClick={() => { setTargetIdx(i); setALog(Math.log10(t.id === "t1" || t.id === "m" ? 0.2 : 0.5)); }}>
                  {solved[t.id] ? "✓ " : ""}{t.name.replace(/^An? /, "").split(" like")[0]}
                </Chip>
              ))}
            </div>
            <p className="text-xs leading-snug">{target.blurb}</p>
            <Slider label="Orbital distance" value={aLog} min={-2.2} max={1} step={0.01} onChange={setALog} format={() => `${fmt(aAU)} AU`} />
            <div className="rounded-lg border border-border bg-surface-2 p-2">
              <Stat k="Starlight" v={`${fmt(hab.fluxS)} × Earth`} />
              <Stat k="Equilibrium temp." v={`${Math.round(hab.teqK)} K (${Math.round(hab.teqK - 273.15)} °C)`} />
              <Stat k="Year length" v={hab.periodDays < 100 ? `${fmt(hab.periodDays)} days` : `${fmt(hab.periodDays / 365.25)} years`} />
              <Stat k="Tidal lock time" v={`${fmtLockYears(hab.lockYears)}${hab.locked ? " (likely locked)" : ""}`} />
              <Stat k="Habitability score (toy)" v={Math.round(hab.score)} />
            </div>
            <Note tone={hab.ok ? "warn" : "muted"}>{HZ_STATUS_TEXT[hab.status]}{hab.ok ? ". Mission target reached." : "."}</Note>
            <div className="flex flex-wrap gap-1.5">
              <Chip active={showHzH} onClick={() => setShowHzH(!showHzH)}>Show habitable zone (hint)</Chip>
            </div>
            {hab.ok && hab.locked ? <Note>Bonus fact: a planet in this zone would probably be tidally locked, one face always toward its star. Only stars like the Sun let a habitable-zone planet spin freely.</Note> : null}
            <p className="text-[10px] text-muted">Habitable zone: Kopparapu et al. 2013 conservative limits (runaway greenhouse to maximum greenhouse) for a 1 M⊕ planet. It says where liquid surface water is <i>possible</i>, not that life exists.</p>
          </>
        )}
      </aside>
    </SceneShell>
  );
}
