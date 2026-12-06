import { useMemo, useRef, useState } from "react";
import { MOON_DIST_KM, SYNODIC_MONTH, angularSizeDeg, illumination, phaseName, recededDistanceKm } from "@/modules/planetsci/physics";
import { createMoonDebris, stepMoonDebris, DEBRIS_COUNT } from "@/modules/planetsci/moon-debris";
import { nextEclipses, sarosNext, SAROS_DAYS, type Eclipse } from "@/modules/planetsci/eclipses";
import { eclipseMission, eclipseMissionStart } from "@/modules/planetsci/missions";
import { completeMission } from "./mission-store";
import { Stage, ViewShell, Chips, Slider, Stat, Note, Approx, Btn, label, circle, arrow, stars, type DrawFn } from "./ui";

type Mode = "phases" | "eclipse" | "recede" | "origin";
const MODES: { id: Mode; label: string }[] = [{ id: "phases", label: "Phases" }, { id: "eclipse", label: "Eclipses & saros" }, { id: "recede", label: "Recession" }, { id: "origin", label: "Giant impact" }];
export function MoonView() {
  const [mode, setMode] = useState<Mode>("phases");
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 p-2"><Chips value={mode} onChange={setMode} items={MODES} /></div>
      <div className="min-h-0 flex-1">{mode === "phases" ? <Phases /> : mode === "eclipse" ? <Eclipses /> : mode === "recede" ? <Recession /> : <Origin />}</div>
    </div>
  );
}
const fmtDate = (d: Date) => d.toISOString().slice(0, 10);

function moonDisc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, age: number, southern = false) {
  circle(ctx, x, y, r, "#2a2f38");
  const f = (age / SYNODIC_MONTH) % 1, wax = f < 0.5;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const k = Math.cos(f * Math.PI * 2) ; // 1 new .. -1 full
  ctx.fillStyle = "#e6e0d0";
  // lit part: half disc on lit side + ellipse terminator
  ctx.beginPath(); ctx.arc(x, y, r, wax ? -Math.PI / 2 : Math.PI / 2, wax ? Math.PI / 2 : -Math.PI / 2, false);
  ctx.ellipse(x, y, Math.abs(k) * r, r, 0, wax ? Math.PI / 2 : -Math.PI / 2, wax ? -Math.PI / 2 : Math.PI / 2, k > 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  void southern;
}
function Phases() {
  const [age, setAge] = useState(7.4);
  const [auto, setAuto] = useState(true);
  const currentAge = useRef(age);
  const draw: DrawFn = (ctx, W, H, t, dt) => {
    stars(ctx, W, H, 40);
    currentAge.current = auto ? (currentAge.current + dt * 1.2) % SYNODIC_MONTH : age;
    const a = currentAge.current;
    const cx = W * 0.4, cy = H * 0.42, orb = Math.min(W * 0.3, H * 0.34);
    ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.beginPath(); ctx.arc(cx, cy, orb, 0, Math.PI * 2); ctx.stroke();
    circle(ctx, 18, cy, 14, "#ffd27a"); for (let k = -2; k <= 2; k++) arrow(ctx, 44, cy + k * 22, 90, cy + k * 22, "rgba(255,210,122,0.7)", 1.5);
    circle(ctx, cx, cy, 14, "#3f7fcf");
    const ang = Math.PI + (a / SYNODIC_MONTH) * Math.PI * 2;
    const mx = cx + Math.cos(ang) * orb, my = cy - Math.sin(ang) * orb * 0 + Math.sin(ang) * orb;
    // the lit half of the Moon always faces the Sun (left)
    circle(ctx, mx, my, 9, "#2a2f38"); ctx.save(); ctx.beginPath(); ctx.arc(mx, my, 9, Math.PI / 2, (3 * Math.PI) / 2); ctx.closePath(); ctx.fillStyle = "#e6e0d0"; ctx.fill(); ctx.restore();
    label(ctx, "Sunlight", 20, cy - 70, "#ffd27a", 10); label(ctx, "Earth", cx, cy + 28, "#8d948c", 10, "center");
    moonDisc(ctx, W * 0.83, H * 0.42, Math.min(W * 0.09, 46), a);
    label(ctx, "as seen from Earth (north up)", W * 0.83, H * 0.42 + Math.min(W * 0.09, 46) + 16, "#8d948c", 9, "center");
    label(ctx, `${phaseName(a)} · ${(illumination(a) * 100).toFixed(0)}% lit · age ${a.toFixed(1)} d`, W / 2, H - 14, "#e7e2d6", 12, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <div className="flex gap-2"><Btn onClick={() => { if (auto) setAge(currentAge.current); else currentAge.current = age; setAuto(!auto); }}>{auto ? "Pause" : "Animate"}</Btn></div>
      {!auto ? <Slider label="Moon age" value={age} min={0} max={SYNODIC_MONTH} step={0.1} onChange={setAge} show={`${age.toFixed(1)} d`} /> : null}
      <Note>Half the Moon is always lit. Phases show how much of that lit half faces Earth. The new-to-new cycle (synodic month, 29.53 d) is longer than the 27.32 d orbit because Earth moves on around the Sun meanwhile. The Moon is tidally locked, so the same face always points at us.</Note>
      <Approx>Orbit sketch not to scale (the Moon is ~30 Earth-diameters away and ~400x closer than the Sun).</Approx>
    </ViewShell>
  );
}

function Eclipses() {
  const startMission = useMemo(() => eclipseMissionStart(Math.floor(new Date().getUTCFullYear() * 3.7)), []);
  const [from, setFrom] = useState(() => new Date());
  const list = useMemo(() => nextEclipses(from, 10), [from]);
  const mis = useMemo(() => eclipseMission(startMission), [startMission]);
  const [guess, setGuess] = useState<number | null>(null);
  const [sel, setSel] = useState<Eclipse | null>(null);
  const draw: DrawFn = (ctx, W, H, t) => {
    stars(ctx, W, H, 30);
    // side view of the lunar orbit tilted 5.1 deg to the ecliptic, with node: exaggerated tilt
    const cy = H * 0.5, ex = W * 0.5, orb = Math.min(W * 0.4, 170);
    ctx.fillStyle = "rgba(141,148,140,0.15)"; ctx.fillRect(12, cy - 1, W - 24, 2);
    label(ctx, "ecliptic (Earth-Sun plane)", 14, cy - 12, "#8d948c", 10);
    circle(ctx, 18, cy, 12, "#ffd27a"); circle(ctx, ex, cy, 12, "#3f7fcf");
    const tiltPx = 38; // exaggerated (real 5.1 deg)
    ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 1.5; ctx.beginPath();
    ctx.ellipse(ex, cy, orb, tiltPx, 0, 0, Math.PI * 2); ctx.stroke();
    const a = t * 0.9, mx = ex + Math.cos(a) * orb, my = cy + Math.sin(a) * tiltPx;
    circle(ctx, mx, my, 7, "#bdb8ae");
    circle(ctx, ex - orb, cy, 3, "#e3a445"); circle(ctx, ex + orb, cy, 3, "#e3a445");
    label(ctx, "node", ex - orb, cy - 12, "#e3a445", 10, "center"); label(ctx, "node", ex + orb, cy - 12, "#e3a445", 10, "center");
    label(ctx, "Moon's orbit is tilted 5.1° (exaggerated ×7): eclipses need the new/full Moon near a node", W / 2, H - 12, "#8d948c", 10, "center");
    label(ctx, "eclipse seasons come twice a year (173 d apart)", W / 2, 16, "#e3a445", 11, "center");
  };
  const nodeBadge = (d: number) => (d < 5 ? "near node" : d < 12 ? "close" : "far");
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <div className="font-medium">Predict the eclipse (mission)</div>
      <Note>Starting {fmtDate(startMission)}: pick the first new Moon that gives a TOTAL solar eclipse. Node distance is how far the Moon is from the orbital plane crossing at that new Moon.</Note>
      <div className="max-h-44 overflow-y-auto rounded-lg border border-border">
        {mis.list.map((l, i) => (
          <button key={l.k} type="button" onClick={() => { setGuess(i); if (i === mis.answer) completeMission("planetsci:eclipse"); }} className={`min-h-11 min-w-11 flex w-full items-center justify-between px-2 py-1 text-left text-xs ${guess === i ? (i === mis.answer ? "bg-giant/30" : "bg-danger/30") : "hover:bg-surface-2"}`}>
            <span>{fmtDate(l.date)}</span><span className="text-muted">node dist {l.nodeDistDeg.toFixed(1)}° · {nodeBadge(l.nodeDistDeg)}</span>
            <span>{guess !== null && (i === guess || i === mis.answer) ? (l.eclipse ? l.eclipse.kind : "no eclipse") : ""}</span>
          </button>
        ))}
      </div>
      {guess !== null ? <Note>{guess === mis.answer ? "Correct: total solar eclipse found." : "Not that one. A partial/annular or lunar eclipse does not count; try another."}</Note> : null}
      <div className="font-medium">Next eclipses (from {fmtDate(from)})</div>
      <div className="flex gap-2"><Btn onClick={() => setFrom(new Date())}>Today</Btn><Btn onClick={() => { const n = new Date(from); n.setUTCFullYear(n.getUTCFullYear() + 5); setFrom(n); }}>+5 years</Btn></div>
      <div className="max-h-40 overflow-y-auto rounded-lg border border-border">
        {list.map((e) => (
          <button key={e.jd} type="button" onClick={() => setSel(e)} className="min-h-11 min-w-11 flex w-full justify-between px-2 py-1 text-left text-xs hover:bg-surface-2"><span>{fmtDate(e.date)} {e.date.toISOString().slice(11, 16)} UT</span><span className="capitalize">{e.kind}</span></button>
        ))}
      </div>
      {sel ? <Note>Saros: this eclipse repeats {SAROS_DAYS.toFixed(2)} days later ({fmtDate(sarosNext(sel))}), about 120° of longitude further west. Saros series run ~1,200-1,500 years.</Note> : <Note>Tap an eclipse to see its saros repeat.</Note>}
      <Approx>Computed from mean orbital elements with the main periodic terms (Meeus, Astronomical Algorithms ch. 49 &amp; 54). Dates and types match published tables for 2024-2028; time of maximum is good to roughly ±10 min and magnitudes are rough. Check NASA's eclipse catalogue for exact paths.</Approx>
    </ViewShell>
  );
}

function Recession() {
  const [myr, setMyr] = useState(0);
  const d = recededDistanceKm(myr * 1e6);
  const moonAng = angularSizeDeg(1737.4, d);
  const perigee = d * 0.945, perAng = angularSizeDeg(1737.4, perigee);
  const sunMin = 0.524;
  const total = perAng >= sunMin;
  const dayH = 24 + (myr * 1e6 * 0.017e-3) / 3600; // 1.7 ms/century = 0.017 ms/yr
  const draw: DrawFn = (ctx, W, H) => {
    stars(ctx, W, H, 40);
    const cx = W * 0.2, cy = H * 0.45; const sc = (W * 0.62) / 460000;
    circle(ctx, cx, cy, 16, "#3f7fcf");
    ctx.strokeStyle = "rgba(141,148,140,0.4)"; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(cx + 16, cy); ctx.lineTo(cx + MOON_DIST_KM * sc, cy); ctx.stroke(); ctx.setLineDash([]);
    circle(ctx, cx + MOON_DIST_KM * sc, cy, 5, "rgba(189,184,174,0.4)"); label(ctx, "today", cx + MOON_DIST_KM * sc, cy - 14, "#8d948c", 10, "center");
    circle(ctx, cx + d * sc, cy, 6, "#bdb8ae"); label(ctx, `${d.toFixed(0)} km`, cx + d * sc, cy + 18, "#e7e2d6", 11, "center");
    // angular size comparison
    const by = H * 0.76, S = 130; // px per degree
    circle(ctx, W * 0.3, by, 0.5 * sunMin * S, "#ffd27a"); label(ctx, "Sun (smallest, ~0.524°)", W * 0.3, by + 40, "#ffd27a", 10, "center");
    circle(ctx, W * 0.7, by, 0.5 * perAng * S, total ? "#bdb8ae" : "#8d948c"); ctx.strokeStyle = "#ffd27a"; ctx.beginPath(); ctx.arc(W * 0.7, by, 0.5 * sunMin * S, 0, Math.PI * 2); ctx.stroke();
    label(ctx, `Moon at perigee ${perAng.toFixed(3)}°`, W * 0.7, by + 40, "#e7e2d6", 10, "center");
  };
  return (
    <ViewShell stage={<Stage draw={draw} playing={false} />}>
      <Slider label="Time from now" value={myr} min={0} max={1000} step={10} onChange={setMyr} show={`${myr} million years`} />
      <div className="grid grid-cols-3 gap-1.5"><Stat k="Moon distance" v={`${d.toFixed(0)} km`} /><Stat k="Day length (linear)" v={`${dayH.toFixed(2)} h`} /><Stat k="Total eclipses?" v={total ? "still possible" : "no longer possible"} /></div>
      <Note>Tidal friction transfers spin from Earth to the Moon's orbit: lunar laser ranging measures 3.82 cm per year of recession. Eventually the Moon's apparent size at perigee drops below the Sun's smallest size and only annular eclipses remain; the usual estimate is several hundred million years (the rate was not constant, so numbers vary).</Note>
      <Approx>Linear extrapolation at 3.82 cm/yr (the rate has varied a lot over time) and ~1.7 ms/century lengthening of the day. Perigee = 0.945 × mean distance, Sun's smallest size 0.524°. Real Moon is not expected to leave Earth: Sun's expansion ends the story first.</Approx>
    </ViewShell>
  );
}

function Origin() {
  const [sim, setSim] = useState(() => ({ t: 0, debris: createMoonDebris() }));
  const draw: DrawFn = (ctx, W, H, t, dt) => {
    stars(ctx, W, H, 40);
    const cx = W / 2, cy = H / 2, U = Math.min(W, H) * 0.09; // 1 unit = Earth radius ~ U px
    sim.t += dt;
    const T = sim.t;
    if (T < 3) {
      const q = T / 3;
      circle(ctx, cx, cy, U, "#3f7fcf"); circle(ctx, cx - (1 - q) * W * 0.4 - U * 0.5 * q, cy - (1 - q) * H * 0.2, U * 0.55, "#c4623a");
      label(ctx, "1 · a Mars-sized body (Theia, ~10% of Earth's mass) approaches", W / 2, 18, "#e7e2d6", 11, "center");
    } else {
      const ph = Math.min(1, (T - 3) / 2);
      if (T < 5) { circle(ctx, cx, cy, U, "#3f7fcf"); circle(ctx, cx, cy, U * (1 + ph * 0.8), `rgba(255,170,80,${0.7 * (1 - ph)})`); label(ctx, "2 · collision: both bodies melt and a debris disk is flung into orbit", W / 2, 18, "#e7e2d6", 11, "center"); }
      else label(ctx, T < 11 ? "3 · debris orbits Earth and clumps together" : "4 · the Moon forms beyond the Roche limit (schematic)", W / 2, 18, "#e7e2d6", 11, "center");
      stepMoonDebris(sim.debris, Math.max(0, T - 3) - Math.max(0, T - dt - 3));
      circle(ctx, cx, cy, U, "#3f7fcf");
      ctx.fillStyle = "rgba(220,200,170,0.85)";
      for (let i = 0; i < DEBRIS_COUNT; i++) ctx.fillRect(cx + sim.debris.x[i] * U, cy + sim.debris.y[i] * U, 2, 2);
      if (T > 11) { const ma = (T - 6) * 0.3 + 1; circle(ctx, cx + Math.cos(ma) * 3.8 * U, cy + Math.sin(ma) * 3.8 * U, U * 0.27, "#bdb8ae"); }
    }
  };
  return (
    <ViewShell stage={<Stage draw={draw} />}>
      <Btn onClick={() => setSim({ t: 0, debris: createMoonDebris() })}>Replay</Btn>
      <Note>The leading model: ~4.5 billion years ago a body about the size of Mars hit the young Earth. The debris disk formed the Moon, explaining its low iron content and the Earth-Moon angular momentum. Puzzle: Moon and Earth rocks have almost identical isotopes, driving variants (faster-spinning Earth, a 'synestia').</Note>
      <Approx>Schematic 2-D toy with 260 test particles under Earth's gravity plus an artificial pull toward a growing Moon seed; the real process was simulated with millions of SPH particles, took hours for the impact itself, and the Moon accreted within years to ~10^5 years. Sizes and times here are not to scale.</Approx>
    </ViewShell>
  );
}
