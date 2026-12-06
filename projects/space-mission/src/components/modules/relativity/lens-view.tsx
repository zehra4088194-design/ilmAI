import { useEffect, useMemo, useRef, useState } from "react";
import * as P from "@/modules/relativity/physics";
import type { Lab } from "@/modules/relativity/lab";
import { Chip, Row, Sheet, Slider, useCanvasLoop } from "./ui";

const KPC = 3.0857e19;
const PRESETS = [
  { id: "star", label: "Star", M: 1, Dl: 4 * KPC, Ds: 8 * KPC, note: "microlensing in the Galactic bulge" },
  { id: "bh", label: "10 M☉ black hole", M: 10, Dl: 1 * KPC, Ds: 8 * KPC, note: "a stellar-mass hole" },
  { id: "galaxy", label: "Galaxy", M: 1e12, Dl: 1e6 * KPC, Ds: 2e6 * KPC, note: "strong lensing → arcsecond rings (flat-space distances, approximate)" },
];
const N = 240;
const geom = (w: number, h: number) => (h > w ? { cx: w / 2, cy: h * 0.3, S: w * 0.24 } : { cx: w / 2, cy: h * 0.4, S: Math.min(w, h * 0.8) * 0.2 });

const fmtAngle = (rad: number) => {
  const as = rad / P.ARCSEC;
  return as >= 0.1 ? `${as.toFixed(2)}″` : `${(as * 1000).toFixed(2)} mas`;
};

export function LensView({ lab }: { lab: Lab }) {
  const cvRef = useRef<HTMLCanvasElement>(null);
  const [preset, setPreset] = useState("star");
  const [logM, setLogM] = useState(0);
  const [dl, setDl] = useState(4);
  const [ds, setDs] = useState(8);
  const [distanceMax, setDistanceMax] = useState(10);
  const [u, setU] = useState(lab.lens.u);
  const [ghost, setGhost] = useState(true);
  const [drift, setDrift] = useState(false);
  const [b, setB] = useState(1);
  const [tab, setTab] = useState("Lens");
  const ang = useRef(0.6);
  const sref = useRef({ u, ghost, drift, dragging: false });
  sref.current.u = u; sref.current.ghost = ghost; sref.current.drift = drift;
  const stars = useMemo(() => {
    let sd = 7;
    const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const a = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { a[i * 3] = (r() - 0.5) * 9; a[i * 3 + 1] = (r() - 0.5) * 9; a[i * 3 + 2] = 0.3 + r() * 0.7; }
    return a;
  }, []);
  const ring = useMemo(() => Array.from({ length: 56 }, (_, i) => { const t = (i / 56) * Math.PI * 2; return [Math.cos(t) * 0.3, Math.sin(t) * 0.17]; }), []);

  useEffect(() => {
    if (lab.pending?.view === "lens") { lab.pending = null; lab.lens.bestU = 9; lab.lens.ringSeen = false; setU(1.4); }
  }, [lab.pending?.nonce, lab]);

  const M = P.M_SUN * Math.pow(10, logM), Dl = dl * KPC, Ds = ds * KPC;
  const thetaE = ds > dl ? P.einsteinAngle(P.G * M, Dl, Ds) : NaN;
  const lens = P.lensImages(Math.max(u, 1e-3));
  const bR = b * P.R_SUN;
  const sx = useRef(0), sy = useRef(0);

  const pickPreset = (id: string) => {
    const p = PRESETS.find((q) => q.id === id)!;
    setPreset(id); setLogM(Math.log10(p.M)); setDl(p.Dl / KPC); setDs(p.Ds / KPC);
    setDistanceMax(Math.max(10, p.Ds / KPC));
  };

  const setFromPointer = (e: React.PointerEvent) => {
    const cv = cvRef.current!, r = cv.getBoundingClientRect(), g = geom(cv.clientWidth, cv.clientHeight);
    const x = ((e.clientX - r.left) * cv.clientWidth / Math.max(1, r.width) - g.cx) / g.S, y = ((e.clientY - r.top) * cv.clientHeight / Math.max(1, r.height) - g.cy) / g.S;
    ang.current = Math.atan2(y, x);
    setU(Math.min(3.2, Math.hypot(x, y)));
  };

  useCanvasLoop(cvRef, (ctx, w, h, dt, t) => {
    if (sref.current.drift && !sref.current.dragging) {
      const nu = Math.abs(Math.sin(t * 0.35)) * 2.4 + 0.02; sref.current.u = nu; setU(nu);
    }
    const uu = Math.max(sref.current.u, 0.005);
    lab.lens.u = uu;
    if (uu < lab.lens.bestU) lab.lens.bestU = uu;
    const { cx, cy, S } = geom(w, h);
    ctx.fillStyle = "#03050a"; ctx.fillRect(0, 0, w, h);
    sx.current = Math.cos(ang.current) * uu; sy.current = Math.sin(ang.current) * uu;
    const cs = Math.cos(ang.current), sn = Math.sin(ang.current);
    // lensed background stars (point-lens equation): both images lie on the line source–lens
    ctx.fillStyle = "rgba(230,235,255,0.8)";
    for (let i = 0; i < N; i++) {
      const bx = stars[i * 3], by = stars[i * 3 + 1], br = stars[i * 3 + 2];
      const uu2 = Math.max(Math.hypot(bx, by), 0.03), dx = bx / uu2, dy = by / uu2, s = Math.sqrt(uu2 * uu2 + 4);
      const xp = (uu2 + s) / 2, xm = (uu2 - s) / 2;
      for (let k = 0; k < 2; k++) {
        const x = k ? xm : xp, x4 = x ** 4, mu = Math.min(10, Math.abs(x4 / (x4 - 1)));
        const px = cx + dx * x * S, py = cy + dy * x * S, size = 1 + 0.5 * Math.sqrt(mu) * br;
        if (px < -4 || px > w + 4 || py < -4 || py > h + 4) continue;
        ctx.globalAlpha = Math.min(1, 0.25 + 0.2 * mu) * (0.5 + br * 0.5);
        ctx.fillRect(px - size / 2, py - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
    // Einstein ring guide
    ctx.strokeStyle = "rgba(227,164,69,0.35)"; ctx.setLineDash([4, 5]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, S, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    // extended source (a small galaxy) + a bright star, lensed
    const sxu = sx.current, syu = sy.current;
    const img = (px: number, py: number, col: string, size: number) => {
      const uu2 = Math.max(Math.hypot(px, py), 0.02), dx = px / uu2, dy = py / uu2, s = Math.sqrt(uu2 * uu2 + 4);
      const xs = [(uu2 + s) / 2, (uu2 - s) / 2];
      ctx.fillStyle = col;
      for (const x of xs) { const x4 = x ** 4, mu = Math.min(12, Math.abs(x4 / (x4 - 1))); ctx.globalAlpha = Math.min(1, 0.5 + 0.1 * mu); ctx.fillRect(cx + dx * x * S - size / 2, cy + dy * x * S - size / 2, size, size); }
      ctx.globalAlpha = 1;
    };
    for (const [rx, ry] of ring) img(sxu + rx * cs - ry * sn, syu + rx * sn + ry * cs, "#7fd0ff", 2.6);
    img(sxu, syu, "#ffffff", 4.5);
    if (sref.current.ghost) {
      ctx.strokeStyle = "rgba(127,208,255,0.7)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx + sxu * S, cy + syu * S, 6, 0, 7); ctx.stroke();
      ctx.fillStyle = "rgba(127,208,255,0.9)"; ctx.font = "10px ui-sans-serif,system-ui"; ctx.fillText("true source position (drag me)", cx + sxu * S + 9, cy + syu * S + 3);
    }
    // lens
    ctx.fillStyle = "#ffcf6a"; ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,207,106,0.9)"; ctx.font = "10px ui-sans-serif,system-ui"; ctx.fillText("lens", cx + 8, cy - 8);
    ctx.fillStyle = "rgba(227,164,69,0.8)"; ctx.fillText("Einstein radius θ_E", cx - S * 0.5, cy + S + 12);
    void dt;
  });

  const ringNow = u <= 0.12;
  return (
    <div className="absolute inset-0">
      <canvas ref={cvRef} role="img" aria-label="Gravitational lens: background stars and a galaxy are distorted into arcs and an Einstein ring around the lens" className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={(e) => { sref.current.dragging = true; setDrift(false); e.currentTarget.setPointerCapture(e.pointerId); setFromPointer(e); }}
        onPointerMove={(e) => { if (sref.current.dragging) setFromPointer(e); }}
        onPointerUp={() => { sref.current.dragging = false; }} onPointerCancel={() => { sref.current.dragging = false; }} />
      <div className="pointer-events-none absolute left-2 top-2 max-w-[75%] text-[11px] leading-tight text-muted">
        <div>Offset u = β/θ_E = <span className="font-mono text-fg">{u.toFixed(2)}</span> · total magnification <span className="font-mono text-fg">{lens.total.toFixed(2)}×</span></div>
        <div>Image positions: {lens.xp.toFixed(2)} θ_E and {Math.abs(lens.xm).toFixed(2)} θ_E on the opposite side (|μ₊| − |μ₋| = 1)</div>
        <div className={ringNow ? "font-medium text-primary" : ""}>{ringNow ? "★ Einstein ring! Perfect alignment smears the source into a ring." : "Drag the source toward the lens centre."}</div>
      </div>
      <Sheet tabs={["Lens", "Sun test"]} tab={tab} onTab={setTab}>
        {tab === "Lens" ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1">{PRESETS.map((p) => <Chip key={p.id} on={preset === p.id} onClick={() => pickPreset(p.id)}>{p.label}</Chip>)}<Chip on={drift} onClick={() => setDrift(!drift)}>{drift ? "Stop drift" : "Drift source"}</Chip><Chip on={ghost} onClick={() => setGhost(!ghost)}>Show true position</Chip></div>
            <Slider label="Source offset u (θ_E units)" value={u} min={0} max={3.2} step={0.01} onChange={(v) => { setDrift(false); setU(v); }} />
            <Slider label="Lens mass (log₁₀ M☉)" value={logM} min={-1} max={14} step={0.1} fmt={(v) => `10^${v.toFixed(1)}`} onChange={(v) => { setLogM(v); setPreset(""); }} />
            <Slider label="Distance to lens (kpc)" value={dl} min={0.1} max={distanceMax} step={0.1} fmt={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)} Mpc` : `${v.toFixed(1)} kpc`)} onChange={(v) => { setDl(v); setPreset(""); }} />
            <Slider label="Distance to source (kpc)" value={ds} min={0.2} max={distanceMax} step={0.1} fmt={(v) => `${v.toFixed(1)} kpc`} onChange={(v) => { setDs(v); setPreset(""); }} />
            <Row k="Einstein angle θ_E" v={Number.isFinite(thetaE) ? fmtAngle(thetaE) : "source must be behind lens"} />
            <Row k="Einstein radius at the lens" v={Number.isFinite(thetaE) ? `${P.fmtSci((thetaE * Dl) / P.AU, 3)} AU` : "–"} />
            <Row k="Image separation (aligned)" v={Number.isFinite(thetaE) ? fmtAngle(2 * thetaE) : "–"} />
            <div className="text-[11px] leading-tight text-muted">Point-mass thin lens, flat-space distances (cosmological corrections ignored). Angles on screen are in units of θ_E, not to scale with the table.</div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <Slider label="Starlight passes the Sun at b (solar radii)" value={b} min={1} max={30} step={0.1} fmt={(v) => `${v.toFixed(1)} R☉`} onChange={setB} />
            <Row k="Deflection 4GM/(c²b)" v={`${(P.lightDeflection(P.GM_SUN, bR) / P.ARCSEC).toFixed(3)}″`} />
            <Row k="Newtonian (half as much)" v={`${(P.lightDeflection(P.GM_SUN, bR) / 2 / P.ARCSEC).toFixed(3)}″`} />
            <Row k="Extra Shapiro delay, Earth–Mars-like path" v={P.fmtDuration(P.shapiroDelay(P.GM_SUN, P.AU, 1.52 * P.AU, bR))} />
            <div className="text-[11px] leading-tight text-muted">At the limb the Sun deflects light by 1.75″ — twice the Newtonian value. Eddington’s and Dyson’s expeditions to Príncipe and Sobral measured it during the total eclipse of 29 May 1919 (results ≈ 1.6″ and ≈ 1.98″, within large errors), making Einstein world-famous.</div>
          </div>
        )}
      </Sheet>
    </div>
  );
}
