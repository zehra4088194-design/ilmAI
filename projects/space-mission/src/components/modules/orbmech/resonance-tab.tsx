import { useMemo, useRef, useState } from "react";
import * as P from "@/modules/orbmech/physics";
import { Btn, COL, CanvasStage, Card, Chips, Note, Slider, Stat, Stats, clear, clearRing, dot, fmtN, label, plotRings, push, ring, useLatest } from "./ui";

type Mode = "laplace" | "kirkwood" | "pluto" | "saturn";
export function ResonanceTab({ playing }: { playing: boolean }) {
  const [mode, setMode] = useState<Mode>("laplace");
  return (
    <div className="flex flex-col gap-2">
      <Chips value={mode} options={[{ id: "laplace", label: "Laplace (Io–Europa–Ganymede)" }, { id: "kirkwood", label: "Kirkwood gaps" }, { id: "pluto", label: "Neptune–Pluto 3:2" }, { id: "saturn", label: "Saturn ring gaps" }]} onChange={setMode} />
      {mode === "laplace" ? <Laplace playing={playing} /> : null}
      {mode === "kirkwood" ? <Kirkwood playing={playing} /> : null}
      {mode === "pluto" ? <PlutoView playing={playing} /> : null}
      {mode === "saturn" ? <SaturnView playing={playing} /> : null}
    </div>
  );
}

// ---------------- Laplace ----------------
function Laplace({ playing }: { playing: boolean }) {
  const [broken, setBroken] = useState(false);
  const [rate, setRate] = useState(1);
  const [txt, setTxt] = useState("");
  const p = useLatest({ broken, rate });
  const st = useRef({ t: 0, phi: ring(400), triples: 0, was: false, last: 0, key: "" });
  const G = P.GALILEAN;
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    const q = p.current;
    if (s.key !== String(q.broken)) {
      s.key = String(q.broken);
      s.t = 0;
      s.triples = 0;
      s.was = false;
      clearRing(s.phi);
    }
    const n = G.map((g, i) => (2 * Math.PI) / (g.periodDays * (q.broken && i === 2 ? 1.08 : 1)));
    // initial longitudes: Io = Europa = 0, Ganymede = 90 deg => phi_L = 180 deg
    const lam0 = [0, 0, Math.PI / 2, 2.2];
    const days = dt * 3 * q.rate; // 3 days per second
    if (dt > 0) {
      // sample every 0.1 day so the triple-conjunction test never skips
      const steps = Math.max(1, Math.ceil(days / 0.1));
      for (let i = 0; i < steps; i++) {
        s.t += days / steps;
        const l1 = lam0[0] + n[0] * s.t, l2 = lam0[1] + n[1] * s.t, l3 = lam0[2] + n[2] * s.t;
        const d12 = Math.abs(Math.atan2(Math.sin(l1 - l2), Math.cos(l1 - l2)));
        const d23 = Math.abs(Math.atan2(Math.sin(l2 - l3), Math.cos(l2 - l3)));
        const triple = d12 < 0.17 && d23 < 0.17;
        if (triple && !s.was) s.triples++;
        s.was = triple;
      }
      const phi = (((lam0[0] + n[0] * s.t) - 3 * (lam0[1] + n[1] * s.t) + 2 * (lam0[2] + n[2] * s.t)) * 180) / Math.PI;
      push(s.phi, ((phi % 360) + 360) % 360);
    }
    clear(c, w, h);
    const top = Math.round(h * 0.68);
    const cx = w / 2;
    const cy = top / 2;
    const R = Math.min(w, top) * 0.45;
    dot(c, cx, cy, 7, COL.orange);
    const cols = [COL.primary, COL.blue, COL.fg, COL.muted];
    G.forEach((g, i) => {
      const r = R * (0.25 + 0.75 * Math.pow(g.a / G[3].a, 0.6));
      c.strokeStyle = COL.border;
      c.beginPath();
      c.arc(cx, cy, r, 0, 6.2832);
      c.stroke();
      const lam = lam0[i] + (i < 3 ? n[i] : (2 * Math.PI) / g.periodDays) * s.t;
      dot(c, cx + r * Math.cos(lam), cy - r * Math.sin(lam), 4, cols[i]);
      label(c, g.name, cx + r * Math.cos(lam) + 6, cy - r * Math.sin(lam), cols[i]);
    });
    label(c, `day ${s.t.toFixed(0)}    triple conjunctions: ${s.triples}`, 8, 16, COL.fg, "left", 12);
    plotRings(c, 4, top + 4, w - 8, h - top - 8, [{ r: s.phi, color: COL.primary }], "φ_L = λ_Io − 3 λ_Eur + 2 λ_Gan (degrees, 0–360)", 0, 360);
    const now = performance.now();
    if (now - s.last > 400) {
      s.last = now;
      const nn = P.laplaceCombo(360 / G[0].periodDays, 360 / G[1].periodDays, 360 / G[2].periodDays);
      setTxt(q.broken ? "n₁−3n₂+2n₃ ≠ 0: φ_L circulates" : `n₁−3n₂+2n₃ = ${nn.toExponential(1)} °/day ≈ 0`);
    }
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[52vh] min-h-[330px] md:h-[62vh]" label="Io, Europa, Ganymede and Callisto orbiting Jupiter" />
        <Note>Real orbital periods (1.769, 3.551, 7.155, 16.689 days); radii compressed for display; 3 days per second. With the real periods the three moons never line up on the same side: φ_L stays at 180°. Callisto is not in the chain.</Note>
      </div>
      <Card title="Laplace resonance">
        <Btn primary={broken} onClick={() => setBroken(!broken)}>{broken ? "Restore resonance" : "Detune Ganymede by +8%"}</Btn>
        <Slider label="sim speed" value={rate} min={0.25} max={4} step={0.25} onChange={setRate} fmt={(v) => `${v}×`} />
        <Stats>
          <Stat k="Europa/Io period" v={fmtN(G[1].periodDays / G[0].periodDays, 3)} />
          <Stat k="Ganymede/Europa" v={fmtN(G[2].periodDays / G[1].periodDays, 3)} />
        </Stats>
        <Note>{txt}</Note>
      </Card>
    </div>
  );
}

// ---------------- Kirkwood gaps + rotating-frame figure ----------------
const RES = [
  { label: "4:1", p: 4, q: 1 },
  { label: "3:1", p: 3, q: 1 },
  { label: "5:2", p: 5, q: 2 },
  { label: "7:3", p: 7, q: 3 },
  { label: "2:1", p: 2, q: 1 },
  { label: "3:2 (Hildas)", p: 3, q: 2 },
];
function Kirkwood({ playing }: { playing: boolean }) {
  const [ri, setRi] = useState(1);
  const [ecc, setEcc] = useState(0.3);
  const [off, setOff] = useState(0);
  const [varpi, setVarpi] = useState(0);
  const r = RES[ri];
  const aJ = 5.2026;
  const aRes = P.resonanceA(aJ, r.p, r.q);
  const a = aRes * (1 + off / 100);
  const L = useLatest({ r, ecc, a, aJ, varpi });
  const draw = (c: CanvasRenderingContext2D, w: number, h: number) => {
    const { r: rr, ecc: e, a: aa, aJ: aj, varpi: vp } = L.current;
    clear(c, w, h);
    const top = Math.round(h * 0.76);
    // frame rotating with Jupiter (fixed at angle 0)
    const sc = (Math.min(w, top) * 0.44) / Math.max(aa * (1 + e), aj * 1.1);
    const cx = w / 2;
    const cy = top / 2;
    const nA = (2 * Math.PI) / Math.pow(aa, 1.5);
    const nJ = (2 * Math.PI) / Math.pow(aj, 1.5);
    const span = (2 * Math.PI * rr.q) / nJ; // q Jupiter periods = p asteroid periods at exact resonance
    const N = 700;
    const w0 = (vp * Math.PI) / 180;
    c.strokeStyle = "rgba(142,182,198,0.65)";
    c.lineWidth = 1;
    c.beginPath();
    let prev = 0;
    const conjunctions: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * span;
      const E = P.solveKepler(nA * t, e);
      const nu = P.trueFromEccentric(E, e);
      const rad = P.radiusAt(aa, e, nu);
      const th = w0 + nu - nJ * t;
      const x = cx + rad * Math.cos(th) * sc;
      const y = cy - rad * Math.sin(th) * sc;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
      // conjunction markers: true longitude equals Jupiter's
      const d = Math.atan2(Math.sin(w0 + nu - nJ * t), Math.cos(w0 + nu - nJ * t));
      if (i > 0 && prev * d < 0 && Math.abs(d) < 1) conjunctions.push([x, y]);
      prev = d;
    }
    c.stroke();
    c.strokeStyle = COL.border;
    c.beginPath();
    c.arc(cx, cy, aj * sc, 0, 6.2832);
    c.stroke();
    for (const [x, y] of conjunctions) dot(c, x, y, 3.5, COL.primary);
    dot(c, cx, cy, 5, COL.primary);
    dot(c, cx + aj * sc, cy, 5, COL.orange);
    label(c, "Jupiter", cx + aj * sc + 7, cy + 4, COL.orange);
    label(c, `Asteroid path in Jupiter's rotating frame, ${rr.p}:${rr.q}. Amber dots = conjunctions with Jupiter.`, 8, 16, COL.fg);
    // a-axis strip with resonances
    const y0 = top + 18;
    const x0 = 24;
    const x1 = w - 12;
    const ax = (v: number) => x0 + ((v - 1.8) / (5.4 - 1.8)) * (x1 - x0);
    c.strokeStyle = COL.muted;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y0);
    c.stroke();
    for (const v of [2, 3, 4, 5]) label(c, `${v} AU`, ax(v), y0 + 24, COL.muted, "center", 10);
    RES.forEach((q, i) => {
      const v = P.resonanceA(aj, q.p, q.q);
      c.strokeStyle = i === ri ? COL.primary : q.p === 3 && q.q === 2 ? COL.green : COL.clay;
      c.lineWidth = i === ri ? 3 : 1.5;
      c.beginPath();
      c.moveTo(ax(v), y0 - 14);
      c.lineTo(ax(v), y0 + 4);
      c.stroke();
      label(c, `${q.label.split(" ")[0]}`, ax(v), y0 - 18 - (i % 2) * 9, c.strokeStyle as string, "center", 10);
    });
    c.strokeStyle = COL.orange;
    c.beginPath();
    c.moveTo(ax(aj), y0 - 14);
    c.lineTo(ax(aj), y0 + 4);
    c.stroke();
    label(c, "1:1 Trojans", ax(aj), y0 - 18, COL.orange, "center", 10);
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[56vh] min-h-[360px] md:h-[64vh]" label="Resonant asteroid orbit in the rotating frame and Kirkwood gap positions" />
        <Note>Geometry of a Kepler orbit (no perturbations). At exact resonance the path closes and conjunctions repeat at the same places, so Jupiter's tug always lands in the same spots and builds up. Gap positions follow from Kepler's third law: a = a_J (q/p)^(2/3). Real gaps in the main belt: 3:1 (2.50 AU), 5:2 (2.82), 7:3 (2.95), 2:1 (3.27); at 3:2 Hildas cluster instead.</Note>
      </div>
      <Card title="Resonance with Jupiter">
        <div className="flex flex-wrap gap-1.5">
          {RES.map((q, i) => <Btn key={q.label} primary={i === ri} onClick={() => setRi(i)}>{q.label}</Btn>)}
        </div>
        <Slider label="eccentricity" value={ecc} min={0} max={0.6} step={0.01} onChange={setEcc} fmt={(v) => v.toFixed(2)} />
        <Slider label="perihelion direction" value={varpi} min={0} max={360} step={5} onChange={setVarpi} fmt={(v) => `${v}°`} />
        <Slider label="detune semi-major axis" value={off} min={-3} max={3} step={0.1} onChange={setOff} fmt={(v) => `${v.toFixed(1)}%`} />
        <Stats>
          <Stat k="resonant a" v={`${fmtN(aRes, 3)} AU`} hot />
          <Stat k="period ratio T_J/T_ast" v={fmtN(Math.pow(aJ / a, 1.5), 3)} />
        </Stats>
        <Note>Detune a and the closed figure unwinds: conjunctions drift around the orbit instead of repeating.</Note>
      </Card>
    </div>
  );
}

// ---------------- Neptune-Pluto ----------------
function PlutoView({ playing }: { playing: boolean }) {
  const [phi0, setPhi0] = useState(180);
  const [rate, setRate] = useState(1);
  const [txt, setTxt] = useState("");
  const minSep = useMemo(() => P.minPlutoNeptuneSeparation((phi0 * Math.PI) / 180), [phi0]);
  const p = useLatest({ phi0, rate });
  const st = useRef({ t: 0, last: 0 });
  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = st.current;
    const q = p.current;
    s.t += dt * 30 * q.rate;
    clear(c, w, h);
    const sc = (Math.min(w, h) * 0.46) / 50;
    const cx = w / 2 + 6 * sc;
    const cy = h / 2;
    const now = P.plutoNeptune(s.t, (q.phi0 * Math.PI) / 180);
    c.strokeStyle = COL.border;
    c.beginPath();
    c.arc(cx, cy, P.NEPTUNE.a * sc, 0, 6.2832);
    c.stroke();
    c.strokeStyle = "rgba(231,226,214,0.4)";
    c.beginPath();
    for (let i = 0; i <= 120; i++) {
      const nu = (i / 120) * 6.2832;
      const r = P.radiusAt(P.PLUTO.a, P.PLUTO.e, nu);
      const x = cx + r * Math.cos(nu) * sc;
      const y = cy - r * Math.sin(nu) * sc;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    dot(c, cx, cy, 5, COL.primary);
    dot(c, cx + now.nep[0] * sc, cy - now.nep[1] * sc, 5, COL.blue);
    dot(c, cx + now.plu[0] * sc, cy - now.plu[1] * sc, 4, COL.fg);
    c.strokeStyle = COL.clay;
    c.beginPath();
    c.moveTo(cx + now.nep[0] * sc, cy - now.nep[1] * sc);
    c.lineTo(cx + now.plu[0] * sc, cy - now.plu[1] * sc);
    c.stroke();
    label(c, "Neptune (blue) and Pluto (white), seen from above", 8, 16, COL.fg);
    const t = performance.now();
    if (t - s.last > 300) {
      s.last = t;
      setTxt(`${fmtN(Math.hypot(now.nep[0] - now.plu[0], now.nep[1] - now.plu[1]), 1)} AU`);
    }
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[52vh] min-h-[330px] md:h-[62vh]" label="Neptune and Pluto orbits" />
        <Note>Mean Keplerian orbits (Pluto a = 39.4 AU set to the exact 3:2 value, e = 0.249; 30 years per second). Pluto's orbit crosses inside Neptune's, but with the resonant angle at 180° the two are never close. Pluto's orbit is also tilted 17°, which this flat view ignores (it helps keep them apart).</Note>
      </div>
      <Card title="3:2 resonance">
        <Slider label="resonant angle φ = 3λ_P − 2λ_N − ϖ" value={phi0} min={0} max={360} step={5} onChange={setPhi0} fmt={(v) => `${v}°`} />
        <Slider label="sim speed" value={rate} min={0.25} max={4} step={0.25} onChange={setRate} fmt={(v) => `${v}×`} />
        <Stats>
          <Stat k="separation now" v={txt || "—"} />
          <Stat k="closest approach" v={`${fmtN(minSep, 1)} AU`} hot />
        </Stats>
        <Note>Move φ away from 180° and, in this flat model, the bodies can pass close. The real system has φ librating about 180° with amplitude near 80° over about 20,000 years; Mission 3 breaks that libration.</Note>
      </Card>
    </div>
  );
}

// ---------------- Saturn rings ----------------
function SaturnView({ playing }: { playing: boolean }) {
  const aM = 185520;
  const lines = [
    { label: "Mimas 2:1", a: P.resonanceA(aM, 2, 1), col: COL.primary },
    { label: "Mimas 5:3", a: P.resonanceA(aM, 5, 3), col: COL.blue },
    { label: "Mimas 3:1", a: P.resonanceA(aM, 3, 1), col: COL.green },
  ];
  const draw = (c: CanvasRenderingContext2D, w: number, h: number) => {
    clear(c, w, h);
    const x0 = 14;
    const x1 = w - 14;
    const ax = (v: number) => x0 + ((v - 60000) / (140000 - 60000)) * (x1 - x0);
    const y = h * 0.4;
    const bands: [string, number, number, string][] = [
      ["C ring", 74658, 92000, "#6a625a"],
      ["B ring", 92000, 117580, "#d9c9a4"],
      ["Cassini Division", 117580, 122170, "#1b1f25"],
      ["A ring", 122170, 136775, "#bfae88"],
    ];
    for (const [n, a, b, col] of bands) {
      c.fillStyle = col;
      c.fillRect(ax(a), y - 24, ax(b) - ax(a), 48);
      label(c, n, (ax(a) + ax(b)) / 2, y + 42, COL.muted, "center", 10);
    }
    c.fillStyle = COL.bg;
    c.fillRect(ax(133500), y - 24, Math.max(1.5, ax(133700) - ax(133500)), 48);
    label(c, "Encke", ax(133600), y - 30, COL.muted, "center", 10);
    lines.forEach((l, i) => {
      c.strokeStyle = l.col;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(ax(l.a), y - 40);
      c.lineTo(ax(l.a), y + 28);
      c.stroke();
      label(c, `${l.label} ${(l.a / 1000).toFixed(1)}k km`, ax(l.a), y + 62 + i * 14, l.col, "center", 10);
    });
    label(c, "Distance from Saturn's centre: 60,000 to 140,000 km", 8, 16, COL.fg);
  };
  return (
    <Card title="Saturn's ring structure and Mimas resonances">
      <CanvasStage draw={draw} playing={playing} className="h-[34vh] min-h-[240px]" label="Saturn ring radial profile with resonance lines" />
      <Note>A ring particle at the Mimas 2:1 resonance completes two orbits per Mimas orbit: a = a_Mimas (1/2)^(2/3) = {fmtN(lines[0].a, 0)} km, right at the inner edge of the Cassini Division (about 117,580 km). Ring boundaries are rounded values (approx.). The 5:3 resonance drives a bending wave in the A ring; the Encke gap is cleared by the moon Pan, not by a resonance.</Note>
    </Card>
  );
}
