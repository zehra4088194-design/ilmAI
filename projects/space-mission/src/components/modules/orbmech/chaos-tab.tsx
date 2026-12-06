import { useRef, useState } from "react";
import * as N from "@/modules/orbmech/nbody";
import { Btn, COL, CanvasStage, Card, Chips, Note, Slider, Stat, Stats, clear, clearRing, dot, fmtN, label, plotRings, push, ring, useLatest } from "./ui";

type Mode = "diverge" | "integrators";
const BODY_COL = [COL.primary, COL.blue, COL.green];
const TR = 500;

export function ChaosTab({ playing }: { playing: boolean }) {
  const [mode, setMode] = useState<Mode>("diverge");
  return (
    <div className="flex flex-col gap-2">
      <Chips value={mode} options={[{ id: "diverge", label: "Sensitive dependence" }, { id: "integrators", label: "Integrator accuracy" }]} onChange={setMode} />
      {mode === "diverge" ? <Diverge playing={playing} /> : <Integrators playing={playing} />}
    </div>
  );
}

// ---------------- twin runs ----------------
type Twin = { a: N.NBody; b: N.NBody; t: number; sep: ReturnType<typeof ring>; trails: Float32Array; nT: number; key: string; times: ReturnType<typeof ring>; carry: number };
function Diverge({ playing }: { playing: boolean }) {
  const [sys, setSys] = useState<"eight" | "trio">("trio");
  const [lg, setLg] = useState(-8);
  const [rate, setRate] = useState(2);
  const [lam, setLam] = useState("");
  const p = useLatest({ sys, lg, rate });
  const st = useRef<Twin | null>(null);
  const lastTxt = useRef(0);
  if (!st.current) st.current = { a: N.figureEight(), b: N.figureEight(), t: 0, sep: ring(TR), trails: new Float32Array(2 * 3 * 300), nT: 0, key: "", times: ring(TR), carry: 0 };
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current as Twin;
    const q = p.current;
    const key = `${q.sys}|${q.lg}`;
    if (s.key !== key) {
      s.key = key;
      s.a = q.sys === "eight" ? N.figureEight() : N.chaoticTrio();
      s.b = N.cloneSystem(s.a);
      s.b.s[0] += Math.pow(10, q.lg);
      s.t = 0;
      s.nT = 0;
      clearRing(s.sep); clearRing(s.times); s.carry = 0; setLam("");
    }
    const hstep = q.sys === "eight" ? 0.004 : 0.002;
    const T = dt * q.rate * 1.5;
    const budget = N.fixedStepBudget(s.carry, T, hstep, 200);
    const n = budget.steps; s.carry = budget.carry;
    for (let i = 0; i < n; i++) {
      N.step(s.a, hstep, "rk4");
      N.step(s.b, hstep, "rk4");
      s.t += hstep;
    }
    if (n > 0 && dt > 0) {
      push(s.sep, Math.log10(Math.max(1e-14, N.phaseDistance(s.a, s.b))));
      push(s.times, s.t);
      if (s.nT < 300) {
        for (let k = 0; k < 3; k++) {
          s.trails[2 * (300 * k + s.nT)] = s.a.s[4 * k];
          s.trails[2 * (300 * k + s.nT) + 1] = s.a.s[4 * k + 1];
        }
        s.nT++;
      } else {
        for (let k = 0; k < 3; k++) {
          s.trails.copyWithin(2 * 300 * k, 2 * 300 * k + 2, 2 * 300 * (k + 1));
          s.trails[2 * (300 * k + 299)] = s.a.s[4 * k];
          s.trails[2 * (300 * k + 299) + 1] = s.a.s[4 * k + 1];
        }
      }
    }
    clear(c, w, h);
    const top = Math.round(h * 0.62);
    const sc = Math.min(w, top) * (q.sys === "eight" ? 0.4 : 0.22);
    const cx = w / 2;
    const cy = top / 2;
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = BODY_COL[k] + "88";
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < s.nT; i++) {
        const x = cx + s.trails[2 * (300 * k + i)] * sc;
        const y = cy - s.trails[2 * (300 * k + i) + 1] * sc;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      dot(c, cx + s.a.s[4 * k] * sc, cy - s.a.s[4 * k + 1] * sc, 5, BODY_COL[k]);
      c.strokeStyle = COL.fg;
      c.lineWidth = 1;
      c.beginPath();
      c.arc(cx + s.b.s[4 * k] * sc, cy - s.b.s[4 * k + 1] * sc, 6.5, 0, 6.2832);
      c.stroke();
    }
    label(c, "filled: run A    ring: run B (start differs by the amount set)", 8, 16, COL.fg);
    plotRings(c, 4, top + 4, w - 8, h - top - 8, [{ r: s.sep, color: COL.primary }], "log₁₀ separation of A and B in phase space (time →)", -13, 1);
    const now = performance.now();
    if (now - lastTxt.current > 500 && s.sep.n > 60) {
      lastTxt.current = now;
      const L = s.sep.n;
      const start = (s.sep.head - L + s.sep.buf.length) % s.sep.buf.length;
      const i0 = (start + Math.floor(L * 0.4)) % s.sep.buf.length;
      const i1 = (s.sep.head - 1 + s.sep.buf.length) % s.sep.buf.length;
      const v0 = s.sep.buf[i0], v1 = s.sep.buf[i1];
      const dtt = s.times.buf[i1] - s.times.buf[i0];
      setLam(dtt > 0 ? ((((v1 - v0) * Math.LN10) / dtt)).toFixed(2) : "");
    }
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <CanvasStage draw={draw} playing={playing} className="h-[54vh] min-h-[340px] md:h-[64vh]" label="Two nearly identical three-body runs diverging" />
        <Note>Two copies of the same system, differing by a tiny shift of one coordinate. A straight rising line on the log plot means exponential divergence (a positive Lyapunov exponent). The figure-eight stays together; a generic trio does not. G = m = 1 units, RK4.</Note>
      </div>
      <Card title="Setup">
        <div className="flex gap-1.5">
          <Btn primary={sys === "trio"} onClick={() => setSys("trio")}>Generic trio</Btn>
          <Btn primary={sys === "eight"} onClick={() => setSys("eight")}>Figure-eight</Btn>
        </div>
        <Slider label="initial difference (log₁₀)" value={lg} min={-12} max={-3} step={1} onChange={setLg} fmt={(v) => `1e${v}`} />
        <Slider label="sim speed" value={rate} min={0.5} max={6} step={0.5} onChange={setRate} fmt={(v) => `${v}×`} />
        <Btn onClick={() => { const s = st.current; if (s) s.key = ""; }}>Restart</Btn>
        <Stats>
          <Stat k="log-slope (per time)" v={lam ? `${lam}` : "—"} />
          <Stat k="Lyapunov est. (trio)" v={sys === "trio" ? "≈ 0.2–1 /time" : "≈ 0"} />
        </Stats>
        <Note>The slope readout is a rough live estimate that saturates once the runs have completely decorrelated.</Note>
      </Card>
    </div>
  );
}

// ---------------- Euler vs leapfrog vs RK4 ----------------
type Integ = { sys: N.NBody[]; e0: number[]; err: ReturnType<typeof ring>[]; t: number; key: string; trails: Float32Array[]; nT: number; carry: number };
const METHODS: N.Method[] = ["euler", "leapfrog", "rk4"];
const MCOL = [COL.clay, COL.blue, COL.green];
function Integrators({ playing }: { playing: boolean }) {
  const [h, setH] = useState(0.02);
  const [rate, setRate] = useState(3);
  const p = useLatest({ h, rate });
  const st = useRef<Integ | null>(null);
  if (!st.current) st.current = { sys: [], e0: [], err: METHODS.map(() => ring(TR)), t: 0, key: "", trails: METHODS.map(() => new Float32Array(2 * 400)), nT: 0, carry: 0 };
  const draw = (c: CanvasRenderingContext2D, w: number, hh: number, dt: number) => {
    const s = st.current as Integ;
    const q = p.current;
    if (s.key !== String(q.h)) {
      s.key = String(q.h);
      s.sys = METHODS.map(() => N.makeSystem([1, 1e-9], [[0, 0], [1, 0]], [[0, 0], [0, Math.sqrt(0.5)]]));
      s.e0 = s.sys.map((x) => N.energy(x));
      s.t = 0;
      s.nT = 0;
      s.err.forEach(clearRing); s.carry = 0;
    }
    const target = dt * q.rate;
    const budget = N.fixedStepBudget(s.carry, target, q.h);
    const n = budget.steps; s.carry = budget.carry;
    for (let i = 0; i < n; i++) {
      for (let m = 0; m < 3; m++) N.step(s.sys[m], q.h, METHODS[m]);
      s.t += q.h;
    }
    if (n > 0) {
      for (let m = 0; m < 3; m++) {
        const d = Math.abs((N.energy(s.sys[m]) - s.e0[m]) / s.e0[m]);
        push(s.err[m], Math.log10(Math.max(1e-13, d)));
        if (s.nT < 400) {
          s.trails[m][2 * s.nT] = s.sys[m].s[4] - s.sys[m].s[0];
          s.trails[m][2 * s.nT + 1] = s.sys[m].s[5] - s.sys[m].s[1];
        } else {
          s.trails[m].copyWithin(0, 2, 800);
          s.trails[m][798] = s.sys[m].s[4] - s.sys[m].s[0];
          s.trails[m][799] = s.sys[m].s[5] - s.sys[m].s[1];
        }
      }
      if (s.nT < 400) s.nT++;
      const r = Math.hypot(s.sys[0].s[4], s.sys[0].s[5]);
      if (r > 40 || s.t > 400) s.key = "";
    }
    clear(c, w, hh);
    const top = Math.round(hh * 0.6);
    const sc = Math.min(w, top) * 0.2;
    const cx = w / 2 - 0.3 * sc;
    const cy = top / 2;
    // exact ellipse (a = 1/(2-v^2)=2/3, e = 0.5): faint reference
    c.strokeStyle = COL.border;
    c.beginPath();
    for (let i = 0; i <= 90; i++) {
      const nu = (i / 90) * 6.2832;
      const r = 0.5 / (1 - 0.5 * Math.cos(nu));
      const x = cx + r * Math.cos(nu) * sc * 1 + 0;
      const y = cy - r * Math.sin(nu) * sc;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    for (let m = 0; m < 3; m++) {
      c.strokeStyle = MCOL[m] + "aa";
      c.beginPath();
      for (let i = 0; i < s.nT; i++) {
        const x = cx - 0.0 + s.trails[m][2 * i] * sc - 0.5 * sc * 0 ;
        const y = cy - s.trails[m][2 * i + 1] * sc;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      if (s.nT > 0) dot(c, cx + s.trails[m][2 * (s.nT - 1)] * sc, cy - s.trails[m][2 * (s.nT - 1) + 1] * sc, 3.5, MCOL[m]);
    }
    dot(c, cx, cy, 4, COL.primary);
    label(c, "Kepler orbit e = 0.5: Euler (red), leapfrog (blue), RK4 (green)", 8, 16, COL.fg);
    plotRings(c, 4, top + 4, w - 8, hh - top - 8, s.err.map((r, m) => ({ r, color: MCOL[m] })), "log₁₀ |ΔE/E₀| vs time (lower is better)", -13, 1);
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <CanvasStage draw={draw} playing={playing} className="h-[54vh] min-h-[340px] md:h-[64vh]" label="Integrator energy drift comparison" />
        <Note>Same orbit, same step size. Euler gains energy every orbit and spirals outward. Leapfrog (symplectic) wobbles but never drifts. RK4 is far more accurate per step but its tiny error does accumulate. Large steps make all three worse.</Note>
      </div>
      <Card title="Step size">
        <Slider label="time step h (orbit period ≈ 3.42)" value={h} min={0.005} max={0.1} step={0.005} onChange={setH} fmt={(v) => v.toFixed(3)} />
        <Slider label="sim speed" value={rate} min={1} max={10} step={1} onChange={setRate} fmt={(v) => `${v}×`} />
        <Btn onClick={() => { const s = st.current; if (s) s.key = ""; }}>Restart</Btn>
        <Note>Planar, G = M = 1, central mass fixed in practice (test mass 10⁻⁹).</Note>
      </Card>
    </div>
  );
}
