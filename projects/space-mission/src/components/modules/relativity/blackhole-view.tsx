import { useEffect, useMemo, useRef, useState } from "react";
import * as P from "@/modules/relativity/physics";
import { heat, newImage, traceRows, type BHImage } from "@/modules/relativity/blackhole";
import type { Lab } from "@/modules/relativity/lab";
import { Chip, Row, Sheet, Slider, reducedMotion, useCanvasLoop } from "./ui";

const N = 150, FOV = 24, RIN = 6, ROUT = 20;
const PRESETS = [
  { id: "stellar", label: "10 M☉", logM: 1 },
  { id: "sgr", label: "Sgr A*", logM: Math.log10(4.3e6) },
  { id: "m87", label: "M87*", logM: Math.log10(6.5e9) },
];
const FMAX = (() => { const r = RIN * 1.361; return Math.pow(r, -3) * (1 - Math.sqrt(RIN / r)); })();

export function BlackHoleView({ lab }: { lab: Lab }) {
  void lab;
  const cvRef = useRef<HTMLCanvasElement>(null);
  const rm = useMemo(() => reducedMotion(), []);
  const [incl, setIncl] = useState(78);
  const [logM, setLogM] = useState(1);
  const [spin, setSpin] = useState(0);
  const [rr, setRr] = useState(3);
  const [doppler, setDoppler] = useState(true);
  const [guides, setGuides] = useState(true);
  const [tab, setTab] = useState("Image");
  const off = useMemo(() => { const c = document.createElement("canvas"); c.width = c.height = N; return c; }, []);
  const work = useRef<{ img: BHImage; shown: BHImage | null; data: ImageData }>({ img: newImage(N, FOV, (78 * Math.PI) / 180, RIN, ROUT), shown: null, data: new ImageData(N, N) });
  const flags = useRef({ doppler, guides });
  flags.current = { doppler, guides };

  useEffect(() => {
    const id = setTimeout(() => { work.current.img = newImage(N, FOV, (Math.max(0.5, incl) * Math.PI) / 180, RIN, ROUT); }, 90);
    return () => clearTimeout(id);
  }, [incl]);

  const rgb = useMemo(() => [0, 0, 0], []);
  useCanvasLoop(cvRef, (ctx, w, h, _dt, t) => {
    const wk = work.current;
    if (wk.img.row < N) { if (traceRows(wk.img, rm ? 25 : 14)) wk.shown = wk.img; }
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
    const im = wk.shown;
    const size = Math.min(w, h * 0.62), ox = (w - size) / 2, oy = Math.max(8, (h * 0.5 - size / 2));
    if (im) {
      const d = wk.data.data, { doppler: dop } = flags.current;
      const phaseT = rm ? 0 : t;
      for (let k = 0; k < N * N; k++) {
        const o = k * 4, kind = im.kind[k];
        let R = 0, G = 0, B = 0;
        if (kind === 2) {
          const r = im.r[k], om = Math.pow(r, -1.5), g0 = Math.sqrt(Math.max(0.001, 1 - 3 / r));
          const g = dop ? g0 / Math.max(0.15, 1 + om * im.gx[k]) : g0;
          const f = (Math.pow(r, -3) * (1 - Math.sqrt(RIN / r))) / FMAX;
          const tex = 0.82 + 0.18 * Math.sin(3 * (im.psi[k] - om * phaseT * 2.2) + r * 0.9) * Math.sin(5 * (im.psi[k] - om * phaseT * 2.2) - r * 0.4 + 1.3);
          const I = f * Math.pow(g, 4) * tex, T = Math.pow(Math.max(f, 0), 0.25) * g;
          heat(T * 0.95, rgb);
          const a = 1 - Math.exp(-2.4 * I);
          R = rgb[0] * a; G = rgb[1] * a; B = rgb[2] * a;
        } else if (kind === 0) { const s = im.sky[k]; R = s * 0.85; G = s * 0.9; B = s; }
        d[o] = R; d[o + 1] = G; d[o + 2] = B; d[o + 3] = 255;
      }
      off.getContext("2d")!.putImageData(wk.data, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(off, ox, oy, size, size);
      if (flags.current.guides) {
        const pxPerM = size / (2 * FOV);
        ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.beginPath(); ctx.arc(ox + size / 2, oy + size / 2, 3 * Math.sqrt(3) * pxPerM, 0, 7); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.font = "10px ui-sans-serif,system-ui";
        ctx.fillText("shadow 2.6 r_s (3√3 GM/c²)", ox + size / 2 + 6, oy + size / 2 - 3 * Math.sqrt(3) * pxPerM - 4);
        ctx.setLineDash([]);
      }
    } else { ctx.fillStyle = "#8d948c"; ctx.font = "12px ui-sans-serif,system-ui"; ctx.fillText("tracing light rays…", w / 2 - 50, h * 0.3); }
    if (wk.img.row < N) { ctx.fillStyle = "rgba(227,164,69,0.9)"; ctx.fillRect(ox, oy + size + 2, size * (wk.img.row / N), 2); }
  });

  const M = P.M_SUN * Math.pow(10, logM), rs = P.schwarzschildRadius(M);
  const rmeter = rr * rs;
  const km = (m: number) => (m >= 1.5e11 ? `${(m / P.AU).toFixed(2)} AU` : `${P.fmtSci(m / 1000, 3)} km`);
  const tidal = P.tidalAtHorizon(M, 2);
  const rLethal = P.radiusForTidal(M, 2, 98);
  const rg = rs / 2;
  const fall = rr > 1 ? P.freeFallProperTime(rs, rmeter) : 0;
  return (
    <div className="absolute inset-0">
      <canvas ref={cvRef} role="img" aria-label="Ray-traced Schwarzschild black hole with an accretion disc" className="absolute inset-0 h-full w-full" />
      <div className="pointer-events-none absolute left-2 top-2 max-w-[75%] text-[11px] leading-tight text-muted">
        Null geodesics integrated per pixel (Schwarzschild, non-spinning). Disc: thin, from the ISCO (6 GM/c²) outward. The bright arc over the hole is the far side of the disc, bent into view.
      </div>
      <Sheet tabs={["Image", "Numbers", "Clock", "Spin"]} tab={tab} onTab={setTab}>
        {tab === "Image" ? (
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-1">{PRESETS.map((p) => <Chip key={p.id} on={Math.abs(logM - p.logM) < 0.05} onClick={() => setLogM(p.logM)}>{p.label}</Chip>)}</div>
            <Slider label="Viewing angle from the disc axis" value={incl} min={0} max={90} step={1} fmt={(v) => `${v.toFixed(0)}° ${v < 15 ? "(face-on)" : v > 80 ? "(edge-on)" : ""}`} onChange={setIncl} />
            <div className="flex flex-wrap gap-1"><Chip on={doppler} onClick={() => setDoppler(!doppler)}>Doppler beaming</Chip><Chip on={guides} onClick={() => setGuides(!guides)}>Shadow guide</Chip></div>
            <div className="text-[11px] leading-tight text-muted">Colour/brightness: g = √(1−3GM/rc²)/(1+Ω·X·sin i), intensity ∝ g⁴ — the approaching side is brighter and bluer. Colours are schematic, not a spectrum.</div>
          </div>
        ) : null}
        {tab === "Numbers" ? (
          <div className="space-y-1.5">
            <Slider label="Black-hole mass" value={logM} min={0.5} max={10} step={0.05} fmt={(v) => `10^${v.toFixed(2)} M☉`} onChange={setLogM} />
            <Row k="Schwarzschild radius r_s = 2GM/c²" v={km(rs)} />
            <Row k="Photon sphere 1.5 r_s" v={km(1.5 * rs)} />
            <Row k="ISCO 3 r_s" v={km(3 * rs)} />
            <Row k="Shadow radius 2.6 r_s" v={km(P.shadowRadius(rs))} />
            <Row k="Mean density inside r_s" v={`${P.fmtSci(P.meanDensity(M), 2)} kg/m³`} />
            <Row k="Stretch across 2 m at the horizon" v={`${P.fmtSci(tidal, 2)} m/s² (${P.fmtSci(tidal / 9.80665, 2)} g)`} warn={tidal > 1000} />
            <Row k="2 m stretch reaches 10 g at" v={rLethal > rs ? `${(rLethal / rs).toFixed(1)} r_s — outside the horizon!` : "inside the horizon: you cross it unharmed"} warn={rLethal > rs} />
            <div className="text-[11px] leading-tight text-muted">Spaghettification: small holes shred you before the horizon, supermassive ones (Sgr A*: 4.3×10⁶ M☉, M87*: 6.5×10⁹ M☉) do not. Masses are published estimates, approximate.</div>
          </div>
        ) : null}
        {tab === "Clock" ? (
          <div className="space-y-1.5">
            <Slider label="Distance from the centre (r / r_s)" value={rr} min={1.001} max={20} step={0.001} fmt={(v) => v.toFixed(3)} onChange={setRr} />
            <Row k="Static clock vs far clock" v={`${(P.staticClockRate(rs, rmeter) * 100).toFixed(2)} %`} />
            <Row k="Clock on a circular orbit" v={rr > 1.5 ? `${(P.orbitingClockRate(rs, rmeter) * 100).toFixed(2)} %` : "no circular orbit inside 1.5 r_s"} />
            <Row k="Light redshift z (static emitter)" v={Number.isFinite(P.gravRedshift(rs, rmeter)) ? P.gravRedshift(rs, rmeter).toFixed(3) : "∞"} />
            <Row k="1 hour here is … far away" v={P.staticClockRate(rs, rmeter) > 0 ? P.fmtDuration(3600 / P.staticClockRate(rs, rmeter)) : "forever"} />
            <Row k="Free fall from rest here to r_s (your clock)" v={P.fmtDuration(fall)} />
            <div className="text-[11px] leading-tight text-muted">A distant observer never sees you cross: your signals redshift and fade as you approach r_s. For you the crossing is unremarkable and takes finite time.</div>
          </div>
        ) : null}
        {tab === "Spin" ? (
          <div className="space-y-1.5">
            <Slider label="Spin a* = Jc/GM²" value={spin} min={0} max={0.998} step={0.002} onChange={setSpin} />
            <Row k="Horizon r₊" v={`${(P.kerrHorizon(spin)).toFixed(3)} GM/c² = ${km(P.kerrHorizon(spin) * rg)}`} />
            <Row k="Equatorial ergosphere" v={`${km(2 * rg)}`} />
            <Row k="ISCO, prograde" v={`${P.kerrIsco(spin, true).toFixed(3)} GM/c² = ${km(P.kerrIsco(spin, true) * rg)}`} />
            <Row k="ISCO, retrograde" v={`${P.kerrIsco(spin, false).toFixed(3)} GM/c²`} />
            <Row k="Frame-dragging Ω at 3 GM/c²" v={`${P.fmtSci(P.zamoOmega(spin, 3) * (P.C / rg), 3)} rad/s`} />
            <div className="text-[11px] leading-tight text-muted">Kerr formulas (Bardeen–Press–Teukolsky) for the numbers only. The ray-traced picture above is Schwarzschild; a spinning hole would be shifted and flattened on one side. Orbit tracers with spin are in the Fabric view (World tab).</div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
