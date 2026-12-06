import { useRef, useState } from "react";
import { DT, PLANET_R, createRoche, metrics, nudgeInward, rocheDistance, stepRoche, type RocheMetrics, type RocheState } from "@/modules/deep/roche-sim";
import { AU_KM, fmt, fmtLockYears, planetLockYears } from "@/modules/deep/physics";
import { drawStarfield, makeStarfield, TAU, clamp } from "@/modules/deep/draw/primitives";
import { useCanvasLoop, usePrefersReducedMotion } from "./use-canvas";
import { Btn, Chip, ChipRow, Note, SceneShell, Slider, Stat } from "./ui";

const stars = makeStarfield(110, 17);
type Mode = "roche" | "lock";

const STRENGTHS = [
  { label: "Rubble pile", v: 0 },
  { label: "Weak ice", v: 0.3 },
  { label: "Rock", v: 0.6 },
  { label: "Solid iron", v: 1 },
] as const;

const PAIRS = [
  { label: "Dense planet, fluffy moon", ratio: 6, note: "Roche limit sits well above the surface, so rings can form." },
  { label: "Earth and Moon", ratio: 1.65, note: "Earth's Roche limit for the Moon is only ~2.9 planet radii, so debris falls back easily." },
  { label: "Gas giant, icy moon", ratio: 2.5, note: "Like the rings of Saturn: icy debris inside the limit." },
] as const;

const LOCK_CASES = [
  { label: "Moon around Earth", a: 384400 / AU_KM, mStar: 3.003e-6, mp: 0.0123, r: 0.273, spin: "Locked for billions of years." },
  { label: "Earth around the Sun", a: 1, mStar: 1, mp: 1, r: 1, spin: "Not locked: the Sun's tides are too weak." },
  { label: "Proxima b", a: 0.0485, mStar: 0.122, mp: 1.07, r: 1.03, spin: "Probably locked: one face in permanent day." },
  { label: "TRAPPIST-1 b", a: 0.01154, mStar: 0.0898, mp: 1.374, r: 1.116, spin: "Locked, quickly." },
  { label: "Mercury around the Sun", a: 0.387, mStar: 1, mp: 0.055, r: 0.383, spin: "In a 3:2 spin-orbit resonance, not locked 1:1 (eccentric orbit)." },
] as const;

export default function RocheScene({ onExit }: { onExit: () => void }) {
  const reduced = usePrefersReducedMotion();
  const [mode, setMode] = useState<Mode>("roche");
  const [pairIdx, setPairIdx] = useState(0);
  const [ratio, setRatio] = useState<number>(PAIRS[0].ratio);
  const [strengthIdx, setStrengthIdx] = useState(0);
  const [drag, setDrag] = useState(0.006);
  const [speed, setSpeed] = useState(8);
  const [playing, setPlaying] = useState(false);
  const [lockIdx, setLockIdx] = useState(2);
  const [stats, setStats] = useState<RocheMetrics & { firstBreak: number }>({ distance: 0, spread: 0, sectors: 0, survive: 1, bonded: 1, stage: "intact", firstBreak: NaN });
  const [done, setDone] = useState<null | { ok: boolean; text: string }>(null);

  const startDist = Math.max(rocheDistance(ratio, true) + 2.2, 5.5);
  const sim = useRef<RocheState | null>(null);
  const reset = (r = ratio, si = strengthIdx) => {
    const sd = Math.max(rocheDistance(r, true) + 2.2, 5.5);
    sim.current = createRoche({ densityRatio: r, moonRadius: 0.27, startDist: sd, strength: STRENGTHS[si]!.v });
    sim.current.drag = drag;
    setPlaying(false);
    acc.current = 0;
    setDone(null);
    doneRef.current = false;
    setStats({ ...metrics(sim.current), firstBreak: NaN });
  };
  const doneRef = useRef(false);
  if (!sim.current) sim.current = createRoche({ densityRatio: ratio, moonRadius: 0.27, startDist, strength: STRENGTHS[strengthIdx]!.v });
  sim.current.drag = drag;

  const acc = useRef(0);
  const uiT = useRef(0);
  const playRef = useRef(false);
  playRef.current = playing;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const lockPhase = useRef({ t: 0 });

  const { canvasRef } = useCanvasLoop((ctx, w, h, t, dt) => {
    ctx.fillStyle = "#05070a";
    ctx.fillRect(0, 0, w, h);
    drawStarfield(ctx, w, h, stars);
    const cx = w / 2;
    const cy = h / 2;
    if (mode === "lock") {
      drawLock(ctx, w, h, dt);
      return;
    }
    const s = sim.current!;
    if (playRef.current) {
      acc.current += (dt * speedRef.current) / DT;
      let n = Math.min(160, Math.floor(acc.current));
      acc.current -= Math.floor(acc.current);
      while (n-- > 0) stepRoche(s);
    }
    const extent = Math.max(startDist * 1.18, 6);
    const ppu = Math.min(w, h) / 2 / extent;
    // Roche limits
    const rigid = rocheDistance(s.densityRatio, false);
    const fluid = rocheDistance(s.densityRatio, true);
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(255,120,100,0.7)";
    ctx.beginPath();
    ctx.arc(cx, cy, rigid * ppu, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,200,110,0.55)";
    ctx.beginPath();
    ctx.arc(cx, cy, fluid * ppu, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,150,130,0.95)";
    ctx.fillText(`rigid limit ${rigid.toFixed(1)} R`, cx + rigid * ppu * 0.7 + 4, cy - rigid * ppu * 0.7);
    ctx.fillStyle = "rgba(255,210,130,0.95)";
    ctx.fillText(`fluid limit ${fluid.toFixed(1)} R`, cx + fluid * ppu * 0.7 + 4, cy - fluid * ppu * 0.7);
    // planet
    const pg = ctx.createRadialGradient(cx - PLANET_R * ppu * 0.3, cy - PLANET_R * ppu * 0.3, 2, cx, cy, PLANET_R * ppu);
    pg.addColorStop(0, "#9bb7d4");
    pg.addColorStop(1, "#2c4663");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, cy, PLANET_R * ppu, 0, TAU);
    ctx.fill();
    // bonds
    if (s.nb > 0) {
      ctx.strokeStyle = "rgba(227,164,69,0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let b = 0; b < s.nb; b++) {
        if (!s.balive[b]) continue;
        const i = s.bi[b]!;
        const j = s.bj[b]!;
        ctx.moveTo(cx + s.x[i]! * ppu, cy - s.y[i]! * ppu);
        ctx.lineTo(cx + s.x[j]! * ppu, cy - s.y[j]! * ppu);
      }
      ctx.stroke();
    }
    // particles
    const pr = Math.max(1.6, s.spacing * 0.55 * ppu);
    ctx.fillStyle = "#d6c3a2";
    ctx.beginPath();
    for (let i = 0; i < s.n; i++) {
      if (!s.active[i]) continue;
      const x = cx + s.x[i]! * ppu;
      const y = cy - s.y[i]! * ppu;
      ctx.moveTo(x + pr, y);
      ctx.arc(x, y, pr, 0, TAU);
    }
    ctx.fill();
    if (t - uiT.current > 0.15) {
      uiT.current = t;
      const m = metrics(s);
      setStats({ ...m, firstBreak: s.firstBreak });
      if (!doneRef.current && (m.stage === "ring" || m.stage === "accreted")) {
        doneRef.current = true;
        const ok = m.stage === "ring" && m.survive >= 0.6;
        const fb = s.firstBreak / rigid;
        setDone({
          ok,
          text: ok
            ? `A ring! The moon began to come apart at ${fmt(s.firstBreak / PLANET_R)} planet radii, ${fmt(fb)}× the rigid Roche limit, and ${Math.round(m.survive * 100)}% of it stayed in orbit.`
            : `The pieces fell into the planet (${Math.round((1 - m.survive) * 100)}% lost). The moon broke up too close in. Try a lower decay rate or a denser planet.`,
        });
        setPlaying(false);
      }
    }
  });

  function drawLock(ctx: CanvasRenderingContext2D, w: number, h: number, dt: number) {
    const c = LOCK_CASES[lockIdx]!;
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.34;
    if (!reduced) lockPhase.current.t += dt;
    const t = lockPhase.current.t;
    const n = 0.7;
    const tau = 7;
    const spinRate = n + (3.2 * n - n) * Math.exp(-(t % 26) / tau);
    const orb = n * t;
    // spin angle: integrate analytically
    const spinAng = n * (t % 26) + (3.2 * n - n) * tau * (1 - Math.exp(-(t % 26) / tau)) + 0.5;
    const mx = cx + Math.cos(orb) * R;
    const my = cy + Math.sin(orb) * R * 0.86;
    ctx.strokeStyle = "rgba(160,170,190,0.25)";
    ctx.beginPath();
    ctx.ellipse(cx, cy, R, R * 0.86, 0, 0, TAU);
    ctx.stroke();
    const pg = ctx.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, 38);
    pg.addColorStop(0, "#9bb7d4");
    pg.addColorStop(1, "#2c4663");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, TAU);
    ctx.fill();
    const toP = Math.atan2(cy - my, cx - mx);
    const lag = clamp((spinRate - n) * 0.35, 0, 0.9);
    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = "#b9b1a0";
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, TAU);
    ctx.fill();
    // tidal bulge (exaggerated), lagging ahead of the line to the planet while spinning fast
    ctx.rotate(toP + lag);
    ctx.fillStyle = "rgba(200,190,170,0.55)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 15, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    // marker on the moon surface (a flag that rotates with the moon)
    const fx = mx + Math.cos(spinAng) * 17;
    const fy = my + Math.sin(spinAng) * 17;
    ctx.strokeStyle = "#e3a445";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(mx + Math.cos(spinAng) * 10, my + Math.sin(spinAng) * 10);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    ctx.fillStyle = "rgba(200,205,200,0.85)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(spinRate - n < 0.04 ? "Nearly locked: the same side faces the planet" : "Spinning faster than it orbits. Tides drag it down.", cx, h - 16);
    ctx.textAlign = "left";
  }

  const lc = LOCK_CASES[lockIdx]!;
  const lockYears = planetLockYears(lc.a, lc.mStar, lc.mp, lc.r);

  const rigid = rocheDistance(ratio, false);
  const fluid = rocheDistance(ratio, true);
  const stageText: Record<RocheMetrics["stage"], string> = { intact: "Intact", stretching: "Stretching and breaking", ring: "Ring formed", accreted: "Mostly fell in" };

  return (
    <SceneShell title="Roche Limit Lab" subtitle={mode === "roche" ? "Mission: Tear apart a moon at the Roche limit" : "Tidal locking"} onExit={onExit}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ChipRow>
          <Chip active={mode === "roche"} onClick={() => setMode("roche")}>Roche limit and rings</Chip>
          <Chip active={mode === "lock"} onClick={() => setMode("lock")}>Tidal locking</Chip>
        </ChipRow>
        <canvas ref={canvasRef} className="min-h-0 w-full flex-1 touch-none" role="img" aria-label={mode === "roche" ? "A moon made of particles orbiting a planet, with Roche limit circles" : "A moon spinning down to a tidally locked state"} />
      </div>
      <aside className="max-h-[50%] shrink-0 space-y-2 overflow-y-auto border-t border-border bg-surface p-3 md:max-h-none md:w-[22rem] md:border-l md:border-t-0">
        {mode === "roche" ? (
          <>
            <Note>
              <b>Goal:</b> lower the moon's orbit until tides tear it apart and spread it into a ring, keeping at least 60% of it in orbit. Press Play, then raise the tidal decay or nudge the orbit inward.
            </Note>
            <div className="flex flex-wrap gap-1.5">
              {PAIRS.map((p, i) => (
                <Chip key={p.label} active={pairIdx === i} onClick={() => { setPairIdx(i); setRatio(p.ratio); reset(p.ratio); }}>{p.label}</Chip>
              ))}
            </div>
            {pairIdx >= 0 ? <p className="text-[11px] text-muted">{PAIRS[pairIdx]!.note}</p> : null}
            <div className="flex flex-wrap gap-1.5">
              {STRENGTHS.map((st, i) => (
                <Chip key={st.label} active={strengthIdx === i} onClick={() => { setStrengthIdx(i); reset(ratio, i); }}>{st.label}</Chip>
              ))}
            </div>
            <Slider label="Planet density ÷ moon density" value={ratio} min={1} max={8} step={0.05} onChange={(v) => { setPairIdx(-1); setRatio(v); reset(v); }} format={(v) => v.toFixed(2)} />
            <Slider label="Tidal decay (orbit shrinks)" value={drag} min={0} max={0.015} step={0.0005} onChange={setDrag} format={(v) => (v === 0 ? "off" : v.toFixed(4))} />
            <Slider label="Sim speed" value={speed} min={2} max={32} step={1} onChange={setSpeed} format={(v) => `${v}×`} />
            <div className="flex flex-wrap gap-2">
              <Btn primary onClick={() => setPlaying(!playing)}>{playing ? "Pause" : "Play"}</Btn>
              <Btn onClick={() => { if (sim.current) nudgeInward(sim.current, 0.05); }}>Nudge inward</Btn>
              <Btn onClick={() => reset()}>Reset</Btn>
            </div>
            <div className="rounded-lg border border-border bg-surface-2 p-2">
              <Stat k="Moon distance" v={`${fmt(stats.distance / PLANET_R)} R`} />
              <Stat k="vs rigid limit" v={`${fmt(stats.distance / rigid)}×`} />
              <Stat k="State" v={stageText[stats.stage]} />
              <Stat k="Still in orbit" v={`${Math.round(stats.survive * 100)}%`} />
              <Stat k="Broke up at" v={Number.isNaN(stats.firstBreak) ? "not yet" : `${fmt(stats.firstBreak)} R (${fmt(stats.firstBreak / rigid)}× rigid)`} />
              <Stat k="Theory" v={`rigid ${fmt(rigid)} R · fluid ${fmt(fluid)} R`} />
            </div>
            {done ? <Note tone={done.ok ? "warn" : "muted"}>{done.ok ? "Mission complete. " : "Not yet. "}{done.text}</Note> : null}
            <Note>
              The Roche limit is d ≈ 1.26 to 2.44 × R<sub>planet</sub> × (ρ<sub>planet</sub>/ρ<sub>moon</sub>)<sup>1/3</sup>, from rigid to fluid. Strong rock can survive inside it. This is a 2D toy: gravity is 1/r² in a plane, so the numbers are approximate. Saturn's rings lie mostly within its Roche limit, and how and when they formed is debated.
            </Note>
          </>
        ) : (
          <>
            <Note>
              A planet's gravity raises a tidal bulge on its moon. Friction makes the bulge lag, and the pull on it drags the spin until the same face always points at the planet. Press a case to see its estimated locking time.
            </Note>
            <div className="flex flex-wrap gap-1.5">
              {LOCK_CASES.map((c, i) => (
                <Chip key={c.label} active={lockIdx === i} onClick={() => { setLockIdx(i); lockPhase.current.t = 0; }}>{c.label}</Chip>
              ))}
            </div>
            <div className="rounded-lg border border-border bg-surface-2 p-2">
              <Stat k="Estimated lock time" v={fmtLockYears(lockYears)} />
              <Stat k="Compared with 4.6 Gyr" v={lockYears < 4.6e9 ? "Shorter: likely locked" : "Longer: not locked"} />
            </div>
            <p className="text-xs">{lc.spin}</p>
            <Note>
              Order-of-magnitude estimate (t ≈ 6 a⁶ R μ / (m<sub>s</sub> m<sub>p</sub>²) × 10¹⁰ yr, rock rigidity 3×10¹⁰ N/m², fast initial spin). Real values can be 10 to 100 times different, and atmospheres, eccentric orbits and resonances change the outcome. The animation is accelerated and the bulge is exaggerated.
            </Note>
          </>
        )}
      </aside>
    </SceneShell>
  );
}
