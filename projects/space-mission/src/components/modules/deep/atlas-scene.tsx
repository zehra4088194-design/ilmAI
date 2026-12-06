import { useMemo, useRef, useState } from "react";
import { SYSTEMS, systemById, planetA, systemLum, orbitedMass, type ExoPlanet, type ExoSystem, type PlanetKind } from "@/modules/deep/data/systems";
import { habitability, SCORE_EXPLAINER, SCORE_FORMULA } from "@/modules/deep/habitability";
import {
  HZ_STATUS_TEXT,
  classifyPlanet,
  densityGcc,
  equilibriumTempK,
  fmt,
  fmtLockYears,
  habitableZone,
  hzStatus,
  insolation,
  planetLockYears,
  estimateRadiusEarth,
} from "@/modules/deep/physics";
import { teffToRgb, rgba } from "@/modules/deep/draw/color";
import { drawStarDisc, drawStarfield, glow, makeStarfield, TAU, clamp } from "@/modules/deep/draw/primitives";
import { useCanvasLoop, usePrefersReducedMotion } from "./use-canvas";
import { Bar, Btn, Chip, ChipRow, Note, SceneShell, Slider, Stat } from "./ui";

const KIND_COLOR: Record<PlanetKind, [number, number, number]> = {
  rocky: [150, 170, 200],
  "super-earth": [120, 190, 170],
  "mini-neptune": [110, 170, 230],
  neptune: [90, 140, 230],
  "hot-jupiter": [240, 170, 90],
  "gas-giant": [225, 190, 140],
  lava: [255, 110, 50],
  ice: [190, 225, 245],
  "rogue-giant": [190, 90, 70],
};

const starfield = makeStarfield(140, 11);

type Pos = { id: string; x: number; y: number; r: number };

/** Radial mapping from AU to pixels. Linear, or logarithmic so tight and wide systems both fit. */
function makeScale(sys: ExoSystem, maxR: number, log: boolean) {
  const as = sys.planets.map((p) => planetA(sys, p)).filter((a) => a > 0);
  const hz = sys.host && sys.hostKind === "main-sequence" ? habitableZone(systemLum(sys), sys.host.teffK) : null;
  const aMax = Math.max(...as, 0.001) * 1.12;
  const aMin = Math.min(...as, aMax) * 0.5;
  const r0 = maxR * 0.1;
  if (!log) return { px: (a: number) => r0 + (a / aMax) * (maxR - r0), hz, aMax };
  const l0 = Math.log(aMin * 0.5);
  const l1 = Math.log(aMax);
  return { px: (a: number) => r0 + ((Math.log(Math.max(a, 1e-6)) - l0) / (l1 - l0)) * (maxR - r0), hz, aMax };
}

function drawPlanet(ctx: CanvasRenderingContext2D, p: ExoPlanet, x: number, y: number, r: number, sx: number, sy: number, t: number, selected: boolean) {
  const col = KIND_COLOR[p.kind];
  const ang = Math.atan2(sy - y, sx - x); // toward star
  if (p.kind === "lava") glow(ctx, x, y, r * 3.2, [255, 90, 30], 0.7);
  if (p.id === "hd209-b") {
    // evaporating tail, away from the star
    ctx.strokeStyle = "rgba(240,190,120,0.28)";
    ctx.lineWidth = r * 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - Math.cos(ang) * r * 5, y - Math.sin(ang) * r * 5);
    ctx.stroke();
  }
  if (p.id === "wasp12-b") {
    // tidally stretched "egg" pointing at the star (exaggerated)
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = rgba(col, 1);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.45, r * 0.95, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  } else {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, rgba([Math.min(255, col[0] + 60), Math.min(255, col[1] + 60), Math.min(255, col[2] + 60)], 1));
    g.addColorStop(1, rgba([Math.round(col[0] * 0.55), Math.round(col[1] * 0.55), Math.round(col[2] * 0.55)], 1));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
  if (selected) {
    ctx.strokeStyle = "#e3a445";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 5 + Math.sin(t * 4) * 0.8, 0, TAU);
    ctx.stroke();
  }
}

export default function AtlasScene({ onExit }: { onExit: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [sysId, setSysId] = useState("trappist1");
  const [selId, setSelId] = useState<string>("t1-e");
  const [speedLog, setSpeedLog] = useState(0); // log10 of simulated days per real second
  const [paused, setPaused] = useState<boolean | null>(null);
  const [logScale, setLogScale] = useState(false);
  const [showHz, setShowHz] = useState(true);
  const [explain, setExplain] = useState(false);
  const sys = systemById(sysId);
  const sel = sys.planets.find((p) => p.id === selId) ?? sys.planets[0]!;
  const simDays = useRef(0);
  const visualTime = useRef(0);
  const positions = useRef<Pos[]>([]);
  const bg = useRef({ x: 0 });
  const isPaused = paused ?? reduced;

  const pickSystem = (id: string) => {
    const s = systemById(id);
    setSysId(id);
    setSelId(s.planets[Math.min(s.planets.length - 1, id === "trappist1" ? 3 : 0)]!.id);
    simDays.current = 0;
    // Sensible default speed: ~one orbit of the innermost planet per 6 s.
    const per = Math.min(...s.planets.map((p) => p.periodDays).filter((d) => d > 0), 365);
    setSpeedLog(Math.round(Math.log10(Math.max(per / 6, 0.01)) * 4) / 4);
    setLogScale(s.id === "55cnc" || s.id === "kepler186");
  };

  const info = useMemo(() => {
    const a = planetA(sys, sel);
    const lum = systemLum(sys);
    const teff = sys.host?.teffK ?? 0;
    const hz = sys.hostKind === "main-sequence" && sys.host ? habitableZone(lum, teff) : null;
    const status = sys.hostKind === "main-sequence" && sys.host && a > 0 ? hzStatus(lum, teff, a) : null;
    const rKnown = sel.radiusEarth !== undefined;
    const rUsed = sel.radiusEarth ?? (sel.massEarth ? estimateRadiusEarth(sel.massEarth) : undefined);
    const hab = habitability({ hostKind: sys.hostKind, teffK: teff, lumSolar: lum, aAU: a || 1, radiusEarth: sel.radiusEarth, massEarth: sel.massEarth });
    const teq = a > 0 ? equilibriumTempK(lum, a, sel.albedo ?? 0.3) : null;
    const lock = a > 0 && sel.massEarth && rUsed ? planetLockYears(a, orbitedMass(sys), sel.massEarth, rUsed) : null;
    return { a, lum, hz, status, rKnown, rUsed, hab, teq, lock, flux: a > 0 ? insolation(lum, a) : null };
  }, [sys, sel]);

  const { canvasRef } = useCanvasLoop((ctx, w, h, _t, dt) => {
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    if (!isPaused) {
      simDays.current += dt * Math.pow(10, speedLog);
      visualTime.current += dt;
      bg.current.x += dt * 2;
    }
    const t = visualTime.current;
    drawStarfield(ctx, w, h, starfield, sys.hostKind === "none" ? bg.current.x * 3 : 0, 0);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.max(60, Math.min(w, h) / 2 - 18);
    const sc = makeScale(sys, maxR, logScale);
    const days = simDays.current;
    positions.current.length = 0;

    if (sys.hostKind === "none") {
      // Rogue planets: no star, no orbit, a slow drift across a dark sky.
      sys.planets.forEach((p, i) => {
        const speed = 6 + i * 4;
        const x = (((cx * 0.4 + i * w * 0.45 + simDays.current * speed * 0.02) % (w + 160)) + (w + 160)) % (w + 160) - 80;
        const y = h * (0.35 + i * 0.3);
        const r = 17 + i * 3;
        glow(ctx, x, y, r * 3, [150, 60, 50], 0.35); // faint infrared glow of leftover heat
        drawPlanet(ctx, p, x, y, r, x + 100, y, t, p.id === sel.id);
        positions.current.push({ id: p.id, x, y, r: r + 12 });
        ctx.fillStyle = "#cfd3cc";
        ctx.font = "11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.name, x, y + r + 16);
      });
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(160,165,160,0.7)";
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillText("No star, no orbit. Drifting through the dark. Colours are illustrative.", 12, h - 12);
      return;
    }

    const host = sys.host!;
    const hostRgb = teffToRgb(host.teffK);
    // Habitable zone bands
    if (showHz && sc.hz) {
      const { optimisticInner, conservativeInner, conservativeOuter, optimisticOuter } = sc.hz;
      const rIn = sc.px(optimisticInner);
      const rOut = sc.px(optimisticOuter);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(rOut, 1), 0, TAU);
      ctx.arc(cx, cy, Math.max(Math.min(rIn, rOut), 0), 0, TAU, true);
      ctx.fillStyle = "rgba(90,200,120,0.10)";
      ctx.fill("evenodd");
      ctx.beginPath();
      ctx.arc(cx, cy, sc.px(conservativeOuter), 0, TAU);
      ctx.arc(cx, cy, Math.min(sc.px(conservativeInner), sc.px(conservativeOuter)), 0, TAU, true);
      ctx.fillStyle = "rgba(90,200,120,0.20)";
      ctx.fill("evenodd");
      ctx.restore();
      ctx.strokeStyle = "rgba(120,220,150,0.35)";
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 1;
      for (const r of [rIn, rOut]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, TAU);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(140,230,165,0.8)";
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillText("habitable zone", cx + sc.px(conservativeOuter) * 0.707 + 4, cy - sc.px(conservativeOuter) * 0.707 - 4);
    }

    // Orbits
    ctx.lineWidth = 1;
    for (const p of sys.planets) {
      const a = planetA(sys, p);
      ctx.strokeStyle = p.id === sel.id ? "rgba(227,164,69,0.55)" : "rgba(160,170,190,0.22)";
      ctx.beginPath();
      ctx.arc(cx, cy, sc.px(a), 0, TAU);
      ctx.stroke();
    }

    // Stars
    const starPx = clamp(7 + Math.log10(1 + host.radiusSolar * 10) * 5, 7, 20);
    if (sys.companion) {
      // Circumbinary: two stars orbit their barycentre.
      const c = sys.companion;
      const ph = (TAU * days) / c.binaryPeriodDays;
      const total = host.massSolar + c.massSolar;
      const sep = clamp(sc.px(c.binarySepAU) * 0.55, 10, maxR * 0.18);
      const rA = (c.massSolar / total) * sep;
      const rB = (host.massSolar / total) * sep;
      drawStarDisc(ctx, cx + Math.cos(ph) * rA, cy + Math.sin(ph) * rA, starPx, hostRgb);
      drawStarDisc(ctx, cx - Math.cos(ph) * rB, cy - Math.sin(ph) * rB, starPx * 0.62, teffToRgb(c.teffK));
    } else if (sys.hostKind === "pulsar") {
      glow(ctx, cx, cy, 34, [120, 160, 255], 0.5);
      const spin = t * 0.9; // slowed hugely; the real pulsar spins 160 times a second
      for (let k = 0; k < 2; k++) {
        const a = spin + k * Math.PI;
        const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * maxR * 0.5, cy + Math.sin(a) * maxR * 0.5);
        g.addColorStop(0, "rgba(150,190,255,0.5)");
        g.addColorStop(1, "rgba(150,190,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, maxR * 0.5, a - 0.09, a + 0.09);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#dfe9ff";
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, TAU);
      ctx.fill();
    } else {
      drawStarDisc(ctx, cx, cy, starPx, hostRgb);
    }

    // Planets
    for (const p of sys.planets) {
      const a = planetA(sys, p);
      const ph = (TAU * days) / p.periodDays + p.id.length * 1.3;
      const rad = sc.px(a);
      const x = cx + Math.cos(ph) * rad;
      const y = cy + Math.sin(ph) * rad;
      const r = clamp(3.5 + Math.log2(1 + (p.radiusEarth ?? (p.massEarth ? estimateRadiusEarth(p.massEarth) : 1.5))) * 1.9, 3.5, 13);
      drawPlanet(ctx, p, x, y, r, cx, cy, t, p.id === sel.id);
      positions.current.push({ id: p.id, x, y, r: r + 12 });
      if (p.id === sel.id || sys.planets.length <= 5) {
        ctx.fillStyle = p.id === sel.id ? "#e3a445" : "rgba(200,205,200,0.8)";
        ctx.font = "11px system-ui, sans-serif";
        ctx.fillText(p.letter || p.name, x + r + 3, y - r - 2);
      }
    }
    ctx.fillStyle = "rgba(160,165,160,0.7)";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText(logScale ? "Orbits: log scale. Sizes exaggerated." : "Orbits to scale (linear). Sizes exaggerated.", 12, h - 12);
  });

  const onPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    let best: Pos | null = null;
    let bd = 1e9;
    for (const p of positions.current) {
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < p.r + 14 && d < bd) {
        best = p;
        bd = d;
      }
    }
    if (best) setSelId(best.id);
  };

  const h = info.hab;
  const star = sys.host;
  return (
    <SceneShell title="Exoplanet Atlas" subtitle={`${sys.name} · ${sys.tagline}`} onExit={onExit}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ChipRow>
          {SYSTEMS.map((s) => (
            <Chip key={s.id} active={s.id === sysId} onClick={() => pickSystem(s.id)}>
              {s.name}
            </Chip>
          ))}
        </ChipRow>
        <canvas ref={canvasRef} className="min-h-0 w-full flex-1 touch-none" onPointerDown={onPointer} role="img" aria-label={`Top-down orbit diagram of ${sys.name}. Tap a planet for details.`} />
        <div className="flex shrink-0 flex-wrap items-end gap-x-4 gap-y-1 border-t border-border bg-surface px-3 py-2">
          <div className="w-44 min-w-36 flex-1">
            <Slider label={isPaused ? "Speed (paused)" : "Speed"} value={speedLog} min={-2} max={4} step={0.25} onChange={setSpeedLog} format={(v) => `${fmt(Math.pow(10, v))} d/s`} />
          </div>
          <Btn onClick={() => setPaused(!isPaused)}>{isPaused ? "Play" : "Pause"}</Btn>
          {sys.hostKind === "main-sequence" ? <Chip active={showHz} onClick={() => setShowHz(!showHz)}>Habitable zone</Chip> : null}
          <Chip active={logScale} onClick={() => setLogScale(!logScale)}>Log scale</Chip>
        </div>
      </div>
      <aside className="max-h-[44%] shrink-0 overflow-y-auto border-t border-border bg-surface p-3 md:max-h-none md:w-[22rem] md:border-l md:border-t-0">
        <h3 className="text-base font-semibold">{sel.name}</h3>
        <p className="mb-2 text-xs text-muted">
          {classifyPlanet(info.rUsed ?? 1, sel.massEarth)}
          {sel.candidate ? " (candidate)" : ""} · {sys.discovered}
        </p>
        <p className="mb-2 text-xs leading-snug">{sel.note}</p>
        <div className="mb-2">
          {sel.massEarth !== undefined ? <Stat k={sel.minMass ? "Mass (minimum)" : "Mass"} v={sel.massEarth > 100 ? `${fmt(sel.massEarth / 317.8)} M♃` : `${fmt(sel.massEarth)} M⊕`} /> : <Stat k="Mass" v="not measured" />}
          <Stat k="Radius" v={info.rUsed === undefined ? "unknown" : `${fmt(info.rUsed)} R⊕${info.rKnown ? "" : " (estimated)"}`} />
          {sel.massEarth !== undefined && sel.radiusEarth !== undefined ? <Stat k="Density" v={`${fmt(densityGcc(sel.massEarth, sel.radiusEarth))} g/cm³`} /> : null}
          {sel.periodDays > 0 ? <Stat k="Orbital period" v={sel.periodDays < 100 ? `${fmt(sel.periodDays)} days` : `${fmt(sel.periodDays / 365.25)} years`} /> : null}
          {info.a > 0 ? <Stat k="Distance from star" v={`${fmt(info.a)} AU`} /> : null}
          {info.flux !== null ? <Stat k="Starlight" v={`${fmt(info.flux)} × Earth`} /> : null}
          {info.teq !== null ? <Stat k="Equilibrium temp." v={`${Math.round(info.teq)} K (${Math.round(info.teq - 273.15)} °C)`} /> : null}
          {info.lock !== null ? <Stat k="Tidal lock time" v={info.lock < 4.6e9 ? `${fmtLockYears(info.lock)} (likely locked)` : fmtLockYears(info.lock)} /> : null}
          {star ? <Stat k="Host star" v={`${star.spectral}, ${fmt(star.massSolar)} M☉`} /> : null}
          <Stat k="Distance from us" v={`${Math.round(sys.distanceLy).toLocaleString("en-US")} ly`} />
        </div>
        {info.status ? <Note>{HZ_STATUS_TEXT[info.status]}</Note> : sys.hostKind === "none" ? <Note>No star means no habitable zone.</Note> : null}
        <div className="mt-3 rounded-lg border border-border bg-surface-2 p-2">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Habitability score</span>
            <span className="text-xl font-semibold tabular-nums text-primary">{Math.round(h.score)}</span>
          </div>
          <p className="mb-1 text-[11px] leading-snug text-muted">A toy Earth-likeness score. Not a probability of life.</p>
          <div className="space-y-1.5">
            <Bar label="Starlight" value={h.flux} weight="40%" />
            <Bar label="Size" value={h.size} weight="25%" hint={h.radiusUsed ? `${fmt(h.radiusUsed)} R⊕` : "unknown"} />
            <Bar label="Host star" value={h.host} weight="35%" />
          </div>
          {h.notes.map((n) => (
            <p key={n} className="mt-1 text-[11px] text-muted">
              · {n}
            </p>
          ))}
          <button type="button" className="mt-2 min-h-11 min-w-11 text-xs text-primary underline" onClick={() => setExplain(!explain)} aria-expanded={explain}>
            {explain ? "Hide" : "How is this calculated?"}
          </button>
          {explain ? (
            <div className="mt-1 space-y-1.5 text-[11px] leading-snug text-muted">
              <code className="block rounded bg-black/30 p-1 text-[#e7e2d6]">{SCORE_FORMULA}</code>
              {SCORE_EXPLAINER.map((x) => (
                <p key={x.key}>
                  <b className="text-[#e7e2d6]">{x.label}:</b> {x.text}
                </p>
              ))}
              <p>It ignores atmosphere, water, magnetic field, tides and orbit shape, which are mostly unknown for these planets. A high score only says the basics look favourable.</p>
            </div>
          ) : null}
        </div>
        {sys.caveat ? (
          <div className="mt-2">
            <Note tone="warn">{sys.caveat}</Note>
          </div>
        ) : null}
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-snug text-muted">
          {sys.facts.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
        <p className="mt-2 text-[10px] text-muted">Values as of Nov 2026, approximate. Semi-major axes derived from period and stellar mass. Habitable zone: Kopparapu et al. 2013 (1 M⊕ planet).</p>
      </aside>
    </SceneShell>
  );
}
