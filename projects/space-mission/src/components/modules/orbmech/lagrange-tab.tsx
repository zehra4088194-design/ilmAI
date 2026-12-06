import { useEffect, useMemo, useRef, useState } from "react";
import * as P from "@/modules/orbmech/physics";
import * as C from "@/modules/orbmech/cr3bp";
import { Btn, COL, CanvasStage, Card, Chips, Note, Slider, Stat, Stats, clear, dot, fmtN, label, useLatest } from "./ui";

type Mode = "map" | "roche" | "trojan" | "lyap";
const MODES: { id: Mode; label: string }[] = [
  { id: "map", label: "Stability map" },
  { id: "roche", label: "Roche lobes" },
  { id: "trojan", label: "Trojans" },
  { id: "lyap", label: "Lyapunov / halo" },
];
const PRESETS: { label: string; mu: number }[] = [
  { label: "Earth–Moon", mu: 0.01215058560962404 },
  { label: "Sun–Jupiter", mu: 9.5e-4 },
  { label: "Sun–Earth (to scale)", mu: 3.00348e-6 },
  { label: "Pluto–Charon", mu: 0.1085 },
  { label: "Equal pair", mu: 0.5 },
];
const NP = 80;
const TRAIL = 700;

type Sim = {
  probe: C.CR;
  alive: boolean;
  trail: Float32Array;
  nTrail: number;
  parts: Float64Array;
  nParts: number;
  tmp: C.CR;
  shade: HTMLCanvasElement | null;
  shadeKey: string;
  key: string;
  t: number;
  spawnT: number;
  lyap: { vy: number; period: number } | null;
  holdUntil: number;
};

function rand(seed: number): number {
  const x = Math.sin(seed * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function LagrangeTab({ playing }: { playing: boolean }) {
  const [mode, setMode] = useState<Mode>("map");
  const [mu, setMu] = useState(0.01215058560962404);
  const [zoom, setZoom] = useState(1);
  const [rate, setRate] = useState(1);
  const [lpoint, setLpoint] = useState<"L1" | "L2">("L2");
  const [amp, setAmp] = useState(0.02);
  const [overflow, setOverflow] = useState(true);
  const [stable, setStable] = useState("");
  const [lyapInfo, setLyapInfo] = useState("");
  const params = useLatest({ mode, mu, zoom, rate, overflow, lpoint, amp });
  const sim = useRef<Sim | null>(null);
  if (!sim.current) {
    sim.current = {
      probe: { x: 0, y: 0, vx: 0, vy: 0 }, alive: false, trail: new Float32Array(2 * TRAIL), nTrail: 0,
      parts: new Float64Array(4 * NP), nParts: 0, tmp: { x: 0, y: 0, vx: 0, vy: 0 }, shade: null, shadeKey: "", key: "", t: 0, spawnT: 0, lyap: null, holdUntil: 0,
    };
  }
  const eq = useMemo(() => C.equilibria(mu), [mu]);
  const pendingDrop = useRef<"L1" | "L2" | "L3" | "L4" | "L5" | null>(null);

  // Lyapunov orbit (debounced: shooting takes ~0.3 s)
  useEffect(() => {
    if (mode !== "lyap") return;
    const current = sim.current as Sim;
    current.lyap = null;
    current.key = "";
    setLyapInfo("solving…");
    const id = setTimeout(() => {
      const xL = lpoint === "L1" ? eq.L1[0] : eq.L2[0];
      const dx = lpoint === "L1" ? -amp : amp;
      const o = C.lyapunov(mu, xL, dx);
      const s = sim.current as Sim;
      s.lyap = o ? { vy: o.vy, period: o.period } : null;
      s.key = "";
      setLyapInfo(o ? `period ${fmtN(o.period / (2 * Math.PI), 3)} of the primary orbit, Jacobi ${fmtN(o.jacobi, 4)}` : "no planar orbit found for this amplitude");
    }, 150);
    return () => clearTimeout(id);
  }, [mode, mu, lpoint, amp, eq]);

  const setProbe = (s: Sim, x: number, y: number, vx = 0, vy = 0) => {
    s.probe.x = x;
    s.probe.y = y;
    s.probe.vx = vx;
    s.probe.vy = vy;
    s.alive = true;
    s.nTrail = 0;
  };

  const draw = (c: CanvasRenderingContext2D, w: number, h: number, dt: number) => {
    const s = sim.current as Sim;
    const p = params.current;
    const E = eq;
    const key = `${p.mode}|${p.mu}|${p.lpoint}|${p.amp}`;
    if (s.key !== key) {
      s.key = key;
      s.nTrail = 0;
      s.nParts = 0;
      s.t = 0;
      s.alive = false;
      if (p.mode === "map") setProbe(s, E.L4[0] + 0.02, E.L4[1]);
      else if (p.mode === "trojan") {
        s.nParts = NP;
        for (let i = 0; i < NP; i++) {
          const L = i % 2 === 0 ? E.L4 : E.L5;
          const ang = rand(i + 1) * 6.2832;
          const rad = 0.02 + 0.1 * rand(i + 101);
          s.parts[4 * i] = L[0] + rad * Math.cos(ang);
          s.parts[4 * i + 1] = L[1] + rad * Math.sin(ang);
          s.parts[4 * i + 2] = 0;
          s.parts[4 * i + 3] = 0;
        }
      } else if (p.mode === "lyap" && s.lyap) {
        const xL = p.lpoint === "L1" ? E.L1[0] : E.L2[0];
        setProbe(s, xL + (p.lpoint === "L1" ? -p.amp : p.amp), 0, 0, s.lyap.vy);
      } else if (p.mode === "roche") {
        s.nParts = 40;
        for (let i = 0; i < 40; i++) s.parts[4 * i] = 9;
      }
    }
    if (pendingDrop.current) {
      if (p.mode === "map") {
        const [x, y] = E[pendingDrop.current];
        setProbe(s, x + 0.003, y + 0.002);
      }
      pendingDrop.current = null;
    }
    // ---- integrate ----
    const T = dt * p.rate * 1.2;
    const n = Math.max(1, Math.ceil(T / 0.01));
    const h0 = T / n;
    if (T > 0) {
      s.t += T;
      for (let k = 0; k < n; k++) {
        if (s.alive) {
          C.stepCR(p.mu, s.probe, h0);
          const d1 = Math.hypot(s.probe.x + p.mu, s.probe.y);
          const d2 = Math.hypot(s.probe.x - 1 + p.mu, s.probe.y);
          if (d1 < 0.004 || d2 < 0.002 || Math.abs(s.probe.x) > 6 || Math.abs(s.probe.y) > 6) {
            s.alive = false;
            s.holdUntil = 0;
          }
        }
        for (let i = 0; i < s.nParts; i++) {
          const q = s.tmp;
          q.x = s.parts[4 * i];
          q.y = s.parts[4 * i + 1];
          q.vx = s.parts[4 * i + 2];
          q.vy = s.parts[4 * i + 3];
          if (q.x > 8) continue;
          C.stepCR(p.mu, q, h0);
          s.parts[4 * i] = q.x;
          s.parts[4 * i + 1] = q.y;
          s.parts[4 * i + 2] = q.vx;
          s.parts[4 * i + 3] = q.vy;
          if (p.mode === "roche" && (Math.hypot(q.x - 1 + p.mu, q.y) < 0.025 || Math.hypot(q.x, q.y) > 3)) s.parts[4 * i] = 9;
        }
      }
      if (s.alive) {
        if (s.nTrail < TRAIL) {
          s.trail[2 * s.nTrail] = s.probe.x;
          s.trail[2 * s.nTrail + 1] = s.probe.y;
          s.nTrail++;
        } else {
          s.trail.copyWithin(0, 2, 2 * TRAIL);
          s.trail[2 * TRAIL - 2] = s.probe.x;
          s.trail[2 * TRAIL - 1] = s.probe.y;
        }
      }
      if (p.mode === "roche" && p.overflow) {
        s.spawnT += T;
        if (s.spawnT > 0.12) {
          s.spawnT = 0;
          for (let i = 0; i < s.nParts; i++) {
            if (s.parts[4 * i] > 8) {
              s.parts[4 * i] = E.L1[0] - 0.004;
              s.parts[4 * i + 1] = (rand(s.t * 37 + i) - 0.5) * 0.01;
              s.parts[4 * i + 2] = 0.03 + 0.02 * rand(s.t + i);
              s.parts[4 * i + 3] = (rand(s.t * 11 + i) - 0.5) * 0.02;
              break;
            }
          }
        }
      }
    }
    // ---- view ----
    clear(c, w, h);
    const zoom = p.zoom;
    const span = 1.6 / zoom;
    const cxw = zoom > 1 ? 1 - p.mu : 0;
    const sc = (Math.min(w, h) * 0.5) / span;
    const X = (x: number) => w / 2 + (x - cxw) * sc;
    const Y = (y: number) => h / 2 - y * sc;
    // shading (Jacobi forbidden region / Roche lobes)
    let Cj = NaN;
    if (p.mode === "map" && s.alive) Cj = C.jacobi(p.mu, s.probe);
    if (p.mode === "map" && !s.alive) Cj = 0;
    const CL1 = 2 * C.potential(p.mu, E.L1[0], 0);
    if (p.mode === "roche") Cj = CL1;
    if (p.mode === "lyap" && s.alive) Cj = C.jacobi(p.mu, { x: s.probe.x, y: s.probe.y, vx: 0, vy: 0 }) * 0 + 2 * C.potential(p.mu, s.probe.x, s.probe.y) - (s.probe.vx ** 2 + s.probe.vy ** 2);
    if (Number.isFinite(Cj) && p.mode !== "trojan" && p.mode !== "map" || (p.mode === "map" && s.alive)) {
      const S = 110;
      if (!s.shade) {
        s.shade = document.createElement("canvas");
        s.shade.width = S;
        s.shade.height = S;
      }
      const sk = `${p.mode}|${p.mu}|${Cj.toFixed(5)}|${zoom}|${Math.round(w)}x${Math.round(h)}`;
      if (s.shadeKey !== sk) {
        s.shadeKey = sk;
        const g = s.shade.getContext("2d");
        if (g) {
          const img = g.createImageData(S, S);
          const half = Math.min(w, h) / 2;
          const limit = Math.min(Math.abs(E.L3[0]), E.L2[0]) * 0.985;
          for (let j = 0; j < S; j++)
            for (let i = 0; i < S; i++) {
              const wx = cxw + ((i + 0.5) / S - 0.5) * (2 * half / sc);
              const wy = -((j + 0.5) / S - 0.5) * (2 * half / sc);
              const om2 = 2 * C.potential(p.mu, wx, wy);
              const o = 4 * (j * S + i);
              let on = false;
              let r = 0, gg = 0, b = 0, a = 0;
              if (p.mode === "roche") {
                if (om2 > Cj && Math.hypot(wx, wy) < limit) {
                  on = true;
                  const left = wx < E.L1[0];
                  r = left ? 227 : 142; gg = left ? 164 : 182; b = left ? 69 : 198; a = 70;
                }
              } else if (om2 < Cj) {
                on = true; r = 60; gg = 70; b = 84; a = 150;
              }
              if (on) { img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = a; }
            }
          g.putImageData(img, 0, 0);
        }
      }
      const half = Math.min(w, h) / 2;
      c.imageSmoothingEnabled = true;
      c.drawImage(s.shade, w / 2 - half, h / 2 - half, 2 * half, 2 * half);
    }
    // axes / circle of secondary
    c.strokeStyle = COL.border;
    c.lineWidth = 1;
    c.setLineDash([3, 5]);
    c.beginPath();
    c.arc(X(-p.mu), Y(0), sc, 0, 6.2832);
    c.stroke();
    c.setLineDash([]);
    // masses
    dot(c, X(-p.mu), Y(0), Math.max(3, Math.min(14, 9 * Math.cbrt(1 - p.mu) * Math.min(1, zoom))), COL.primary);
    dot(c, X(1 - p.mu), Y(0), Math.max(2.5, 3 + 9 * Math.cbrt(p.mu)), COL.blue);
    // Lagrange points
    const st = C.l4Stable(p.mu);
    (["L1", "L2", "L3", "L4", "L5"] as const).forEach((k, i) => {
      const [x, y] = E[k];
      const ok = i >= 3 && st;
      c.strokeStyle = ok ? COL.green : COL.clay;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(X(x) - 4, Y(y) - 4); c.lineTo(X(x) + 4, Y(y) + 4);
      c.moveTo(X(x) + 4, Y(y) - 4); c.lineTo(X(x) - 4, Y(y) + 4);
      c.stroke();
      label(c, k, X(x) + 6, Y(y) - 6, ok ? COL.green : COL.clay, "left", 11);
    });
    // probe trail
    if (s.nTrail > 1) {
      c.strokeStyle = "rgba(231,226,214,0.7)";
      c.lineWidth = 1.2;
      c.beginPath();
      for (let i = 0; i < s.nTrail; i++) {
        if (i === 0) c.moveTo(X(s.trail[0]), Y(s.trail[1]));
        else c.lineTo(X(s.trail[2 * i]), Y(s.trail[2 * i + 1]));
      }
      c.stroke();
    }
    if (s.alive) dot(c, X(s.probe.x), Y(s.probe.y), 4, COL.fg);
    // particles
    let near = 0;
    c.fillStyle = p.mode === "roche" ? COL.primary : COL.fg;
    for (let i = 0; i < s.nParts; i++) {
      const x = s.parts[4 * i];
      if (x > 8) continue;
      const y = s.parts[4 * i + 1];
      c.fillRect(X(x) - 1.5, Y(y) - 1.5, 3, 3);
      if (p.mode === "trojan" && (Math.hypot(x - E.L4[0], y - E.L4[1]) < 0.6 || Math.hypot(x - E.L5[0], y - E.L5[1]) < 0.6)) near++;
    }
    const msg = p.mode === "map"
      ? s.alive ? "Tap to drop a probe at rest (rotating frame). Shaded = forbidden by Jacobi constant." : "Probe lost (collision or escape). Tap to drop another."
      : p.mode === "roche" ? "Shaded teardrops = Roche lobes (Jacobi level through L1). Dots: ballistic stream through L1."
      : p.mode === "trojan" ? `Test bodies near L4/L5: ${near}/${s.nParts} still within 0.6 of a triangular point`
      : "Planar Lyapunov orbit (white). It is unstable: numerical error eventually grows.";
    label(c, msg, 8, 16, COL.fg, "left", 11);
    label(c, "Rotating frame, separation = 1", 8, h - 8);
    const now = performance.now();
    if (now - lastStable.current > 500) {
      lastStable.current = now;
      setStable(st ? "L4/L5 stable (27 μ(1−μ) < 1)" : "L4/L5 unstable");
    }
  };
  const lastStable = useRef(0);

  const onPointer = (pt: { x: number; y: number; w: number; h: number }) => {
    const s = sim.current as Sim;
    if (params.current.mode !== "map") return;
    const zoom = params.current.zoom;
    const span = 1.6 / zoom;
    const sc = (Math.min(pt.w, pt.h) * 0.5) / span;
    const cxw = zoom > 1 ? 1 - params.current.mu : 0;
    setProbe(s, cxw + (pt.x - pt.w / 2) / sc, -(pt.y - pt.h / 2) / sc);
  };
  const dropAt = (k: "L1" | "L2" | "L3" | "L4" | "L5") => {
    const s = sim.current as Sim;
    setMode("map");
    s.key = "";
    pendingDrop.current = k;
  };

  const qDonor = (1 - mu) / mu;
  return (
    <div className="flex flex-col gap-2">
      <Chips value={mode} options={MODES} onChange={setMode} />
      <div className="flex flex-col gap-2 md:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <CanvasStage draw={draw} playing={playing} onPointer={onPointer} className="h-[50vh] min-h-[320px] md:h-[62vh]" label="Restricted three-body problem in the rotating frame" />
          <Note>Circular restricted three-body problem, planar, exact RK4 (Jacobi constant conserved to ~1e-8). Real halo orbits also move out of the plane; this view is the in-plane Lyapunov family.</Note>
        </div>
        <div className="flex w-full flex-col gap-2 md:w-72">
          <Card title="System">
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((q) => (
                <Btn key={q.label} primary={Math.abs(mu - q.mu) < 1e-12} onClick={() => setMu(q.mu)}>{q.label}</Btn>
              ))}
            </div>
            <Slider label="mass ratio μ = m₂/(m₁+m₂) (log)" value={Math.log10(mu)} min={-6} max={Math.log10(0.5)} step={0.01} onChange={(v) => setMu(Math.pow(10, v))} fmt={() => fmtN(mu, 6)} />
            <Slider label="zoom on the small body" value={zoom} min={1} max={12} step={0.5} onChange={setZoom} fmt={(v) => `${v}×`} />
            <Slider label="sim speed" value={rate} min={0.25} max={3} step={0.25} onChange={setRate} fmt={(v) => `${v}×`} />
            <Stats>
              <Stat k="L1" v={fmtN(eq.L1[0], 4)} />
              <Stat k="L2" v={fmtN(eq.L2[0], 4)} />
              <Stat k="L3" v={fmtN(eq.L3[0], 4)} />
              <Stat k="triangular" v={stable} hot />
            </Stats>
          </Card>
          {mode === "map" ? (
            <Card title="Drop a probe at a point">
              <div className="flex flex-wrap gap-1.5">
                {(["L1", "L2", "L3", "L4", "L5"] as const).map((k) => <Btn key={k} onClick={() => dropAt(k)}>{k}</Btn>)}
              </div>
              <Note>Probes near L1–L3 peel away (unstable); near L4/L5 they librate on tadpole orbits when μ &lt; 0.0385 (m₁/m₂ &gt; 24.96).</Note>
            </Card>
          ) : null}
          {mode === "roche" ? (
            <Card title="Roche-lobe overflow">
              <Stats>
                <Stat k="lobe of big star" v={`${fmtN(P.rocheLobeRadius(qDonor), 3)} a`} />
                <Stat k="lobe of small body" v={`${fmtN(P.rocheLobeRadius(1 / qDonor), 3)} a`} />
              </Stats>
              <Btn onClick={() => setOverflow(!overflow)}>{overflow ? "Stop the stream" : "Start overflow"}</Btn>
              <Note>Lobe radii from Eggleton's fit; the shaded region is the exact Jacobi-constant surface through L1. Try the Pluto–Charon or equal-pair presets.</Note>
            </Card>
          ) : null}
          {mode === "trojan" ? (
            <Card title="Trojans">
              <Btn onClick={() => { setMu(9.5e-4); }}>Sun–Jupiter</Btn>
              <Note>Jupiter's Trojans are asteroids in the L4/L5 clouds, 60° ahead and behind. Raise μ above 0.0385 and the clouds are flung out.</Note>
            </Card>
          ) : null}
          {mode === "lyap" ? (
            <Card title="Orbit around L1 / L2">
              <div className="flex gap-1.5">
                <Btn primary={lpoint === "L1"} onClick={() => setLpoint("L1")}>L1</Btn>
                <Btn primary={lpoint === "L2"} onClick={() => setLpoint("L2")}>L2</Btn>
              </div>
              <Slider label="amplitude" value={amp} min={0.005} max={0.05} step={0.001} onChange={setAmp} fmt={(v) => v.toFixed(3)} />
              <Note>{lyapInfo || "solving…"}. For Sun–Earth L2 (0.01 AU from Earth) the JWST orbit has a radius of a few hundred thousand km and needs corrections about every three weeks.</Note>
            </Card>
          ) : null}
          <SystemCalc />
        </div>
      </div>
    </div>
  );
}

// ---------------- Hill sphere / Roche limit / tides calculator ----------------
const SYSTEMS = [
  { name: "Earth–Moon", M: 5.972e24, m: 7.342e22, a: 3.844e8, Rp: 6.371e6, rp: 5514, rs: 3344, Rs: 1.7374e6, w0: (2 * Math.PI) / 86400 },
  { name: "Sun–Earth", M: 1.989e30, m: 5.972e24, a: 1.496e11, Rp: 6.957e8, rp: 1408, rs: 5514, Rs: 6.371e6, w0: (2 * Math.PI) / 86400 },
  { name: "Sun–Jupiter", M: 1.989e30, m: 1.898e27, a: 7.785e11, Rp: 6.957e8, rp: 1408, rs: 1326, Rs: 6.9911e7, w0: (2 * Math.PI) / 35700 },
  { name: "Jupiter–Io", M: 1.898e27, m: 8.932e22, a: 4.218e8, Rp: 6.9911e7, rp: 1326, rs: 3528, Rs: 1.8216e6, w0: (2 * Math.PI) / 36000 },
  { name: "Saturn–Mimas", M: 5.683e26, m: 3.75e19, a: 1.8552e8, Rp: 5.8232e7, rp: 687, rs: 1150, Rs: 1.982e5, w0: (2 * Math.PI) / 36000 },
] as const;

function SystemCalc() {
  const [i, setI] = useState(0);
  const sy = SYSTEMS[i];
  const hill = P.hillRadius(sy.a, sy.m, sy.M);
  const roche = P.rocheLimit(sy.Rp, sy.rp, sy.rs, true);
  const tide = P.tidalAccel(sy.M, sy.Rs, sy.a);
  const lock = P.lockingTimescale(sy.w0, sy.a, sy.m, sy.M, sy.Rs, 100, 0.3);
  return (
    <Card title="Hill sphere, Roche limit, tides">
      <select className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2 text-sm" value={i} onChange={(e) => setI(Number(e.target.value))}>
        {SYSTEMS.map((s, k) => <option key={s.name} value={k}>{s.name} (primary – satellite)</option>)}
      </select>
      <Stats>
        <Stat k="Hill radius" v={`${fmtN(hill / 1e3, 0)} km`} />
        <Stat k="Hill / orbit" v={fmtN(hill / sy.a, 4)} />
        <Stat k="L1/L2 distance" v={`${fmtN(P.lagrangeApprox(sy.a, sy.M, sy.m) / 1e3, 0)} km`} />
        <Stat k="Roche limit (fluid)" v={`${fmtN(roche / 1e3, 0)} km`} />
        <Stat k="orbit vs Roche" v={sy.a > roche ? `${fmtN(sy.a / roche, 1)}× outside` : "inside"} />
        <Stat k="tidal accel. across body" v={`${fmtN(tide, 2)} m/s²`} />
        <Stat k="locking time (rough)" v={`${fmtN(lock, 1)} yr`} />
      </Stats>
      <Note>Order-of-magnitude values: Roche limit for a fluid body, locking time from Gladman et al. (1996) with Q = 100, k₂ = 0.3 and an assumed initial spin of about 10 h. Real bodies have strength and a different Q.</Note>
    </Card>
  );
}
