import { useEffect, useMemo, useRef, useState } from "react";
import * as P from "@/modules/orbmech/physics";
import * as C from "@/modules/orbmech/cr3bp";
import * as N from "@/modules/orbmech/nbody";
import * as M from "@/modules/orbmech/missions";
import { Bar, Btn, COL, CanvasStage, Card, Chips, Note, Slider, Stat, Stats, clear, dot, fmtN, label, useLatest } from "./ui";

export function MissionsTab({ playing }: { playing: boolean }) {
  const [id, setId] = useState(M.MISSIONS[0].id);
  const [done, setDone] = useState<string[]>([]);
  const info = M.MISSIONS.find((m) => m.id === id) ?? M.MISSIONS[0];
  const complete = (mid: string) => setDone((d) => (d.includes(mid) ? d : [...d, mid]));
  return (
    <div className="flex flex-col gap-2">
      <Chips value={id} options={M.MISSIONS.map((m) => ({ id: m.id, label: `${done.includes(m.id) ? "✓ " : ""}${m.title}` }))} onChange={setId} />
      <Card title={info.title}>
        <p className="text-sm">{info.brief}</p>
        <Note>Hint: {info.hint}</Note>
        {done.includes(id) ? <p className="text-sm font-medium text-primary">Mission complete.</p> : null}
      </Card>
      {id === "orbmech:hohmann-mars" ? <MarsMission playing={playing} onDone={() => complete(id)} /> : null}
      {id === "orbmech:park-l2" ? <L2Mission playing={playing} onDone={() => complete(id)} /> : null}
      {id === "orbmech:break-resonance" ? <ResMission playing={playing} onDone={() => complete(id)} /> : null}
      {id === "orbmech:balance-eight" ? <EightMission playing={playing} onDone={() => complete(id)} /> : null}
    </div>
  );
}

// ---------------- 1. Hohmann to Mars ----------------
function MarsMission({ playing, onDone }: { playing: boolean; onDone: () => void }) {
  const [vinf, setVinf] = useState(2);
  const [phase, setPhase] = useState<"wait" | "flight" | "done">("wait");
  const [lead, setLead] = useState(120);
  const [result, setResult] = useState<{ ok: boolean; miss: number; days: number; leo: number; arr: number; overBudget: boolean } | null>(null);
  const st = useRef({ t: 0, tf: 0, th0: 0, path: new Float32Array(0) as Float32Array, steps: 0, phase: "wait" as "wait" | "flight" | "done", last: 0, ok: false, tMin: 0 });
  const nM = (2 * Math.PI) / M.MARS_PERIOD;
  const p = useLatest({ vinf });
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    const timeRate = s.phase === "wait" ? 0.25 : 0.35; // years per second
    s.t += dt * timeRate;
    if (s.phase === "flight") {
      s.tf += dt * timeRate;
      if (s.tf >= s.tMin) {
        s.tf = s.tMin;
        s.phase = "done";
        setPhase("done");
        if (s.ok) onDone();
      }
    }
    const thE = 2 * Math.PI * s.t;
    const thM = (120 * Math.PI) / 180 + nM * s.t;
    const curLead = ((((thM - thE) * 180) / Math.PI) % 360 + 360) % 360;
    clear(c, w, h);
    const sc = (Math.min(w, h) * 0.45) / 1.7;
    const cx = w / 2;
    const cy = h / 2;
    c.strokeStyle = COL.border;
    for (const r of [1, M.MARS_A]) {
      c.beginPath();
      c.arc(cx, cy, r * sc, 0, 6.2832);
      c.stroke();
    }
    dot(c, cx, cy, 6, COL.primary);
    const ex = Math.cos(thE), ey = Math.sin(thE);
    dot(c, cx + ex * sc, cy - ey * sc, 4.5, COL.blue);
    dot(c, cx + M.MARS_A * Math.cos(thM) * sc, cy - M.MARS_A * Math.sin(thM) * sc, 4, COL.clay);
    label(c, "Earth", cx + ex * sc + 6, cy - ey * sc, COL.blue);
    label(c, "Mars", cx + M.MARS_A * Math.cos(thM) * sc + 6, cy - M.MARS_A * Math.sin(thM) * sc, COL.clay);
    if (s.phase !== "wait") {
      const idx = Math.min(s.steps - 1, Math.floor(s.tf / 0.005));
      const cr = Math.cos(s.th0), sr = Math.sin(s.th0);
      c.strokeStyle = COL.primary;
      c.beginPath();
      for (let i = 0; i <= idx; i++) {
        const x0 = s.path[2 * i], y0 = s.path[2 * i + 1];
        const x = x0 * cr - y0 * sr, y = x0 * sr + y0 * cr;
        if (i === 0) c.moveTo(cx + x * sc, cy - y * sc);
        else c.lineTo(cx + x * sc, cy - y * sc);
      }
      c.stroke();
      const x0 = s.path[2 * idx], y0 = s.path[2 * idx + 1];
      dot(c, cx + (x0 * cr - y0 * sr) * sc, cy - (x0 * sr + y0 * cr) * sc, 3.5, COL.fg);
    } else {
      // preview of the ideal arrival point
      label(c, `Mars leads Earth by ${curLead.toFixed(1)}°   (ideal ≈ 44.3°)`, 8, 16, Math.abs(curLead - 44.3) < 4 ? COL.primary : COL.fg, "left", 12);
    }
    const now = performance.now();
    if (now - s.last > 150) {
      s.last = now;
      setLead(curLead);
    }
  };
  const launch = () => {
    const s = st.current;
    const thE = 2 * Math.PI * s.t;
    const thM = (120 * Math.PI) / 180 + nM * s.t;
    const ld = ((((thM - thE) * 180) / Math.PI) % 360 + 360) % 360;
    const v = p.current.vinf;
    const r = M.marsLaunch(ld, v, 1.6, true);
    s.path = r.path;
    s.steps = r.steps;
    s.th0 = thE;
    s.tf = 0;
    s.tMin = r.tMin;
    s.phase = "flight";
    const ok = r.minDist < M.MARS_CAPTURE_AU && v <= M.MARS_OPTIMAL_VINF * 1.15;
    s.ok = ok;
    setPhase("flight");
    setResult({ ok, miss: r.minDist, days: r.tMin * 365.25, leo: P.departureDv(P.BODIES.earth.mu, 6.678e6, v * 1000), arr: r.arrivalVinfKms, overBudget: v > M.MARS_OPTIMAL_VINF * 1.15 });
  };
  const reset = () => {
    const s = st.current;
    s.t = 0; s.tf = 0; s.phase = "wait"; s.path = new Float32Array(0) as Float32Array;
    setPhase("wait");
    setResult(null);
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[46vh] min-h-[300px] md:h-[58vh]" label="Earth and Mars orbits with transfer trajectory" />
        <Note>Circular, coplanar planets; the capture radius ({M.MARS_CAPTURE_AU} AU) is exaggerated (Mars' real sphere of influence is about 0.004 AU). Time passes while you wait, so Mars's lead angle changes by about 168° per year.</Note>
      </div>
      <Card title="Departure burn">
        <Slider label="excess speed relative to Earth (prograde)" value={vinf} min={0.5} max={5} step={0.05} onChange={setVinf} fmt={(v) => `${v.toFixed(2)} km/s`} />
        <Stats>
          <Stat k="Mars lead angle" v={`${lead.toFixed(1)}°`} hot />
          <Stat k="burn from 300 km LEO" v={`${fmtN(P.departureDv(P.BODIES.earth.mu, 6.678e6, vinf * 1000) / 1000, 2)} km/s`} />
        </Stats>
        <div className="flex gap-1.5">
          <Btn primary onClick={launch} disabled={phase !== "wait"}>Burn now</Btn>
          <Btn onClick={reset}>Reset</Btn>
        </div>
        {result && phase === "done" ? (
          <p className={`text-sm ${result.ok ? "text-primary" : "text-danger"}`}>
            {result.ok ? "Encounter!" : "Missed."} Closest approach {fmtN(result.miss, 3)} AU after {fmtN(result.days, 0)} days{!result.ok && result.overBudget ? "; too much Δv" : ""}.
          </p>
        ) : null}
      </Card>
    </div>
  );
}

// ---------------- 2. Park at L2 ----------------
function L2Mission({ playing, onDone }: { playing: boolean; onDone: () => void }) {
  const init = useMemo(() => M.l2Start(), []);
  const [fuel, setFuel] = useState(0);
  const [status, setStatus] = useState<"run" | "won" | "lost">("run");
  const [speed, setSpeed] = useState(1);
  const [info, setInfo] = useState({ days: 0, dist: 0 });
  const sim = useRef({ s: { ...init.s }, g: M.l2Ghost(), t: 0, fuel: 0, status: "run" as "run" | "won" | "lost", trail: new Float32Array(2 * 500), n: 0, last: 0 });
  const p = useLatest({ speed });
  const thrust = (dx: number, dy: number) => {
    const q = sim.current;
    if (q.status !== "run") return;
    q.s.vx += (dx * 0.5) / M.L2_UNIT_V;
    q.s.vy += (dy * 0.5) / M.L2_UNIT_V;
    q.fuel += 0.5;
    setFuel(q.fuel);
  };
  const match = () => {
    const q = sim.current;
    if (q.status !== "run") return;
    const d = Math.hypot(q.s.vx - q.g.vx, q.s.vy - q.g.vy) * M.L2_UNIT_V;
    q.s.vx = q.g.vx;
    q.s.vy = q.g.vy;
    q.fuel += d;
    setFuel(q.fuel);
  };
  const reset = () => {
    const q = sim.current;
    q.s = { ...M.l2Start().s };
    q.g = M.l2Ghost();
    q.t = 0; q.fuel = 0; q.status = "run"; q.n = 0;
    setFuel(0); setStatus("run");
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.isContentEditable || target?.matches("input, select, textarea") || e.ctrlKey || e.metaKey || e.altKey) return;
      const m: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
      if (m[e.key]) { e.preventDefault(); thrust(m[e.key][0], m[e.key][1]); }
    };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const q = sim.current;
    if (q.status === "run" && dt > 0) {
      const T = dt * 0.14 * p.current.speed; // ~45 s per year at 1x
      const n = Math.max(1, Math.ceil(T / 0.0025));
      for (let i = 0; i < n; i++) {
        C.stepCR(M.SE_MU, q.s, T / n);
        C.stepCR(M.SE_MU, q.g, T / n);
      }
      q.t += T;
      if (q.n < 500) { q.trail[2 * q.n] = q.s.x; q.trail[2 * q.n + 1] = q.s.y; q.n++; }
      else { q.trail.copyWithin(0, 2, 1000); q.trail[998] = q.s.x; q.trail[999] = q.s.y; }
      const d = Math.hypot(q.s.x - init.xL, q.s.y);
      if (d > M.L2_RADIUS_LIMIT || q.fuel > M.L2_FUEL_BUDGET) { q.status = "lost"; setStatus("lost"); }
      else if (q.t >= M.L2_YEAR) { q.status = "won"; setStatus("won"); onDone(); }
    }
    clear(c, w, h);
    const span = 0.024;
    const sc = (Math.min(w, h) * 0.46) / span;
    const X = (x: number) => w / 2 + (x - init.xL) * sc;
    const Y = (y: number) => h / 2 - y * sc;
    c.strokeStyle = COL.clay;
    c.setLineDash([4, 4]);
    c.beginPath();
    c.arc(X(init.xL), Y(0), M.L2_RADIUS_LIMIT * sc, 0, 6.2832);
    c.stroke();
    c.setLineDash([]);
    dot(c, X(1 - M.SE_MU), Y(0), 6, COL.blue);
    label(c, "Earth", X(1 - M.SE_MU) + 8, Y(0) + 4, COL.blue);
    c.strokeStyle = COL.green;
    c.lineWidth = 1;
    c.beginPath();
    c.arc(X(q.g.x), Y(q.g.y), 3, 0, 6.2832);
    c.stroke();
    label(c, "reference orbit", X(q.g.x) + 6, Y(q.g.y) - 6, COL.green, "left", 10);
    c.strokeStyle = "rgba(231,226,214,0.6)";
    c.beginPath();
    for (let i = 0; i < q.n; i++) {
      if (i === 0) c.moveTo(X(q.trail[0]), Y(q.trail[1]));
      else c.lineTo(X(q.trail[2 * i]), Y(q.trail[2 * i + 1]));
    }
    c.stroke();
    dot(c, X(q.s.x), Y(q.s.y), 4.5, COL.fg);
    c.strokeStyle = COL.primary;
    c.beginPath();
    c.moveTo(X(init.xL) - 6, Y(0)); c.lineTo(X(init.xL) + 6, Y(0));
    c.moveTo(X(init.xL), Y(0) - 6); c.lineTo(X(init.xL), Y(0) + 6);
    c.stroke();
    label(c, "L2", X(init.xL) + 8, Y(0) - 8, COL.primary);
    label(c, "Sun is to the left; rotating frame; red dashed = allowed radius", 8, 16, COL.fg);
    const now = performance.now();
    if (now - q.last > 200) { q.last = now; setInfo({ days: q.t * (M.L2_UNIT_T_DAYS), dist: Math.hypot(q.s.x - init.xL, q.s.y) }); }
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[46vh] min-h-[300px] md:h-[58vh]" label="Probe near Sun-Earth L2" />
        <Note>Planar Sun–Earth restricted three-body problem with the real mass ratio. Insertion started 2% off, so the probe peels away along the unstable direction unless you correct early. Each tap is 0.5 m/s.</Note>
      </div>
      <Card title="Station keeping">
        <div className="grid grid-cols-3 gap-1.5">
          <span /><Btn onClick={() => thrust(0, 1)}>↑ +y</Btn><span />
          <Btn onClick={() => thrust(-1, 0)}>← −x</Btn><Btn onClick={match}>Match ref.</Btn><Btn onClick={() => thrust(1, 0)}>→ +x</Btn>
          <span /><Btn onClick={() => thrust(0, -1)}>↓ −y</Btn><span />
        </div>
        <Slider label="sim speed" value={speed} min={0.5} max={4} step={0.5} onChange={setSpeed} fmt={(v) => `${v}×`} />
        <Bar label="delta-v used" value={fuel} max={M.L2_FUEL_BUDGET} text={`${fuel.toFixed(1)} / ${M.L2_FUEL_BUDGET} m/s`} color={fuel > M.L2_FUEL_BUDGET * 0.8 ? COL.clay : COL.primary} />
        <Stats>
          <Stat k="elapsed" v={`${info.days.toFixed(0)} / 365 d`} />
          <Stat k="distance from L2" v={`${fmtN(info.dist, 4)} AU`} />
        </Stats>
        {status === "won" ? <p className="text-sm text-primary">Parked for a full year.</p> : null}
        {status === "lost" ? <p className="text-sm text-danger">Lost the probe (drifted too far or out of fuel).</p> : null}
        <Btn onClick={reset}>Restart</Btn>
        <Note>"Match ref." costs the velocity difference to the green reference orbit; it works best done often while the error is small. Arrow keys also work.</Note>
      </Card>
    </div>
  );
}

// ---------------- 3. Break the 3:2 resonance ----------------
function ResMission({ playing, onDone }: { playing: boolean; onDone: () => void }) {
  const [da, setDa] = useState(0.08);
  const [kicksLeft, setKicksLeft] = useState(3);
  const [broken, setBroken] = useState(false);
  const [eNorm, setENorm] = useState(-Math.cos(M.RES_AMP));
  const sim = useRef({ p: M.pendStart(), trail: new Float32Array(2 * 400), n: 0, last: 0, broken: false });
  const nP = (2 * Math.PI) / P.PLUTO.period;
  const kickRate = (sign: number) => sign * 4.5 * nP * (da / P.PLUTO.a);
  const kick = (sign: number) => {
    const q = sim.current;
    if (q.p.kicks >= 3 || q.broken) return;
    M.pendKick(q.p, kickRate(sign));
    setKicksLeft(3 - q.p.kicks);
  };
  const reset = () => {
    const q = sim.current;
    q.p = M.pendStart(); q.n = 0; q.broken = false;
    setKicksLeft(3); setBroken(false);
  };
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const q = sim.current;
    if (dt > 0) {
      const T = dt * 2500;
      const n = Math.max(1, Math.ceil(T / 40));
      for (let i = 0; i < n; i++) M.pendStep(q.p, T / n);
      if (!q.broken && M.pendBroken(q.p)) { q.broken = true; setBroken(true); onDone(); }
    }
    clear(c, w, h);
    const w0 = M.RES_W0;
    const X = (phi: number) => w / 2 + (phi / Math.PI) * (w * 0.44);
    const Y = (d: number) => h / 2 - (d / (2.6 * w0)) * (h * 0.44);
    c.strokeStyle = COL.border;
    c.beginPath();
    c.moveTo(0, Y(0)); c.lineTo(w, Y(0));
    c.moveTo(X(0), 0); c.lineTo(X(0), h);
    c.stroke();
    c.strokeStyle = COL.clay;
    c.lineWidth = 1.5;
    for (const sg of [1, -1]) {
      c.beginPath();
      for (let i = 0; i <= 100; i++) {
        const ph = -Math.PI + (i / 100) * 2 * Math.PI;
        const d = sg * 2 * w0 * Math.cos(ph / 2);
        if (i === 0) c.moveTo(X(ph), Y(d)); else c.lineTo(X(ph), Y(d));
      }
      c.stroke();
    }
    const wrap = Math.atan2(Math.sin(q.p.phi), Math.cos(q.p.phi));
    if (dt > 0) {
      if (q.n < 400) { q.trail[2 * q.n] = wrap; q.trail[2 * q.n + 1] = q.p.dphi; q.n++; }
      else { q.trail.copyWithin(0, 2, 800); q.trail[798] = wrap; q.trail[799] = q.p.dphi; }
    }
    c.fillStyle = "rgba(231,226,214,0.6)";
    for (let i = 0; i < q.n; i++) c.fillRect(X(q.trail[2 * i]) - 1, Y(q.trail[2 * i + 1]) - 1, 2, 2);
    dot(c, X(wrap), Y(q.p.dphi), 5, q.broken ? COL.primary : COL.fg);
    label(c, "Phase portrait: resonant angle φ (−180° to 180°) vs its rate. Red = separatrix.", 8, 16, COL.fg);
    label(c, "libration (trapped)", X(0) + 8, Y(0.35 * w0), COL.muted);
    label(c, "circulation (free)", X(0) + 8, Y(2.3 * w0), COL.muted);
    const now = performance.now();
    if (now - q.last > 200) { q.last = now; setENorm(M.pendEnergyNorm(q.p)); }
  };
  const eq = (4.5 * nP * (da / P.PLUTO.a)) / M.RES_W0;
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[46vh] min-h-[300px] md:h-[58vh]" label="Resonance pendulum phase portrait" />
        <Note>Toy model: the resonance is a pendulum, φ̈ = −ω₀² sin φ with a ~20,000 yr libration period and 82° amplitude. A kick of Δa changes the rate of φ by 4.5 n Δa/a. Real Pluto also couples through e and i. Time runs at 2500 yr per second.</Note>
      </div>
      <Card title="Orbit kicks">
        <Slider label="kick size (semi-major axis change)" value={da} min={0.01} max={0.2} step={0.005} onChange={setDa} fmt={(v) => `${v.toFixed(3)} AU`} />
        <div className="flex gap-1.5">
          <Btn primary onClick={() => kick(-1)} disabled={kicksLeft === 0 || broken}>Kick: raise a</Btn>
          <Btn primary onClick={() => kick(1)} disabled={kicksLeft === 0 || broken}>Kick: lower a</Btn>
        </div>
        <Stats>
          <Stat k="kicks left" v={String(kicksLeft)} />
          <Stat k="kick / ω₀" v={eq.toFixed(2)} />
          <Stat k="energy / separatrix" v={`${(eNorm).toFixed(2)} (needs > 1)`} hot />
        </Stats>
        <Bar label="Energy toward the separatrix" value={Math.max(0, eNorm + 1)} max={2} text={eNorm > 1 ? "circulating" : "librating"} color={eNorm > 1 ? COL.primary : COL.blue} />
        {broken ? <p className="text-sm text-primary">Resonance broken: φ now circulates.</p> : null}
        <Btn onClick={reset}>Reset</Btn>
      </Card>
    </div>
  );
}

// ---------------- 4. Balance the figure-eight ----------------
function EightMission({ playing, onDone }: { playing: boolean; onDone: () => void }) {
  const [seed, setSeed] = useState(3);
  const [trim, setTrim] = useState(0);
  const hidden = useMemo(() => M.eightHiddenError(seed), [seed]);
  const err = useMemo(() => M.eightError(hidden + trim), [hidden, trim]);
  const ok = err < M.EIGHT_TOLERANCE;
  const p = useLatest({ total: hidden + trim });
  const st = useRef({ a: N.figureEight(), b: N.figureEight(), t: 0, key: "", tr: new Float32Array(2 * 3 * 260), n: 0, win: false, carry: 0 });
  useEffect(() => { if (ok && !st.current.win) { st.current.win = true; onDone(); } }, [ok, onDone]);
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    const key = String(p.current.total);
    if (s.key !== key || s.t > M.EIGHT_PERIODS * N.FIGURE8_PERIOD + 1) {
      s.key = key;
      s.a = N.figureEight(p.current.total);
      s.b = N.figureEight(0);
      s.t = 0;
      s.n = 0; s.carry = 0;
    }
    const hs = 0.005;
    const budget = N.fixedStepBudget(s.carry, dt * 2.2, hs, 100);
    const n = budget.steps; s.carry = budget.carry;
    for (let i = 0; i < (dt > 0 ? n : 0); i++) { N.step(s.a, hs, "rk4"); N.step(s.b, hs, "rk4"); s.t += hs; }
    if (dt > 0 && s.n < 260) {
      for (let k = 0; k < 3; k++) { s.tr[2 * (260 * k + s.n)] = s.a.s[4 * k]; s.tr[2 * (260 * k + s.n) + 1] = s.a.s[4 * k + 1]; }
      s.n++;
    }
    clear(c, w, h);
    const sc = Math.min(w, h) * 0.3;
    const cx = w / 2, cy = h / 2;
    const col = [COL.primary, COL.blue, COL.green];
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = col[k] + "88";
      c.beginPath();
      for (let i = 0; i < s.n; i++) {
        const x = cx + s.tr[2 * (260 * k + i)] * sc, y = cy - s.tr[2 * (260 * k + i) + 1] * sc;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
      c.strokeStyle = COL.muted;
      c.beginPath();
      c.arc(cx + s.b.s[4 * k] * sc, cy - s.b.s[4 * k + 1] * sc, 7, 0, 6.2832);
      c.stroke();
      dot(c, cx + s.a.s[4 * k] * sc, cy - s.a.s[4 * k + 1] * sc, 4.5, col[k]);
    }
    label(c, "filled = your system, ring = the ideal figure-eight", 8, 16, COL.fg);
    label(c, `t = ${(s.t / N.FIGURE8_PERIOD).toFixed(2)} periods of ${M.EIGHT_PERIODS}`, 8, h - 8);
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[46vh] min-h-[300px] md:h-[58vh]" label="Perturbed figure-eight versus ideal" />
        <Note>Planar equal-mass system, G = m = 1, RK4. One body's velocity carries a hidden error between 4% and 14%; the trim multiplies the same body's velocity. The system is forgiving over one period, much less over three.</Note>
      </div>
      <Card title="Velocity trim">
        <Slider label="trim on body 1's velocity" value={trim} min={-0.16} max={0.16} step={0.0005} onChange={setTrim} fmt={(v) => `${(v * 100).toFixed(2)}%`} />
        <Bar label={`Closure error after ${M.EIGHT_PERIODS} periods (needs < ${M.EIGHT_TOLERANCE})`} value={Math.min(err, 1)} max={1} text={fmtN(err, 3)} color={ok ? COL.primary : COL.clay} />
        {ok ? <p className="text-sm text-primary">Balanced.</p> : null}
        <div className="flex gap-1.5">
          <Btn onClick={() => { setSeed(seed + 1); setTrim(0); st.current.win = false; }}>New hidden error</Btn>
        </div>
      </Card>
    </div>
  );
}
