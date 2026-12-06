import { useState } from "react";
import { T_SUN, blackbodyRGB, luminositySolar, planckRadiance, rgbCss, surfaceFlux, wienPeak, fmt } from "@/modules/observe/physics";
import { classFromTemp, wavelengthToRGB } from "@/modules/observe/spectra";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { Card, Chip, Note, Slider, Stat, canvasCls } from "./ui";

const PRESETS: { name: string; T: number; R: number }[] = [
  { name: "Sun", T: 5772, R: 1 },
  { name: "Proxima Cen", T: 3050, R: 0.15 },
  { name: "Betelgeuse", T: 3600, R: 760 },
  { name: "Sirius A", T: 9940, R: 1.71 },
  { name: "Rigel", T: 12100, R: 79 },
  { name: "O star", T: 40000, R: 12 },
];

const L0 = Math.log10(100e-9);
const L1 = Math.log10(10000e-9);

export function BlackbodyTab() {
  const [T, setT] = useState(5772);
  const [logR, setLogR] = useState(0);
  const [norm, setNorm] = useState(true);
  const R = 10 ** logR;
  const peak = wienPeak(T);
  const rgb = blackbodyRGB(T);
  const L = luminositySolar(R, T);

  const ref = useCanvas((ctx, w, h) => {
    const padB = 26, padL = 8, top = 10;
    const X = (l: number) => padL + ((Math.log10(l) - L0) / (L1 - L0)) * (w - padL - 6);
    // visible band
    const vx0 = X(380e-9), vx1 = X(750e-9);
    for (let px = Math.floor(vx0); px <= vx1; px++) {
      const nm = 380 + (370 * (px - vx0)) / (vx1 - vx0);
      const [r, g, b] = wavelengthToRGB(nm);
      ctx.fillStyle = `rgba(${r},${g},${b},0.28)`;
      ctx.fillRect(px, top, 1, h - padB - top);
    }
    const N = 160;
    const curve = (temp: number) => {
      const ys = new Float32Array(N);
      let m = 0;
      for (let i = 0; i < N; i++) {
        const l = 10 ** (L0 + ((L1 - L0) * i) / (N - 1));
        ys[i] = planckRadiance(l, temp);
        if (ys[i] > m) m = ys[i];
      }
      return { ys, m };
    };
    const cur = curve(T);
    const sun = curve(T_SUN);
    const scale = norm ? 1 : 1 / Math.max(cur.m, sun.m);
    const yOf = (v: number, m: number) => h - padB - ((norm ? v / m : v * scale) * 0.92) * (h - padB - top);
    // sun dashed
    if (Math.abs(T - T_SUN) > 50) {
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = CANVAS_COLORS.muted;
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const x = X(10 ** (L0 + ((L1 - L0) * i) / (N - 1)));
        const y = yOf(sun.ys[i], sun.m);
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = rgbCss(rgb);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const x = X(10 ** (L0 + ((L1 - L0) * i) / (N - 1)));
      const y = yOf(cur.ys[i], cur.m);
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    // Wien peak marker
    const px = X(peak);
    ctx.strokeStyle = CANVAS_COLORS.primary;
    ctx.setLineDash([2, 3]);
    ctx.beginPath(); ctx.moveTo(px, top); ctx.lineTo(px, h - padB); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = CANVAS_COLORS.primary;
    ctx.font = "11px sans-serif";
    const lbl = `λmax ${peak < 1e-6 ? fmt(peak * 1e9) + " nm" : fmt(peak * 1e6) + " µm"}`;
    ctx.fillText(lbl, Math.min(w - 90, Math.max(4, px + 4)), top + 12);
    // axis
    ctx.fillStyle = CANVAS_COLORS.muted;
    for (const [nm, s] of [[100, "100 nm"], [300, "300"], [1000, "1 µm"], [3000, "3 µm"], [10000, "10 µm"]] as [number, string][]) {
      const x = X(nm * 1e-9);
      ctx.fillRect(x, h - padB, 1, 4);
      ctx.fillText(s, Math.min(w - 36, x - 8), h - 10);
    }
    ctx.fillText(norm ? "relative power (each curve scaled to its peak)" : "power per wavelength (common scale)", padL + 2, h - 1);
  });

  return (
    <div className="flex flex-col gap-3">
      <Card title="Planck's curve">
        <canvas ref={ref} className={canvasCls} style={{ height: 230 }} role="img" aria-label="Blackbody spectrum for the chosen temperature with the Sun as a dashed reference" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <Chip key={p.name} active={T === p.T && Math.abs(logR - Math.log10(p.R)) < 1e-9} onClick={() => { setT(p.T); setLogR(Math.log10(p.R)); }}>{p.name}</Chip>
          ))}
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <Slider label="Temperature" value={T} min={2000} max={40000} step={50} onChange={setT} format={(v) => `${fmt(v, 4)} K`} />
          <Slider label="Radius" value={logR} min={-1} max={3.2} step={0.01} onChange={setLogR} format={() => `${fmt(R)} R☉`} />
        </div>
        <label className="min-h-11 cursor-pointer mt-1 flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={norm} onChange={(e) => setNorm(e.target.checked)} className="size-4 accent-[var(--color-primary)]" />
          Scale each curve to its own peak
        </label>
      </Card>
      <Card title="What the star tells you">
        <div className="flex items-center gap-3">
          <div className="size-14 shrink-0 rounded-full" style={{ background: `radial-gradient(circle at 35% 35%, #fff8, ${rgbCss(rgb)} 55%)`, boxShadow: `0 0 24px rgba(${rgb.join(",")}, 0.4)` }} aria-hidden />
          <div className="grid flex-1 grid-cols-2 gap-2">
            <Stat label="Spectral class" value={classFromTemp(T)} />
            <Stat label="Peak (Wien)" value={peak < 1e-6 ? `${fmt(peak * 1e9)} nm` : `${fmt(peak * 1e6)} µm`} />
            <Stat label="Surface flux σT⁴" value={`${fmt(surfaceFlux(T))} W/m²`} />
            <Stat label="Luminosity" value={`${fmt(L)} L☉`} hint="4πR²σT⁴" />
          </div>
        </div>
        <Note>
          Hot stars peak in the ultraviolet but still look blue-white to our eyes. Cool stars peak in the infrared and look orange-red. A star's colour on screen is a rough blackbody fit and is slightly exaggerated; real stars are never exactly blackbodies (absorption lines distort them), but the match is good to within a few percent.
        </Note>
      </Card>
    </div>
  );
}
