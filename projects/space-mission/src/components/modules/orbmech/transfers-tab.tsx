import { useMemo, useRef, useState } from "react";
import * as P from "@/modules/orbmech/physics";
import { Bar, Btn, COL, CanvasStage, Card, Chips, Note, Slider, Stat, Stats, clear, dot, fmtN, label, useLatest } from "./ui";

type Mode = "hohmann" | "bielliptic" | "plane" | "oberth" | "rocket" | "assist";
const MODES: { id: Mode; label: string }[] = [
  { id: "hohmann", label: "Hohmann" },
  { id: "bielliptic", label: "Bi-elliptic" },
  { id: "plane", label: "Plane change" },
  { id: "oberth", label: "Oberth" },
  { id: "rocket", label: "Rocket eq." },
  { id: "assist", label: "Slingshot" },
];

export function TransfersTab({ playing }: { playing: boolean }) {
  const [mode, setMode] = useState<Mode>("hohmann");
  return (
    <div className="flex flex-col gap-2">
      <Chips value={mode} options={MODES} onChange={setMode} />
      {mode === "hohmann" || mode === "bielliptic" ? <TransferView bi={mode === "bielliptic"} playing={playing} /> : null}
      {mode === "plane" ? <PlaneView /> : null}
      {mode === "oberth" ? <OberthView /> : null}
      {mode === "rocket" ? <RocketView /> : null}
      {mode === "assist" ? <AssistView playing={playing} /> : null}
    </div>
  );
}

// ---------------- Hohmann / bi-elliptic ----------------
function TransferView({ bi, playing }: { bi: boolean; playing: boolean }) {
  const [sys, setSys] = useState<"leo" | "sun">("sun");
  const [R, setR] = useState(1.523679);
  const [rbX, setRbX] = useState(3);
  const rb = Math.max(R * 1.01, R * rbX);
  const tau = useRef(0);
  const p = useLatest({ R, rb, bi });
  const mu = sys === "leo" ? P.BODIES.earth.mu : P.BODIES.sun.mu;
  const r1 = sys === "leo" ? 6.678e6 : P.AU;
  const vUnit = Math.sqrt(mu / r1);
  const tUnit = Math.sqrt((r1 * r1 * r1) / mu);
  const h = P.hohmann(1, 1, R);
  const b = P.biElliptic(1, 1, R, rb);
  const sel = bi ? b : h;
  const curves = useMemo(() => {
    const n = 120;
    const a = new Float32Array(n);
    const bb = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = 1.05 + (i / (n - 1)) * 38.95;
      a[i] = P.hohmann(1, 1, r).total;
      bb[i] = P.biElliptic(1, 1, r, 1e6).total;
    }
    return { a, bb, n };
  }, []);

  const draw = (c: CanvasRenderingContext2D, w: number, hh: number, dt: number) => {
    const { R: RR, rb: RB, bi: BI } = p.current;
    clear(c, w, hh);
    const top = Math.round(hh * 0.68);
    const a1 = BI ? (1 + RB) / 2 : (1 + RR) / 2;
    const e1 = BI ? (RB - 1) / (RB + 1) : (RR - 1) / (RR + 1);
    const a2 = (RR + RB) / 2;
    const e2 = (RB - RR) / (RB + RR);
    const spanL = BI ? RB : RR;
    const spanR = RR;
    const vert = Math.max(RR, a1 * Math.sqrt(1 - e1 * e1), BI ? a2 * Math.sqrt(1 - e2 * e2) : 0);
    const sc = Math.min((0.94 * w) / (spanL + spanR), (0.46 * top) / vert);
    const cy = top / 2;
    const ox = w / 2 + ((spanL - spanR) / 2) * sc;
    // circles
    c.strokeStyle = COL.border;
    c.lineWidth = 1;
    for (const rr of [1, RR]) {
      c.beginPath();
      c.arc(ox, cy, rr * sc, 0, 6.2832);
      c.stroke();
    }
    // transfer legs
    c.lineWidth = 1.6;
    c.strokeStyle = COL.primary;
    c.beginPath();
    for (let i = 0; i <= 80; i++) {
      const nu = (i / 80) * Math.PI;
      const r = P.radiusAt(a1, e1, nu);
      const x = ox + r * Math.cos(nu) * sc;
      const y = cy - r * Math.sin(nu) * sc;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    if (BI) {
      c.strokeStyle = COL.blue;
      c.beginPath();
      for (let i = 0; i <= 80; i++) {
        const nu = Math.PI + (i / 80) * Math.PI;
        const r = P.radiusAt(a2, e2, nu);
        const x = ox + r * Math.cos(nu) * sc;
        const y = cy - r * Math.sin(nu) * sc;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }
    // craft
    const t1 = Math.PI * Math.sqrt(a1 ** 3);
    const t2 = BI ? Math.PI * Math.sqrt(a2 ** 3) : 0;
    const total = t1 + t2;
    tau.current += dt * total * 0.18;
    if (tau.current > total * 1.12) tau.current = 0;
    const t = Math.min(tau.current, total);
    let x: number;
    let y: number;
    if (t <= t1) {
      const E = P.solveKepler(t / Math.sqrt(a1 ** 3), e1);
      const nu = P.trueFromEccentric(E, e1);
      const r = P.radiusAt(a1, e1, nu);
      x = r * Math.cos(nu);
      y = r * Math.sin(nu);
    } else {
      const E = P.solveKepler(Math.PI + (t - t1) / Math.sqrt(a2 ** 3), e2);
      const nu = P.trueFromEccentric(E, e2);
      const r = P.radiusAt(a2, e2, nu);
      x = r * Math.cos(nu);
      y = r * Math.sin(nu);
    }
    dot(c, ox, cy, 5, COL.primary);
    dot(c, ox + sc, cy, 3.5, COL.fg); // burn 1
    dot(c, ox + x * sc, cy - y * sc, 4, COL.blue);
    if (BI) dot(c, ox - RB * sc, cy, 3.5, COL.fg);
    dot(c, ox + (BI ? RR : RR) * (BI ? 1 : -1) * sc, cy, 3.5, COL.fg);
    label(c, `r2/r1 = ${RR.toFixed(2)}${BI ? `, apoapsis ${RB.toFixed(1)}` : ""}`, 8, 16, COL.fg, "left", 12);
    label(c, "to scale", 8, 30);
    // chart of total dv vs ratio
    const x0 = 28;
    const y0 = top + 6;
    const cw = w - x0 - 8;
    const ch = hh - top - 22;
    c.strokeStyle = COL.border;
    c.strokeRect(x0 + 0.5, y0 + 0.5, cw, ch);
    const px = (r: number) => x0 + ((r - 1) / 39) * cw;
    const py = (v: number) => y0 + ch - (v / 0.9) * ch;
    for (const [col, arr] of [[COL.primary, curves.a], [COL.blue, curves.bb]] as const) {
      c.strokeStyle = col;
      c.lineWidth = 1.5;
      c.beginPath();
      for (let i = 0; i < curves.n; i++) {
        const r = 1.05 + (i / (curves.n - 1)) * 38.95;
        if (i === 0) c.moveTo(px(r), py(arr[i]));
        else c.lineTo(px(r), py(arr[i]));
      }
      c.stroke();
    }
    c.setLineDash([2, 3]);
    c.strokeStyle = COL.muted;
    for (const v of [11.94, 15.58]) {
      c.beginPath();
      c.moveTo(px(v), y0);
      c.lineTo(px(v), y0 + ch);
      c.stroke();
    }
    c.setLineDash([]);
    label(c, "11.94", px(11.94) - 2, y0 + ch + 12, COL.muted, "right", 10);
    label(c, "15.58", px(15.58) + 2, y0 + ch + 12, COL.muted, "left", 10);
    label(c, "Δv/v₁: Hohmann (amber), bi-elliptic with apoapsis → ∞ (blue)", x0 + 4, y0 + 12, COL.muted, "left", 10);
    dot(c, px(Math.min(40, RR)), py(h.total), 3.5, COL.fg);
  };
  const km = (v: number) => (sys === "leo" ? (v * vUnit) / 1000 : (v * vUnit) / 1000);
  const timeTxt = (t: number) => (sys === "leo" ? `${fmtN((t * tUnit) / 3600, 2)} h` : `${fmtN((t * tUnit) / 86400, 0)} d`);
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <CanvasStage draw={draw} playing={playing} className="h-[50vh] min-h-[320px] md:h-[60vh]" label="Transfer orbit animation and delta-v chart" />
        <Note>Coplanar circular orbits, impulsive burns, two-body. The chart shows why a bi-elliptic transfer only pays off for very large radius ratios.</Note>
      </div>
      <div className="flex w-full flex-col gap-2 md:w-72">
        <Card title={bi ? "Bi-elliptic transfer" : "Hohmann transfer"}>
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={() => { setSys("sun"); setR(1.523679); }}>Earth → Mars</Btn>
            <Btn onClick={() => { setSys("leo"); setR(42164 / 6678); }}>LEO → GEO</Btn>
          </div>
          <Slider label="r₂ / r₁" value={R} min={1.05} max={40} step={0.01} onChange={setR} fmt={(v) => v.toFixed(2)} />
          {bi ? <Slider label="apoapsis / r₂" value={rbX} min={1.05} max={30} step={0.05} onChange={setRbX} fmt={(v) => v.toFixed(2)} /> : null}
          <Stats>
            <Stat k="Δv₁" v={`${fmtN(km(sel.dv1), 2)} km/s`} />
            <Stat k="Δv₂" v={`${fmtN(km(sel.dv2), 2)} km/s`} />
            {bi ? <Stat k="Δv₃" v={`${fmtN(km(sel.dv3 ?? 0), 2)} km/s`} /> : null}
            <Stat k="total" v={`${fmtN(km(sel.total), 2)} km/s`} hot />
            <Stat k="flight time" v={timeTxt(sel.time)} />
            {!bi ? <Stat k="lead angle" v={`${fmtN((P.hohmannLeadAngle(1, R) * 180) / Math.PI, 1)}°`} /> : null}
            {bi ? <Stat k="vs Hohmann" v={`${sel.total < h.total ? "−" : "+"}${fmtN((Math.abs(sel.total - h.total) / h.total) * 100, 1)}%`} hot /> : null}
          </Stats>
          <Note>{sys === "leo" ? "Earth, 300 km low orbit (r₁ = 6678 km) to geostationary radius." : "Sun, Earth's orbit to Mars (circular approximation: real Mars e = 0.093)."} Lead angle = how far ahead the target must be at departure.</Note>
        </Card>
      </div>
    </div>
  );
}

// ---------------- Plane change ----------------
function PlaneView() {
  const [deg, setDeg] = useState(28.5);
  const di = (deg * Math.PI) / 180;
  const vLeo = Math.sqrt(P.BODIES.earth.mu / 6.678e6);
  const vGeo = Math.sqrt(P.BODIES.earth.mu / 4.2164e7);
  const vApo = P.visViva(P.BODIES.earth.mu, 4.2164e7, (6.678e6 + 4.2164e7) / 2);
  const sep = Math.abs(vGeo - vApo) + P.planeChange(vApo, di);
  const comb = P.combinedBurn(vApo, vGeo, di);
  const max = P.planeChange(vLeo, Math.PI / 2);
  return (
    <Card title="Plane change cost = 2 v sin(Δi / 2)">
      <Slider label="inclination change Δi" value={deg} min={0} max={90} step={0.5} onChange={setDeg} fmt={(v) => `${v}°`} />
      <Bar label={`At LEO speed (${fmtN(vLeo / 1000, 2)} km/s)`} value={P.planeChange(vLeo, di)} max={max} text={`${fmtN(P.planeChange(vLeo, di) / 1000, 2)} km/s`} />
      <Bar label={`At geostationary speed (${fmtN(vGeo / 1000, 2)} km/s)`} value={P.planeChange(vGeo, di)} max={max} text={`${fmtN(P.planeChange(vGeo, di) / 1000, 2)} km/s`} color={COL.blue} />
      <Bar label={`At transfer-orbit apoapsis (${fmtN(vApo / 1000, 2)} km/s)`} value={P.planeChange(vApo, di)} max={max} text={`${fmtN(P.planeChange(vApo, di) / 1000, 2)} km/s`} color={COL.green} />
      <Note>Same angle, very different cost: tilt the orbit where you are slowest.</Note>
      <h4 className="text-xs font-medium">Arriving at GEO from a geostationary transfer orbit</h4>
      <Bar label="Change plane, then circularise (separate)" value={sep} max={Math.max(sep, comb) * 1.05} text={`${fmtN(sep / 1000, 2)} km/s`} />
      <Bar label="One combined burn" value={comb} max={Math.max(sep, comb) * 1.05} text={`${fmtN(comb / 1000, 2)} km/s`} color={COL.green} />
      <Note>Combined burn: Δv = √(v₁² + v₂² − 2 v₁ v₂ cos Δi). Launch from Cape Canaveral is at 28.5° latitude, so a GEO satellite needs this change.</Note>
    </Card>
  );
}

// ---------------- Oberth ----------------
function OberthView() {
  const [rp, setRp] = useState(1.5);
  const [dv, setDv] = useState(1000);
  const J = P.BODIES.jupiter;
  const far = J.r * 200;
  const rpm = J.r * rp;
  const vNear = P.escapeSpeed(J.mu, rpm);
  const vFar = P.escapeSpeed(J.mu, far);
  const infNear = P.vInfAfterBurn(J.mu, rpm, vNear, dv);
  const infFar = P.vInfAfterBurn(J.mu, far, vFar, dv);
  return (
    <Card title="Oberth effect at Jupiter">
      <Slider label="periapsis radius (Jupiter radii)" value={rp} min={1.05} max={30} step={0.05} onChange={setRp} fmt={(v) => v.toFixed(2)} />
      <Slider label="burn Δv" value={dv} min={100} max={3000} step={50} onChange={setDv} fmt={(v) => `${v} m/s`} />
      <Stats>
        <Stat k="speed at periapsis" v={`${fmtN(vNear / 1000, 1)} km/s`} />
        <Stat k="energy gained" v={`${fmtN(P.oberthEnergyGain(vNear, dv) / 1e6, 2)} MJ/kg`} />
        <Stat k="speed at 200 R_J" v={`${fmtN(vFar / 1000, 2)} km/s`} />
        <Stat k="energy gained there" v={`${fmtN(P.oberthEnergyGain(vFar, dv) / 1e6, 3)} MJ/kg`} />
      </Stats>
      <Bar label="Hyperbolic excess speed after the burn: at periapsis" value={infNear} max={Math.max(infNear, infFar) * 1.05} text={`${fmtN(infNear / 1000, 2)} km/s`} />
      <Bar label="…same burn far from Jupiter (200 R_J)" value={infFar} max={Math.max(infNear, infFar) * 1.05} text={`${fmtN(infFar / 1000, 2)} km/s`} color={COL.blue} />
      <Note>Starting from a parabolic approach (speed = escape speed) in both cases. Energy gain per unit mass ≈ v·Δv + Δv²/2, so the same propellant buys much more when v is high. Not free energy: the exhaust carries away the rest.</Note>
    </Card>
  );
}

// ---------------- Rocket equation ----------------
type St = { wet: number; frac: number; isp: number };
function RocketView() {
  const [n, setN] = useState(2);
  const [payload, setPayload] = useState(3);
  const [st, setSt] = useState<St[]>([
    { wet: 420, frac: 0.92, isp: 300 },
    { wet: 100, frac: 0.9, isp: 350 },
    { wet: 20, frac: 0.88, isp: 450 },
  ]);
  const [target, setTarget] = useState<"leo" | "mars">("leo");
  const stages = st.slice(0, n).map((s) => ({ dry: s.wet * (1 - s.frac), prop: s.wet * s.frac, isp: s.isp }));
  const r = P.stagingDv(stages, payload);
  const goal = target === "leo" ? 9400 : 13000;
  const single = P.stagingDv([{ dry: st[0].wet * (1 - st[0].frac) + st.slice(1, n).reduce((a, s) => a + s.wet * (1 - s.frac), 0), prop: st.slice(0, n).reduce((a, s) => a + s.wet * s.frac, 0), isp: st[0].isp }], payload);
  const upd = (i: number, k: keyof St, v: number) => setSt(st.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  return (
    <Card title="Tsiolkovsky rocket equation and staging">
      <div className="flex flex-wrap gap-1.5">
        {[1, 2, 3].map((k) => (
          <Btn key={k} primary={n === k} onClick={() => setN(k)}>{k} stage{k > 1 ? "s" : ""}</Btn>
        ))}
        <Btn primary={target === "leo"} onClick={() => setTarget("leo")}>Goal: LEO</Btn>
        <Btn primary={target === "mars"} onClick={() => setTarget("mars")}>Goal: Mars</Btn>
      </div>
      <Slider label="payload" value={payload} min={0.5} max={50} step={0.5} onChange={setPayload} fmt={(v) => `${v} t`} />
      {st.slice(0, n).map((s, i) => (
        <div key={i} className="grid grid-cols-1 gap-1 rounded-lg border border-border p-2 sm:grid-cols-3">
          <Slider label={`Stage ${i + 1} mass`} value={s.wet} min={5} max={800} step={5} onChange={(v) => upd(i, "wet", v)} fmt={(v) => `${v} t`} />
          <Slider label="propellant share" value={s.frac} min={0.7} max={0.96} step={0.01} onChange={(v) => upd(i, "frac", v)} fmt={(v) => `${Math.round(v * 100)}%`} />
          <Slider label="Isp" value={s.isp} min={200} max={460} step={5} onChange={(v) => upd(i, "isp", v)} fmt={(v) => `${v} s`} />
        </div>
      ))}
      <Stats>
        {r.perStage.map((d, i) => <Stat key={i} k={`stage ${i + 1} Δv`} v={`${fmtN(d / 1000, 2)} km/s`} />)}
        <Stat k="total Δv" v={`${fmtN(r.total / 1000, 2)} km/s`} hot />
        <Stat k="liftoff mass" v={`${fmtN(r.m0, 0)} t`} />
        <Stat k="payload share" v={`${fmtN((payload / r.m0) * 100, 2)}%`} />
        {n > 1 ? <Stat k="same mass, one stage" v={`${fmtN(single.total / 1000, 2)} km/s`} /> : null}
      </Stats>
      <Bar label={`Needed: ${target === "leo" ? "LEO ≈ 9.4 km/s" : "Mars departure from the ground ≈ 13 km/s"}`} value={r.total} max={goal * 1.2} text={r.total >= goal ? "enough" : `${fmtN(((goal - r.total) / 1000), 2)} km/s short`} color={r.total >= goal ? COL.green : COL.clay} />
      <Note>Typical round numbers including gravity and drag losses; real vehicles differ. Specific impulse of chemical rockets spans about 250 to 460 s.</Note>
    </Card>
  );
}

// ---------------- Gravity assist ----------------
function AssistView({ playing }: { playing: boolean }) {
  const [rp, setRp] = useState(3);
  const [vs, setVs] = useState(9);
  const [lead, setLead] = useState(true);
  const J = P.BODIES.jupiter;
  const vJ = 13.06;
  const vp: [number, number] = [0, vJ];
  const vsv: [number, number] = [-vs, 0];
  const vinf = Math.hypot(vsv[0] - vp[0], vsv[1] - vp[1]) * 1000;
  const delta = P.flybyTurnAngle(J.mu, rp * J.r, vinf);
  const out = P.gravityAssist(vsv, vp, delta, lead ? 1 : -1);
  const speed0 = Math.hypot(vsv[0], vsv[1]);
  const speed1 = Math.hypot(out[0], out[1]);
  const L = useLatest({ vp, vsv, out });
  const draw = (c: CanvasRenderingContext2D, w: number, h: number) => {
    clear(c, w, h);
    const { vp: a, vsv: b, out: o } = L.current;
    const sc = Math.min(w, h) / 70;
    const cx = w / 2 + 6 * sc;
    const cy = h * 0.62;
    const arrow = (x0: number, y0: number, vx: number, vy: number, col: string, txt: string) => {
      c.strokeStyle = col;
      c.fillStyle = col;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x0 + vx * sc, y0 - vy * sc);
      c.stroke();
      const ang = Math.atan2(-vy, vx);
      c.beginPath();
      c.moveTo(x0 + vx * sc, y0 - vy * sc);
      c.lineTo(x0 + vx * sc - 8 * Math.cos(ang - 0.4), y0 - vy * sc - 8 * Math.sin(ang - 0.4));
      c.lineTo(x0 + vx * sc - 8 * Math.cos(ang + 0.4), y0 - vy * sc - 8 * Math.sin(ang + 0.4));
      c.fill();
      label(c, txt, x0 + vx * sc + 4, y0 - vy * sc - 4, col, "left", 11);
    };
    dot(c, cx, cy, 8, COL.orange);
    label(c, "Jupiter (Sun frame)", cx + 12, cy + 4, COL.muted);
    arrow(cx, cy, a[0], a[1], COL.orange, `planet ${fmtN(Math.hypot(a[0], a[1]), 1)} km/s`);
    arrow(cx, cy, b[0], b[1], COL.blue, `in ${fmtN(Math.hypot(b[0], b[1]), 1)}`);
    arrow(cx, cy, o[0], o[1], COL.primary, `out ${fmtN(Math.hypot(o[0], o[1]), 1)}`);
    label(c, "Heliocentric velocity vectors before (blue) and after (amber) the flyby", 8, 16, COL.fg);
  };
  return (
    <div className="flex flex-col gap-2 md:flex-row">
      <div className="min-w-0 flex-1">
        <CanvasStage draw={draw} playing={playing} className="h-[40vh] min-h-[260px]" label="Gravity assist velocity vectors" />
      </div>
      <Card title="Jupiter flyby">
        <Slider label="periapsis (Jupiter radii)" value={rp} min={1.1} max={30} step={0.1} onChange={setRp} fmt={(v) => v.toFixed(1)} />
        <Slider label="spacecraft speed (Sun frame, inbound)" value={vs} min={2} max={20} step={0.5} onChange={setVs} fmt={(v) => `${v} km/s`} />
        <div className="flex flex-wrap gap-1.5">
          <Btn primary={lead} onClick={() => setLead(true)}>Pass behind</Btn>
          <Btn primary={!lead} onClick={() => setLead(false)}>Pass ahead</Btn>
        </div>
        <Stats>
          <Stat k="v_inf (planet frame)" v={`${fmtN(vinf / 1000, 1)} km/s`} />
          <Stat k="turn angle" v={`${fmtN((delta * 180) / Math.PI, 1)}°`} />
          <Stat k="speed before" v={`${fmtN(speed0, 1)} km/s`} />
          <Stat k="speed after" v={`${fmtN(speed1, 1)} km/s`} hot />
        </Stats>
        <Note>In the planet's frame the speed is unchanged, only the direction rotates by the turn angle; in the Sun's frame the speed changes. Planar, point-mass, Jupiter on a circular orbit at 13.06 km/s. Jupiter loses a negligible amount of momentum.</Note>
      </Card>
    </div>
  );
}
