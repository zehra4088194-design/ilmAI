import { useMemo, useState } from "react";
import {
  C_KMS, comovingDistanceMpc, dopplerWavelength, fmt, gaussian, hubbleVelocity, lookbackTimeGyr, mulberry32, redshift, velocityFromZ, luminosityDistanceMpc,
} from "@/modules/observe/physics";
import { HUBBLE_TENSION } from "@/modules/observe/data";
import { SPEC_MAX, SPEC_MIN, wavelengthToRGB } from "@/modules/observe/spectra";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { Card, Chip, Note, Slider, Stat, canvasCls } from "./ui";

type Sub = "doppler" | "cosmic" | "hubble";

function DopplerView() {
  const [vKms, setV] = useState(15000);
  const frac = vKms / 30000; // visual speed fraction (exaggerated)
  const lines = [656.28, 486.13, 434.05];
  const obs = lines.map((l) => dopplerWavelength(l * 1e-9, vKms * 1000) * 1e9);

  const ref = useCanvas((ctx, w, h, t) => {
    const cy = h * 0.5;
    const L = 8;
    const tt = t % L;
    const Te = 0.55;
    const speed = frac * 70; // px/s for the source
    const cw = 90; // wave speed px/s
    const sx = (time: number) => w * 0.5 + speed * (time - L / 2);
    const loopStart = Math.floor(t / L) * L;
    ctx.strokeStyle = CANVAS_COLORS.moon;
    ctx.globalAlpha = 0.9;
    const kMax = Math.floor(tt / Te);
    for (let k = 0; k <= kMax; k++) {
      const te = tt - (tt % Te) - k * Te + (0); // emission time within loop
      const r = (tt - te) * cw;
      if (r <= 0.5 || r > w) continue;
      ctx.globalAlpha = Math.max(0.15, 1 - r / (w * 0.9));
      ctx.beginPath();
      ctx.arc(sx(te), cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    void loopStart;
    // source
    ctx.fillStyle = CANVAS_COLORS.primary;
    ctx.beginPath();
    ctx.arc(sx(tt), cy, 7, 0, Math.PI * 2);
    ctx.fill();
    // observers
    ctx.fillStyle = CANVAS_COLORS.text;
    ctx.font = "11px sans-serif";
    ctx.fillText("observer A (left)", 6, h - 8);
    ctx.fillText("observer B (right)", w - 100, h - 8);
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.fillText(frac > 0 ? "moving right: blue at B, red at A" : frac < 0 ? "moving left: blue at A, red at B" : "source at rest", 6, 14);
  }, true);

  const strip = useCanvas((ctx, w, h) => {
    for (let px = 0; px < w; px++) {
      const nm = SPEC_MIN + ((SPEC_MAX - SPEC_MIN) * px) / (w - 1);
      const [r, g, b] = wavelengthToRGB(nm);
      ctx.fillStyle = `rgb(${Math.round(r * 0.35)},${Math.round(g * 0.35)},${Math.round(b * 0.35)})`;
      ctx.fillRect(px, 18, 1, h - 18);
    }
    ctx.font = "11px sans-serif";
    lines.forEach((l, i) => {
      const x0 = ((l - SPEC_MIN) / (SPEC_MAX - SPEC_MIN)) * w;
      const x1 = ((obs[i] - SPEC_MIN) / (SPEC_MAX - SPEC_MIN)) * w;
      ctx.fillStyle = "#e7e2d6";
      ctx.fillRect(x0 - 0.5, 18, 1.5, 12);
      ctx.fillStyle = CANVAS_COLORS.primary;
      ctx.fillRect(x1 - 1, 18, 2.5, h - 18);
      if (i === 0) {
        ctx.fillText("rest", x0 - 10, 12);
        ctx.fillText("observed", Math.min(w - 52, x1 - 8), 12);
      }
    });
  });

  const z = redshift(obs[0] * 1e-9, lines[0] * 1e-9);
  return (
    <>
      <Card title="Doppler shift">
        <canvas ref={ref} className={canvasCls} style={{ height: 170 }} role="img" aria-label="Animated wavefronts from a moving source" />
        <canvas ref={strip} className={`${canvasCls} mt-2`} style={{ height: 52 }} role="img" aria-label="Hydrogen lines at rest and shifted" />
        <div className="mt-2">
          <Slider label="Line-of-sight velocity (+ = receding)" value={vKms} min={-30000} max={30000} step={250} onChange={setV} format={(v) => `${v > 0 ? "+" : ""}${fmt(v, 5)} km/s`} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Stat label="z" value={z.toFixed(4)} hint={z > 0 ? "redshift" : z < 0 ? "blueshift" : "none"} />
          <Stat label="Hα observed" value={`${obs[0].toFixed(1)} nm`} hint="rest 656.3 nm" />
          <Stat label="v/c" value={(vKms / C_KMS).toFixed(4)} />
        </div>
        <Note>The wavefront picture is a sound-style analogy with exaggerated speed. For light the shift is Δλ/λ ≈ v/c (relativistic formula used for the numbers). Only motion along the line of sight counts.</Note>
      </Card>
    </>
  );
}

function CosmicView() {
  const [logz, setLogz] = useState(0.0);
  const [H0, setH0] = useState(70);
  const z = 10 ** logz - 1 + 0.0; // 0..10 mapped
  const dc = comovingDistanceMpc(z, H0);
  const dl = luminosityDistanceMpc(z, H0);
  const lb = lookbackTimeGyr(z, H0);
  const lya = 121.567 * (1 + z);
  const ha = 656.28 * (1 + z);

  const ref = useCanvas((ctx, w, h) => {
    const lo = Math.log10(100), hi = Math.log10(5000);
    const X = (nm: number) => ((Math.log10(nm) - lo) / (hi - lo)) * w;
    // visible band
    const v0 = X(380), v1 = X(750);
    for (let px = Math.floor(v0); px <= v1; px++) {
      const [r, g, b] = wavelengthToRGB(380 + (370 * (px - v0)) / (v1 - v0));
      ctx.fillStyle = `rgba(${r},${g},${b},0.5)`;
      ctx.fillRect(px, 30, 1, h - 56);
    }
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.font = "11px sans-serif";
    ctx.fillText("visible", v0 - 2, 24);
    ctx.fillStyle = "rgba(227,106,74,0.12)";
    ctx.fillRect(v1, 30, w - v1, h - 56);
    ctx.fillStyle = "rgba(124,108,240,0.12)";
    ctx.fillRect(0, 30, v0, h - 56);
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.fillText("ultraviolet", 4, 24);
    ctx.fillText("infrared (JWST)", w - 90, 24);
    for (const [nm, s] of [[100, "100 nm"], [500, "500"], [1000, "1 µm"], [2000, "2 µm"], [5000, "5 µm"]] as [number, string][]) {
      ctx.fillRect(X(nm), h - 26, 1, 4);
      ctx.fillText(s, Math.min(w - 34, X(nm) - 10), h - 10);
    }
    const mark = (rest: number, label: string, color: string, row: number) => {
      const x0 = X(rest), x1 = X(rest * (1 + z));
      ctx.strokeStyle = color; ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x0, 40 + row * 30); ctx.lineTo(x1, 40 + row * 30); ctx.stroke();
      ctx.fillRect(x0 - 1, 34 + row * 30, 2, 12);
      ctx.beginPath(); ctx.arc(Math.min(w - 4, x1), 40 + row * 30, 4, 0, 7); ctx.fill();
      ctx.fillText(label, Math.min(w - 80, Math.max(4, x0 + 4)), 34 + row * 30 - 2);
    };
    mark(121.567, "Lyα", "#b69cf0", 0);
    mark(656.28, "Hα", "#e36a4a", 1);
  });

  return (
    <Card title="Cosmological redshift">
      <canvas ref={ref} className={canvasCls} style={{ height: 150 }} role="img" aria-label="How redshift moves Lyman alpha and H alpha out of the visible band" />
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <Slider label="Redshift z" value={logz} min={0} max={Math.log10(11)} step={0.0004} onChange={setLogz} format={() => z.toFixed(z < 1 ? 3 : 2)} />
        <Slider label="H0 (km/s/Mpc)" value={H0} min={60} max={80} step={0.5} onChange={setH0} format={(v) => v.toFixed(1)} />
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {[0.01, 0.1, 1, 3, 6, 10].map((v) => <Chip key={v} onClick={() => setLogz(Math.log10(1 + v))}>z = {v}</Chip>)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <Stat label="Stretch 1 + z" value={`×${(1 + z).toFixed(3)}`} hint="wavelengths and the universe's size" />
        <Stat label="Lookback time" value={`${fmt(lb)} Gyr`} />
        <Stat label="Comoving distance" value={dc < 1000 ? `${fmt(dc)} Mpc` : `${fmt(dc / 1000)} Gpc`} />
        <Stat label="Luminosity distance" value={dl < 1000 ? `${fmt(dl)} Mpc` : `${fmt(dl / 1000)} Gpc`} />
        <Stat label="Lyα observed at" value={`${fmt(lya)} nm`} hint="rest 121.6 nm" />
        <Stat label="Hα observed at" value={`${fmt(ha)} nm`} hint="rest 656.3 nm" />
      </div>
      <Note>Flat ΛCDM with Ωm = 0.3 and the H0 above. Cosmological redshift is the stretching of space, not a speed through space; the special-relativity speed ({fmt(velocityFromZ(z) / 1000, 4)} km/s here) loses meaning at large z.</Note>
    </Card>
  );
}

function HubbleView() {
  const [H0, setH0] = useState(70);
  const data = useMemo(() => {
    const r = mulberry32(77);
    return Array.from({ length: 48 }, () => {
      const d = 8 + 400 * r() ** 1.3; // Mpc
      const v = 70 * d + 280 * gaussian(r); // km/s with peculiar velocities
      return { d, v };
    });
  }, []);
  const fitH0 = useMemo(() => {
    let sxy = 0, sxx = 0;
    for (const p of data) { sxy += p.d * p.v; sxx += p.d * p.d; }
    return sxy / sxx;
  }, [data]);
  const ref = useCanvas((ctx, w, h) => {
    const pl = 38, pb = 24, pt = 8, pr = 8;
    const dmax = 420, vmax = 32000;
    const X = (d: number) => pl + (d / dmax) * (w - pl - pr);
    const Y = (v: number) => h - pb - (v / vmax) * (h - pb - pt);
    ctx.strokeStyle = CANVAS_COLORS.grid;
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.font = "11px sans-serif";
    for (let d = 0; d <= 400; d += 100) { ctx.beginPath(); ctx.moveTo(X(d), pt); ctx.lineTo(X(d), h - pb); ctx.stroke(); ctx.fillText(`${d}`, X(d) - 8, h - 10); }
    for (let v = 0; v <= 30000; v += 10000) { ctx.beginPath(); ctx.moveTo(pl, Y(v)); ctx.lineTo(w - pr, Y(v)); ctx.stroke(); ctx.fillText(`${v / 1000}k`, 6, Y(v) + 4); }
    ctx.fillText("distance (Mpc)", w - 82, h - 1);
    ctx.fillText("v (km/s)", 4, 12);
    ctx.fillStyle = CANVAS_COLORS.moon;
    for (const p of data) { ctx.beginPath(); ctx.arc(X(p.d), Y(p.v), 3, 0, 7); ctx.fill(); }
    ctx.strokeStyle = CANVAS_COLORS.primary;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(dmax), Y(H0 * dmax)); ctx.stroke();
    ctx.lineWidth = 1;
  });
  return (
    <Card title="Hubble diagram (synthetic galaxies)">
      <canvas ref={ref} className={canvasCls} style={{ height: 220 }} role="img" aria-label="Recession velocity versus distance for synthetic galaxies with a fitted line" />
      <div className="mt-2">
        <Slider label="Your line: H0" value={H0} min={50} max={90} step={0.5} onChange={setH0} format={(v) => `${v.toFixed(1)} km/s/Mpc`} />
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        <Stat label="Best fit (these data)" value={`${fitH0.toFixed(1)}`} hint="km/s/Mpc" />
        <Stat label="At 100 Mpc" value={`${fmt(hubbleVelocity(100, H0), 4)} km/s`} />
        <Stat label="Age scale 1/H0" value={`${(977.8 / H0).toFixed(1)} Gyr`} />
      </div>
      <Note>Data are synthetic, generated with H0 = 70 and ±280 km/s random peculiar velocities, so nearby galaxies scatter most. Real measurements: {HUBBLE_TENSION.points.map((p) => `${p.label} ${p.H0} ± ${p.err}`).join("; ")} (km/s/Mpc, {HUBBLE_TENSION.asOf}).</Note>
    </Card>
  );
}

export function RedshiftTab() {
  const [sub, setSub] = useState<Sub>("doppler");
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-1.5">
        <Chip active={sub === "doppler"} onClick={() => setSub("doppler")}>Doppler</Chip>
        <Chip active={sub === "cosmic"} onClick={() => setSub("cosmic")}>Cosmic redshift</Chip>
        <Chip active={sub === "hubble"} onClick={() => setSub("hubble")}>Hubble's law</Chip>
      </div>
      {sub === "doppler" ? <DopplerView /> : sub === "cosmic" ? <CosmicView /> : <HubbleView />}
    </div>
  );
}
