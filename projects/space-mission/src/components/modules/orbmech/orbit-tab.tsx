import { useMemo, useRef, useState } from "react";
import * as P from "@/modules/orbmech/physics";
import { makeSystem, step, type NBody } from "@/modules/orbmech/nbody";
import { Btn, COL, CanvasStage, Card, Note, Slider, Stat, Stats, clear, dot, fmtN, label, plotRings, push, ring, clearRing, useLatest, type Ring } from "./ui";

const PER_WEDGE = 12;
const CAP = PER_WEDGE * 6 + 1;
const PLANETS: [string, number, number][] = [
  ["Mercury", 0.3871, 0.2408],
  ["Venus", 0.7233, 0.6152],
  ["Earth", 1.0, 1.0],
  ["Mars", 1.5237, 1.8808],
  ["Jupiter", 5.2026, 11.862],
  ["Saturn", 9.5549, 29.457],
  ["Uranus", 19.2184, 84.011],
  ["Neptune", 30.1104, 164.79],
];

type Sim = {
  sys: NBody;
  t: number;
  nextSample: number;
  ds: number;
  pts: Float32Array;
  m: number;
  ke: Ring;
  pe: Ring;
  en: Ring;
  hh: Ring;
  trail: Float32Array;
  nTrail: number;
  key: string;
  areas: [number, number];
  holdUntil: number;
};

function reset(s: Sim, k: number, gammaDeg: number): void {
  const g = (gammaDeg * Math.PI) / 180;
  s.sys = makeSystem([1, 1e-12], [[0, 0], [1, 0]], [[0, 0], [k * Math.sin(g), k * Math.cos(g)]]);
  s.t = 0;
  const e = P.eccentricity(1, 1, k, g);
  const a = P.semiMajorFromState(1, 1, k);
  const per = e < 1 && Number.isFinite(a) && a > 0 ? P.period(1, a) : 7;
  s.ds = per / 12 / PER_WEDGE;
  s.nextSample = 0;
  s.m = 0;
  s.nTrail = 0;
  clearRing(s.ke);
  clearRing(s.pe);
  clearRing(s.en);
  clearRing(s.hh);
  s.areas = [0, 0];
  s.holdUntil = 0;
}

export function OrbitTab({ playing }: { playing: boolean }) {
  const [k, setK] = useState(0.8);
  const [gamma, setGamma] = useState(0);
  const [rate, setRate] = useState(1);
  const [wedges, setWedges] = useState(true);
  const params = useLatest({ k, gamma, rate, wedges });
  const sim = useRef<Sim | null>(null);
  if (!sim.current) {
    sim.current = {
      sys: makeSystem([1, 1e-12], [[0, 0], [1, 0]], [[0, 0], [0, 1]]),
      t: 0, nextSample: 0, ds: 0.05, pts: new Float32Array(2 * CAP), m: 0,
      ke: ring(220), pe: ring(220), en: ring(220), hh: ring(220),
      trail: new Float32Array(2 * 1400), nTrail: 0, key: "", areas: [0, 0], holdUntil: 0,
    };
  }
  const [areaText, setAreaText] = useState("");
  const lastText = useRef(0);

  const info = useMemo(() => {
    const g = (gamma * Math.PI) / 180;
    const e = P.eccentricity(1, 1, k, g);
    const a = P.semiMajorFromState(1, 1, k);
    const kind = P.classifyConic(e);
    const eps = P.specificEnergy(1, 1, k);
    const h = Math.cos(g) * k;
    const rp = e < 1e-9 ? 1 : (h * h) / (1 + e);
    return { e, a, kind, eps, h, rp, ra: e < 1 && a > 0 ? a * (1 + e) : Infinity, T: e < 1 && a > 0 ? P.period(1, a) : Infinity };
  }, [k, gamma]);

  const draw = (c: CanvasRenderingContext2D, w: number, hgt: number, dt: number) => {
    const s = sim.current as Sim;
    const p = params.current;
    const key = `${p.k}|${p.gamma}`;
    if (s.key !== key) {
      s.key = key;
      reset(s, p.k, p.gamma);
    }
    const sys = s.sys;
    // ---- integrate (adaptive step, lands on sample times) ----
    let target = dt * p.rate * 1.1;
    let guard = 0;
    while (target > 1e-9 && guard++ < 4000) {
      const rx = sys.s[4] - sys.s[0];
      const ry = sys.s[5] - sys.s[1];
      const r = Math.hypot(rx, ry);
      let h = Math.min(target, 0.012 * Math.max(0.02, r) ** 1.5);
      const toSample = s.nextSample - s.t;
      if (toSample > 0 && toSample < h) h = toSample;
      step(sys, h, "rk4");
      s.t += h;
      target -= h;
      if (s.t >= s.nextSample - 1e-12) {
        if (s.m >= CAP) {
          s.pts.copyWithin(0, 2 * PER_WEDGE, 2 * CAP);
          s.m -= PER_WEDGE;
        }
        const x = sys.s[4] - sys.s[0];
        const y = sys.s[5] - sys.s[1];
        const vx = sys.s[6] - sys.s[2];
        const vy = sys.s[7] - sys.s[3];
        const rr = Math.hypot(x, y);
        s.pts[2 * s.m] = x;
        s.pts[2 * s.m + 1] = y;
        s.m++;
        s.nextSample += s.ds;
        const KE = 0.5 * (vx * vx + vy * vy);
        const PE = -1 / rr;
        push(s.ke, KE);
        push(s.pe, PE);
        push(s.en, KE + PE);
        push(s.hh, Math.abs(x * vy - y * vx));
        if (s.nTrail < 1400) {
          s.trail[2 * s.nTrail] = x;
          s.trail[2 * s.nTrail + 1] = y;
          s.nTrail++;
        } else {
          s.trail.copyWithin(0, 2, 2800);
          s.trail[2 * 1399] = x;
          s.trail[2 * 1399 + 1] = y;
        }
      }
    }
    const rx = sys.s[4] - sys.s[0];
    const ry = sys.s[5] - sys.s[1];
    const r = Math.hypot(rx, ry);
    if (r > 9 || r < 0.004) reset(s, p.k, p.gamma);

    // ---- layout ----
    clear(c, w, hgt);
    const topH = Math.round(hgt * 0.64);
    const e = info.e;
    const extent = e < 1 && info.a > 0 ? Math.max(1.1, info.ra) : 3.2;
    const sc = (Math.min(w, topH) * 0.46) / extent;
    const cx = w / 2;
    const cy = topH / 2;
    // wedges (equal areas in equal times)
    const complete = Math.floor((s.m - 1) / PER_WEDGE);
    if (p.wedges && complete >= 1) {
      const first = Math.max(0, complete - 3);
      for (let wI = first; wI <= complete; wI++) {
        const i0 = wI * PER_WEDGE;
        const i1 = Math.min(s.m - 1, i0 + PER_WEDGE);
        if (i1 <= i0) continue;
        c.fillStyle = wI % 2 ? "rgba(227,164,69,0.28)" : "rgba(142,182,198,0.28)";
        c.beginPath();
        c.moveTo(cx, cy);
        for (let i = i0; i <= i1; i++) c.lineTo(cx + s.pts[2 * i] * sc, cy - s.pts[2 * i + 1] * sc);
        c.closePath();
        c.fill();
      }
      s.areas = P.completedSweptAreas(s.pts, s.m, PER_WEDGE);
    }
    // trail
    c.strokeStyle = "rgba(231,226,214,0.55)";
    c.lineWidth = 1.2;
    c.beginPath();
    for (let i = 0; i < s.nTrail; i++) {
      const x = cx + s.trail[2 * i] * sc;
      const y = cy - s.trail[2 * i + 1] * sc;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    // circular-speed reference orbit
    c.strokeStyle = COL.border;
    c.setLineDash([3, 4]);
    c.beginPath();
    c.arc(cx, cy, sc, 0, 6.2832);
    c.stroke();
    c.setLineDash([]);
    dot(c, cx, cy, 6, COL.primary);
    dot(c, cx + rx * sc, cy - ry * sc, 4, COL.blue);
    label(c, `${info.kind}  e=${fmtN(e, 3)}`, 8, 16, COL.fg, "left", 12);
    label(c, "dashed = circular orbit at launch radius", 8, 30);

    // ---- live plots ----
    const ph = hgt - topH - 6;
    const pw = (w - 18) / 2;
    plotRings(c, 6, topH + 4, pw, ph, [{ r: s.pe, color: COL.blue }, { r: s.ke, color: COL.orange }, { r: s.en, color: COL.fg }], "Energy: PE blue, KE orange, E white (constant)");
    plotRings(c, 12 + pw, topH + 4, pw, ph, [{ r: s.hh, color: COL.green }], "Angular momentum |r×v| (constant)");

    const now = performance.now();
    if (now - lastText.current > 400) {
      lastText.current = now;
      setAreaText(p.wedges && s.areas[0] > 0 ? `${fmtN(s.areas[0], 4)} / ${fmtN(s.areas[1], 4)}` : "");
    }
  };

  const T = info.T;
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <CanvasStage draw={draw} playing={playing} className="h-[52vh] min-h-[320px] md:h-[62vh]" label="Orbit with swept areas and live energy plots" />
        <Note>Units: central mass GM = 1, launch radius = 1, circular speed = 1. Equal-time wedges are drawn from the focus; their areas stay equal (Kepler II). Numerical RK4 integration.</Note>
      </div>
      <div className="flex w-full flex-col gap-2 md:w-72">
        <Card title="Speed at the starting point">
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={() => { setK(1); setGamma(0); if (sim.current) sim.current.key = ""; }}>Circle</Btn>
            <Btn onClick={() => { setK(0.8); setGamma(0); if (sim.current) sim.current.key = ""; }}>Ellipse</Btn>
            <Btn onClick={() => { setK(Math.SQRT2); setGamma(0); if (sim.current) sim.current.key = ""; }}>Parabola</Btn>
            <Btn onClick={() => { setK(1.7); setGamma(0); if (sim.current) sim.current.key = ""; }}>Hyperbola</Btn>
          </div>
          <Slider label="v / v_circ" value={k} min={0.3} max={1.8} step={0.005} onChange={setK} fmt={(v) => v.toFixed(3)} />
          <Slider label="launch angle from horizontal" value={gamma} min={-60} max={60} step={1} onChange={setGamma} fmt={(v) => `${v}°`} />
          <Slider label="sim speed" value={rate} min={0.25} max={3} step={0.25} onChange={setRate} fmt={(v) => `${v}×`} />
          <div className="flex gap-2">
            <Btn onClick={() => setWedges(!wedges)}>{wedges ? "Hide areas" : "Show areas"}</Btn>
            <Btn onClick={() => { const s = sim.current; if (s) s.key = ""; }}>Restart</Btn>
          </div>
        </Card>
        <Card title="Orbit from vis-viva">
          <Stats>
            <Stat k="type" v={info.kind} hot />
            <Stat k="eccentricity" v={fmtN(info.e)} />
            <Stat k="semi-major a" v={Number.isFinite(info.a) ? fmtN(info.a) : "∞"} />
            <Stat k="period T" v={Number.isFinite(T) ? fmtN(T) : "open"} />
            <Stat k="v_escape here" v={fmtN(P.escapeSpeed(1, 1))} />
            <Stat k="energy E" v={fmtN(info.eps)} />
            <Stat k="h = r×v" v={fmtN(info.h)} />
            <Stat k="periapsis" v={fmtN(info.rp)} />
            <Stat k="areas A1 / A2" v={areaText || "—"} />
          </Stats>
          <Note>v² = GM(2/r − 1/a). At v/v_circ = √2 ≈ 1.414 the orbit is a parabola (escape).</Note>
        </Card>
        <Card title="Kepler III: T² / a³ (T in years, a in AU)">
          <div className="grid grid-cols-3 gap-x-2 font-mono text-[11px]">
            <span className="text-muted">planet</span>
            <span className="text-muted">a, T</span>
            <span className="text-muted">T²/a³</span>
            {PLANETS.map(([n, a, t]) => (
              <div key={n} className="contents">
                <span>{n}</span>
                <span>{a}, {t}</span>
                <span className="text-primary">{((t * t) / (a * a * a)).toFixed(3)}</span>
              </div>
            ))}
          </div>
          <Note>Orbital elements are rounded mean values; the ratio is 1 within rounding (the Sun's mass dominates).</Note>
        </Card>
      </div>
    </div>
  );
}
