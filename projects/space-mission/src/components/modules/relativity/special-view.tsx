import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as P from "@/modules/relativity/physics";
import type { Lab } from "@/modules/relativity/lab";
import { Chip, Row, Slider, btn, btnOn, reducedMotion } from "./ui";

const card = "rounded-xl border border-border bg-surface p-3";
const h2 = "mb-1.5 text-sm font-semibold text-primary";

function Clock({ seconds, label, color }: { seconds: number; label: string; color: string }) {
  const a = ((seconds % 60) / 60) * 2 * Math.PI, m = ((seconds / 60) % 60) / 60 * 2 * Math.PI;
  return (
    <div className="flex flex-col items-center text-xs">
      <svg viewBox="-50 -50 100 100" className="h-24 w-24" role="img" aria-label={`${label}: ${seconds.toFixed(1)} s`}>
        <circle r="46" fill="none" stroke={color} strokeWidth="2" />
        {Array.from({ length: 12 }, (_, i) => <line key={i} x1="0" y1="-42" x2="0" y2="-38" stroke="#8d948c" strokeWidth="1.5" transform={`rotate(${i * 30})`} />)}
        <line x1="0" y1="0" x2={32 * Math.sin(m)} y2={-32 * Math.cos(m)} stroke="#e7e2d6" strokeWidth="3" />
        <line x1="0" y1="0" x2={42 * Math.sin(a)} y2={-42 * Math.cos(a)} stroke={color} strokeWidth="1.5" />
      </svg>
      <div className="text-muted">{label}</div>
      <div className="font-mono">{seconds.toFixed(1)} s</div>
    </div>
  );
}

const TARGETS = [
  { k: "Moon", d: 3.844e8 }, { k: "Sun → Earth (1 AU)", d: P.AU }, { k: "Mars (closest)", d: 5.46e10 }, { k: "Mars (farthest)", d: 4.01e11 },
  { k: "Jupiter (mean)", d: 5.2 * P.AU }, { k: "Neptune", d: 30.07 * P.AU }, { k: "Voyager 1 (live, approx.)", d: -1 }, { k: "Proxima Centauri", d: 4.2465 * P.LY },
];

export function SpecialView({ lab }: { lab: Lab }) {
  const rm = useMemo(() => reducedMotion(), []);
  const [beta, setBeta] = useState(lab.special.beta);
  const [u, setU] = useState(0.8);
  const [v, setV] = useState(0.8);
  const [dist, setDist] = useState(8);
  const [tb, setTb] = useState(0.9);
  const [prog, setProg] = useState(0);
  const [running, setRunning] = useState(false);
  const [clocks, setClocks] = useState({ earth: 0, ship: 0 });
  const [accel, setAccel] = useState(1);
  const [tgt, setTgt] = useState(1);
  const g = P.lorentzGamma(beta);
  const twin = P.twinParadox(dist, tb);
  const acc = P.acceleratedTrip(dist, accel);
  const speedRef = useRef(beta);
  speedRef.current = beta;
  const resetTwin = useCallback(() => {
    setRunning(false); setProg(0);
    lab.special.twinLaunched = false;
    lab.special.twinDone = false;
    lab.special.twinDiff = 0;
  }, [lab]);

  useEffect(() => { lab.special.beta = beta; }, [beta, lab]);
  useEffect(() => {
    if (lab.pending?.view === "special") { lab.pending = null; resetTwin(); setDist(8); setTb(0.9); }
  }, [lab.pending?.nonce, lab, resetTwin]);
  useEffect(() => {
    // Integrate each clock, publishing at ~20 fps. Changing speed must not
    // retroactively divide the time already accumulated by the ship.
    let last = performance.now(), published = last, raf = 0;
    let value = { earth: 0, ship: 0 };
    const visibility = () => { last = performance.now(); };
    const tick = (now: number) => {
      if (!document.hidden) value = P.advanceClocks(value, (now - last) / 1000, speedRef.current);
      last = now;
      if (now - published >= 50) { setClocks(value); published = now; }
      raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", visibility);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", visibility); };
  }, []);
  useEffect(() => {
    if (!running) return;
    let last = performance.now(), elapsed = 0, raf = 0;
    const visibility = () => { last = performance.now(); };
    const tick = (now: number) => {
      if (!document.hidden) elapsed += Math.max(0, (now - last) / 1000);
      last = now;
      const next = Math.min(1, elapsed / (rm ? 6 : 14));
      setProg(next);
      if (next >= 1) {
        lab.special.twinDone = true; lab.special.twinDiff = twin.difference; setRunning(false);
      } else raf = requestAnimationFrame(tick);
    };
    document.addEventListener("visibilitychange", visibility);
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", visibility); };
  }, [running, twin.difference, lab, rm]);
  useEffect(() => { lab.special.twinLaunched = running || prog > 0; }, [running, prog, lab]);

  const w = P.addVelocities(u, v);
  // Minkowski diagram: x horizontal, ct vertical (years / light-years)
  const T = twin.earthYears, d = dist, sc = 250 / T, X0 = 28, Y0 = 275;
  const px = (x: number) => X0 + x * sc, py = (tt: number) => Y0 - tt * sc;
  const turnT = d / tb;
  const jumpOut = d / (tb * twin.gamma * twin.gamma), jumpBack = (d * (1 + tb * tb)) / tb;
  const vyAbs = P.voyager1DistanceM(Date.now());
  const tgtD = TARGETS[tgt].d < 0 ? vyAbs : TARGETS[tgt].d;

  return (
    <div className="absolute inset-0 overflow-y-auto overscroll-contain px-2 pb-6 pt-1">
      <div className="mx-auto max-w-xl space-y-3">
        <section className={card}>
          <h3 className={h2}>Speed, γ, clocks and rulers</h3>
          <Slider label="Speed v/c" value={beta} min={0} max={0.99} step={0.001} fmt={(x) => x.toFixed(3)} onChange={setBeta} />
          <div className="my-1 flex flex-wrap gap-1">{[0.5, 0.9, 0.99].map((x) => <Chip key={x} on={beta === x} onClick={() => setBeta(x)}>{x}c</Chip>)}</div>
          <Row k="Lorentz factor γ" v={g.toFixed(4)} />
          <Row k="1 s on the ship = … seconds for us" v={g.toFixed(3)} />
          <Row k="Rapidity artanh β" v={P.rapidity(beta).toFixed(4)} />
          <Row k="Doppler: light from ahead is blueshifted ×" v={(1 / P.dopplerFactor(beta)).toFixed(3)} />
          <div className="mt-2 flex items-start justify-around">
            <Clock seconds={clocks.earth} label="Our clock" color="#73967a" />
            <Clock seconds={clocks.ship} label={`Ship clock (÷${g.toFixed(2)})`} color="#e3a445" />
          </div>
          <div className="mt-2 text-xs text-muted">Length contraction: a 100 m ship passes us at {(100 / g).toFixed(1)} m long.</div>
          <svg viewBox="0 0 300 40" className="mt-1 w-full" role="img" aria-label="Length contraction"><rect x="10" y="6" width="280" height="12" fill="none" stroke="#8d948c" strokeDasharray="4 3" /><rect x="10" y="22" width={280 / g} height="12" fill="#e3a445" /><text x="12" y="16" fontSize="8" fill="#8d948c">rest length 100 m</text></svg>
        </section>

        <section className={card}>
          <h3 className={h2}>Adding velocities</h3>
          <Slider label="Ship speed relative to us" value={u} min={0} max={0.99} step={0.001} fmt={(x) => `${x.toFixed(3)} c`} onChange={setU} />
          <Slider label="Probe speed relative to the ship" value={v} min={0} max={0.99} step={0.001} fmt={(x) => `${x.toFixed(3)} c`} onChange={setV} />
          <Row k="Naive u + v" v={`${(u + v).toFixed(4)} c`} warn={u + v >= 1} />
          <Row k="Relativistic (u+v)/(1+uv)" v={`${w.toFixed(5)} c`} />
          <div className="mt-1 h-2 overflow-hidden rounded bg-surface-2"><div className="h-full bg-primary" style={{ width: `${w * 100}%` }} /></div>
          <div className="text-[11px] text-muted">The bar can never reach the end: nothing outruns light, and light is c for everybody.</div>
        </section>

        <section className={card}>
          <h3 className={h2}>Twin-paradox mission</h3>
          <Slider label="Distance to the turnaround star" value={dist} min={1} max={20} step={0.5} fmt={(x) => `${x} ly`} onChange={(x) => { setDist(x); resetTwin(); }} />
          <Slider label="Cruise speed" value={tb} min={0.1} max={0.99} step={0.01} fmt={(x) => `${x.toFixed(2)} c`} onChange={(x) => { setTb(x); resetTwin(); }} />
          <div className="my-1.5 flex gap-1">
            <button className={running ? btnOn : btn} disabled={running} onClick={() => { resetTwin(); setRunning(true); }}>▶ Launch</button>
            <button className={btn} onClick={resetTwin}>Reset</button>
          </div>
          <div className="h-2 overflow-hidden rounded bg-surface-2"><div className="h-full bg-giant" style={{ width: `${prog * 100}%` }} /></div>
          <Row k="Home twin's age" v={`${(prog * twin.earthYears).toFixed(2)} / ${twin.earthYears.toFixed(2)} yr`} />
          <Row k="Travelling twin's age" v={`${(prog * twin.travelerYears).toFixed(2)} / ${twin.travelerYears.toFixed(2)} yr`} />
          <Row k="Age gap on return" v={`${twin.difference.toFixed(2)} yr (γ = ${twin.gamma.toFixed(2)})`} />
          <svg viewBox="0 0 300 290" className="mt-2 w-full rounded-lg bg-black" role="img" aria-label="Spacetime diagram of the twin trip with light cone and simultaneity lines">
            <line x1={X0} y1={Y0} x2={X0} y2={20} stroke="#73967a" strokeWidth="2" />
            <line x1={X0} y1={Y0} x2="295" y2={Y0} stroke="#444" />
            <path d={`M${X0},${Y0} L${px(d)},${py(turnT)} L${X0},${py(T)}`} fill="none" stroke="#e3a445" strokeWidth="2" />
            <line x1={X0} y1={Y0} x2={X0 + 260} y2={Y0 - 260} stroke="#8eb6c6" strokeDasharray="3 3" />
            <line x1={X0} y1={py(T)} x2={px(d)} y2={py(turnT)} stroke="#8eb6c6" strokeDasharray="3 3" opacity="0.6" />
            <line x1={X0} y1={py(jumpOut)} x2={px(d)} y2={py(turnT)} stroke="#e36a4a" strokeWidth="1" />
            <line x1={X0} y1={py(jumpBack)} x2={px(d)} y2={py(turnT)} stroke="#e36a4a" strokeWidth="1" />
            <circle cx={px(d)} cy={py(turnT)} r="3" fill="#e3a445" />
            <text x={px(d) + 4} y={py(turnT) - 4} fontSize="8" fill="#e3a445">turnaround</text>
            <text x={X0 + 4} y={24} fontSize="8" fill="#73967a">home (x = 0)</text>
            <text x={X0 + 90} y={Y0 - 100} fontSize="8" fill="#8eb6c6" transform={`rotate(-45 ${X0 + 90} ${Y0 - 100})`}>light</text>
            <text x="200" y="285" fontSize="8" fill="#8d948c">x (ly) →</text>
            <text x="4" y="12" fontSize="8" fill="#8d948c">ct (years) ↑</text>
          </svg>
          <div className="text-[11px] leading-tight text-muted">
            Red lines: the travelling twin’s “now” at the turnaround. Before turning, her simultaneous Earth time is {jumpOut.toFixed(2)} yr; after turning it is {jumpBack.toFixed(2)} yr — Earth’s age jumps by 2βd = {(2 * tb * d).toFixed(2)} yr in her accounting. That jump, not any asymmetry of clocks in motion, resolves the paradox.
          </div>
          <Row k={`With ${accel} g constant acceleration (one way, ${dist} ly)`} v={`ship ${acc.properYears.toFixed(2)} yr · Earth ${acc.earthYears.toFixed(2)} yr`} />
          <Slider label="Acceleration (g)" value={accel} min={0.1} max={3} step={0.1} onChange={setAccel} />
        </section>

        <section className={card}>
          <h3 className={h2}>Light-travel time</h3>
          <div className="mb-1 flex flex-wrap gap-1">{TARGETS.map((x, i) => <Chip key={x.k} on={tgt === i} onClick={() => setTgt(i)}>{x.k.split(" (")[0]}</Chip>)}</div>
          <Row k="Distance" v={tgtD > 1e15 ? `${(tgtD / P.LY).toFixed(3)} ly` : `${P.fmtSci(tgtD / 1000, 4)} km`} />
          <Row k="Light / radio signal takes" v={P.fmtDuration(P.lightTime(tgtD))} />
          <Row k={`A ship at ${beta.toFixed(2)} c takes (Earth frame)`} v={beta > 0 ? P.fmtDuration(tgtD / (beta * P.C)) : "∞"} />
          <Row k="…and the crew's clock reads" v={beta > 0 ? P.fmtDuration(tgtD / (beta * P.C) / g) : "∞"} />
          <div className="mt-1 text-[11px] leading-tight text-muted">Voyager 1 crossed one light-day (25.9 billion km) on 18 Nov 2026 per NASA/JPL; the live value extrapolates at ≈ 16.9 km/s and is approximate. Voyager 2 is expected to reach it around Nov 2035.</div>
        </section>
      </div>
    </div>
  );
}
