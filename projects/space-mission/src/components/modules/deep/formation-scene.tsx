import { useEffect, useMemo, useRef, useState } from "react";
import { MJ, R_INNER, createMig, defaultDisc, runMigration, gapHalfWidth, gapParameter, periodDaysAt, sigma, stepMig, type MigState } from "@/modules/deep/disc-sim";
import { snowLineAU, fmt } from "@/modules/deep/physics";
import { drawStarDisc, drawStarfield, makeStarfield, mulberry, TAU, clamp } from "@/modules/deep/draw/primitives";
import { useCanvasLoop, usePrefersReducedMotion } from "./use-canvas";
import { Btn, Chip, ChipRow, Note, SceneShell, Slider, Stat } from "./ui";

const stars = makeStarfield(120, 3);
const N_DUST = 3600;
const SNOW = snowLineAU(1);

type Mode = "migrate" | "rings";
const MASSES = [
  { label: "Neptune", mj: 0.054 },
  { label: "Saturn", mj: 0.3 },
  { label: "Jupiter", mj: 1 },
  { label: "3 Jupiters", mj: 3 },
] as const;

const LIFETIME_MYR = 3;
const GOAL_PERIOD_DAYS = 10;
const GOAL_TIME_MYR = 3;

function buildDust() {
  const rnd = mulberry(21);
  const r = new Float32Array(N_DUST);
  const th = new Float32Array(N_DUST);
  for (let i = 0; i < N_DUST; i++) {
    r[i] = rnd(); // 0..1 position along the log axis; remapped per mode
    th[i] = rnd() * TAU;
  }
  return { r, th };
}
const dust = buildDust();

export default function FormationScene({ onExit }: { onExit: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<Mode>("migrate");
  // mission parameters (start deliberately thin and calm so the first run fails and teaches)
  const [massIdx, setMassIdx] = useState(2);
  const [startA, setStartA] = useState(5);
  const [discLog, setDiscLog] = useState(Math.log10(0.3));
  const [alphaLog, setAlphaLog] = useState(-4);
  const [speed, setSpeed] = useState(1);
  const [ringMassIdx, setRingMassIdx] = useState(1);
  const [running, setRunning] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [result, setResult] = useState<null | { ok: boolean; text: string }>(null);
  const [view, setView] = useState({ a: 5, tMyr: 0, mode: "I" as MigState["mode"], gap: 1 });

  const mig = useRef<MigState>(createMig(startA, MASSES[massIdx]!.mj));
  const lastUi = useRef(0);
  const params = useMemo(() => ({ ...defaultDisc(), discMass: Math.pow(10, discLog), alpha: Math.pow(10, alphaLog), lifetimeMyr: LIFETIME_MYR }), [discLog, alphaLog]);
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const runningRef = useRef(false);
  runningRef.current = running;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const wasDone = useRef(false);

  const reset = () => {
    mig.current = createMig(startA, MASSES[massIdx]!.mj);
    const gap = gapParameter(startA, mig.current.mass, params);
    mig.current.gap = gap;
    mig.current.mode = gap <= 1 ? "II" : "I";
    setRunning(false);
    runningRef.current = false;
    setResult(null);
    wasDone.current = false;
    setView({ a: startA, tMyr: 0, mode: mig.current.mode, gap });
  };
  // A changed setup is a fresh experiment: its preview and telemetry must agree.
  useEffect(reset, [startA, massIdx, params]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => {
    wasDone.current = false;
    setResult(null);
    setAttempts((n) => n + 1);
    if (reduced) {
      // Reduced motion: skip the animation and show the outcome directly.
      const s = runMigration(startA, MASSES[massIdx]!.mj, params);
      mig.current = s;
      wasDone.current = true;
      setView({ a: s.a, tMyr: s.tYr / 1e6, mode: s.mode, gap: s.gap });
      finish(s);
      return;
    }
    mig.current = createMig(startA, MASSES[massIdx]!.mj);
    setRunning(true);
  };

  const finish = (s: MigState) => {
    const periodD = periodDaysAt(s.a);
    const mj = MASSES[massIdx]!.mj;
    let ok = false;
    let text: string;
    if (mj < 0.3) text = `A ${MASSES[massIdx]!.label}-mass planet is too light for the mission. It ended at ${fmt(s.a)} AU. Try Saturn mass or heavier.`;
    else if (periodD < GOAL_PERIOD_DAYS && s.tYr / 1e6 <= GOAL_TIME_MYR) {
      ok = true;
      text = `Hot Jupiter delivered: ${fmt(s.a)} AU, a ${fmt(periodD)}-day year, in ${fmt(s.tYr / 1e6)} Myr. 51 Pegasi b orbits in 4.2 days.`;
    } else if (periodD < GOAL_PERIOD_DAYS) text = `It got there, but in ${fmt(s.tYr / 1e6)} Myr. The gas disc was nearly gone by then (real discs last ~3 Myr). Use a heavier disc or more viscosity.`;
    else text = `The disc dissolved first. Your planet is stranded at ${fmt(s.a)} AU (${fmt(periodD)}-day year), a warm or cold Jupiter. Give it a heavier disc or higher viscosity.`;
    setResult({ ok, text });
    setRunning(false);
  };

  const { canvasRef } = useCanvasLoop((ctx, w, h, t, dt) => {
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, w, h, stars);
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.max(60, Math.min(w, h) / 2 - 14);
    const aMin = mode === "migrate" ? 0.03 : 1;
    const aMax = mode === "migrate" ? 30 : 120;
    const l0 = Math.log(aMin);
    const l1 = Math.log(aMax);
    const rpx = (a: number) => ((Math.log(Math.max(a, aMin)) - l0) / (l1 - l0)) * maxR;
    const P = paramsRef.current;
    const m = mig.current;

    if (mode === "migrate" && runningRef.current && !reduced) {
      const yrPerSec = 400000 * speedRef.current;
      stepMig(m, P, dt * yrPerSec);
      if ((m.mode === "parked" || m.mode === "stalled" || m.tYr > LIFETIME_MYR * 1e6 * 4) && !wasDone.current) {
        wasDone.current = true;
        finish(m);
      }
    }
    const tYr = m.tYr;
    const fade = Math.exp(-tYr / (LIFETIME_MYR * 1e6));
    const discAlpha = mode === "migrate" ? clamp(0.28 + 0.42 * Math.pow(P.discMass, 0.3) * fade, 0.03, 0.9) : 0.8;

    // planets that carve gaps
    type G = { a: number; mass: number };
    const carvers: G[] = mode === "migrate" ? [{ a: m.a, mass: m.mass }] : [13, 32, 70].map((a) => ({ a, mass: MASSES[ringMassIdx]!.mj * MJ }));
    const gaps = carvers.map((c) => {
      const open = gapParameter(c.a, c.mass, P);
      // depth: full gap when P<=1, shallow partial gap otherwise
      const depth = open <= 1 ? 0.95 : clamp(1.6 / open, 0, 0.5);
      return { a: c.a, w: Math.max(gapHalfWidth(c.a, c.mass) * (mode === "rings" ? 1.6 : 1), c.a * 0.02), depth };
    });

    // dust ring particles
    const spin = reduced ? 0 : t;
    ctx.fillStyle = "rgb(214,170,120)";
    for (let i = 0; i < N_DUST; i++) {
      const u = dust.r[i]!;
      // density ~ r^-0.5 along r: remap uniform u to a with more particles inward
      const a = Math.exp(l0 + (l1 - l0) * (mode === "migrate" ? Math.pow(u, 0.9) : Math.pow(u, 0.8)));
      let alpha = discAlpha;
      for (const g of gaps) {
        const z = (a - g.a) / g.w;
        alpha *= 1 - g.depth * Math.exp(-z * z);
      }
      if (alpha < 0.03) continue;
      const om = 1.6 / Math.pow(a, 1.5) / (mode === "migrate" ? 1 : 3);
      const ang = dust.th[i]! + spin * om * 0.6;
      const rp = rpx(a);
      ctx.globalAlpha = alpha;
      ctx.fillRect(cx + Math.cos(ang) * rp, cy + Math.sin(ang) * rp * 0.96, 2, 2);
    }
    ctx.globalAlpha = 1;

    // inner cavity
    if (mode === "migrate") {
      ctx.strokeStyle = "rgba(130,170,255,0.4)";
      ctx.setLineDash([2, 3]);
      ctx.beginPath();
      ctx.arc(cx, cy, rpx(R_INNER), 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(150,180,255,0.8)";
      ctx.font = "10px system-ui, sans-serif";
      ctx.fillText("disc inner edge", cx + rpx(R_INNER) * 0.72 + 3, cy - rpx(R_INNER) * 0.72 - 3);
    }
    // snow line
    ctx.strokeStyle = "rgba(170,225,255,0.65)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, rpx(SNOW), 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(170,225,255,0.95)";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText(`snow line ~${SNOW} AU`, cx + rpx(SNOW) * 0.72 + 4, cy + rpx(SNOW) * 0.72 + 12);
    // goal ring
    if (mode === "migrate") {
      ctx.strokeStyle = "rgba(120,230,150,0.55)";
      ctx.beginPath();
      ctx.arc(cx, cy, rpx(0.1), 0, TAU);
      ctx.stroke();
      ctx.fillStyle = "rgba(120,230,150,0.9)";
      ctx.fillText("goal: inside this ring", cx - 70, cy + rpx(0.1) + 26);
    }

    drawStarDisc(ctx, cx, cy, 6, [255, 226, 160], 4);
    // planets
    if (mode === "migrate") {
      const ang = (TAU * tYr) / (Math.sqrt(m.a ** 3) * 1) / 1 + 0.4; // stylised
      const rp = Math.max(rpx(m.a), 8);
      const px = cx + Math.cos(ang) * rp;
      const py = cy + Math.sin(ang) * rp;
      ctx.fillStyle = "#e3a445";
      ctx.beginPath();
      ctx.arc(px, py, 5 + Math.log10(1 + MASSES[massIdx]!.mj * 10) * 2.5, 0, TAU);
      ctx.fill();
      // start marker
      ctx.strokeStyle = "rgba(227,164,69,0.35)";
      ctx.beginPath();
      ctx.arc(cx, cy, rpx(m.startA), 0, TAU);
      ctx.stroke();
      if (t - lastUi.current > 0.12) {
        lastUi.current = t;
        setView({ a: m.a, tMyr: tYr / 1e6, mode: m.mode, gap: m.gap || gapParameter(m.a, m.mass, P) });
      }
    } else {
      ctx.fillStyle = "#e3a445";
      for (const g of gaps) {
        const ang = 0.9 + g.a * 0.8 + spin * 0.4 / Math.pow(g.a, 1.5) * 8;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * rpx(g.a), cy + Math.sin(ang) * rpx(g.a), 4, 0, TAU);
        ctx.fill();
      }
    }
  });

  const mjSel = MASSES[massIdx]!.mj;
  const startGap = gapParameter(startA, mjSel * MJ, params);

  return (
    <SceneShell title="Planet Formation Lab" subtitle={mode === "migrate" ? "Mission: Migrate a hot Jupiter" : "Ring gaps and the snow line"} onExit={onExit}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ChipRow>
          <Chip active={mode === "migrate"} onClick={() => setMode("migrate")}>Migrate a hot Jupiter</Chip>
          <Chip active={mode === "rings"} onClick={() => setMode("rings")}>Ring gaps &amp; snow line</Chip>
        </ChipRow>
        <canvas ref={canvasRef} className="min-h-0 w-full flex-1 touch-none" role="img" aria-label="Top-down view of a protoplanetary disc with a snow line and a planet carving a gap" />
      </div>
      <aside className="max-h-[48%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 md:max-h-none md:w-[22rem] md:border-l md:border-t-0">
        {mode === "migrate" ? (
          <>
            <Note>
              <b>Goal:</b> carry a planet of at least Saturn's mass from beyond the snow line to a year shorter than 10 days within 3 Myr, before the gas disc disperses. Tune the disc, then press Run.
            </Note>
            <div className="flex flex-wrap gap-1.5">
              {MASSES.map((m, i) => (
                <Chip key={m.label} active={i === massIdx} disabled={running} onClick={() => setMassIdx(i)}>{m.label}</Chip>
              ))}
            </div>
            <Slider label="Starting orbit" value={startA} min={3} max={10} step={0.5} disabled={running} onChange={setStartA} format={(v) => `${v} AU`} />
            <Slider label="Disc mass (× minimum-mass nebula)" value={discLog} min={-1.5} max={0.5} step={0.05} disabled={running} onChange={setDiscLog} format={(v) => `${fmt(Math.pow(10, v))}×`} />
            <Slider label="Disc viscosity α" value={alphaLog} min={-4} max={-2} step={0.1} disabled={running} onChange={setAlphaLog} format={(v) => `10^${v.toFixed(1)}`} />
            <Slider label="Animation speed" value={speed} min={0.25} max={4} step={0.25} onChange={setSpeed} format={(v) => `${v}×`} />
            <div className="flex gap-2">
              <Btn primary onClick={run} disabled={running}>{reduced ? "Show result" : "Run"}</Btn>
              <Btn onClick={reset}>Reset</Btn>
            </div>
            <div className="rounded-lg border border-border bg-surface-2 p-2">
              <Stat k="Attempt" v={attempts} />
              <Stat k="Time" v={`${view.tMyr.toFixed(2)} Myr`} />
              <Stat k="Orbit" v={`${fmt(view.a)} AU · ${fmt(periodDaysAt(view.a))} d`} />
              <Stat k="Regime" v={!running && attempts === 0 ? (startGap <= 1 ? "Type II (opens a gap)" : "Type I (no gap)") : view.mode === "I" ? "Type I (no gap)" : view.mode === "II" ? "Type II (gap)" : view.mode === "parked" ? "Parked at disc edge" : "Stalled: disc gone"} />
              <Stat k="Gap parameter (Crida)" v={`${fmt(view.gap)} ${view.gap <= 1 ? "(opens)" : "(no gap)"}`} />
              <Stat k="Disc density at orbit" v={`${fmt((sigma(view.a, view.tMyr * 1e6, params) / 1.91e-4) * Math.pow(view.a, 1.5))}× nebula`} />
            </div>
            {result ? <Note tone={result.ok ? "warn" : "muted"}>{result.ok ? "Mission complete. " : "Not yet. "}{result.text}</Note> : null}
            <Note>
              Toy model: single planet, power-law disc, Tanaka (2002) Type I and Crida (2006) gap rules, time compressed. Real migration is far messier, and many hot Jupiters may instead come from scattering or tidal circularisation.
            </Note>
          </>
        ) : (
          <>
            <Note>
              Young planets clear gaps in their discs. The width scales with the planet's Hill radius, so heavier planets carve wider gaps. ALMA's 2014 image of HL Tau showed rings like these, and PDS 70 b and c are young planets caught inside a gap.
            </Note>
            <div className="flex flex-wrap gap-1.5">
              {MASSES.map((m, i) => (
                <Chip key={m.label} active={i === ringMassIdx} onClick={() => setRingMassIdx(i)}>{m.label}</Chip>
              ))}
            </div>
            <Note>
              <b>Snow line (~{SNOW} AU for a young Sun):</b> beyond it water freezes, so solids are plentiful. Giant planet cores grow fast there, while inside it only rocky planets form. Gaps shown at 13, 32 and 70 AU, roughly like HL Tau, are illustrative.
            </Note>
          </>
        )}
      </aside>
    </SceneShell>
  );
}
