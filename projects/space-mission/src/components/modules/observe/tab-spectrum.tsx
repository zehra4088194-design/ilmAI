import { useState } from "react";
import { BANDS } from "@/modules/observe/data";
import { H, C, WIEN_B, fmt, photonEnergyEV } from "@/modules/observe/physics";
import { wavelengthToRGB } from "@/modules/observe/spectra";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { Card, Chip, Note, Slider, Stat, canvasCls } from "./ui";

const LO = -14;
const HI = 3;
const ATM = { transparent: "#73967a", partial: "#e3a445", opaque: "#e36a4a" } as const;

export function SpectrumTab() {
  const [bandId, setBandId] = useState("vis");
  const [logL, setLogL] = useState(-6.3);
  const band = BANDS.find((b) => b.id === bandId) ?? BANDS[3];
  const lam = 10 ** logL;
  const active = BANDS.find((b) => lam >= b.range[0] && (lam < b.range[1] || lam === 10 ** HI && b.range[1] === 10 ** HI));

  const ref = useCanvas((ctx, w) => {
    const X = (l: number) => ((Math.log10(l) - LO) / (HI - LO)) * w;
    ctx.font = "11px sans-serif";
    // bands
    for (const b of BANDS) {
      const x0 = X(b.range[0]);
      const x1 = X(b.range[1]);
      ctx.globalAlpha = b.id === bandId ? 1 : 0.55;
      ctx.fillStyle = b.color;
      ctx.fillRect(x0, 26, Math.max(2, x1 - x0 - 1), 34);
      ctx.globalAlpha = 1;
      ctx.fillStyle = CANVAS_COLORS.bg;
      if (x1 - x0 > 34) ctx.fillText(b.name.length > 9 && x1 - x0 < 60 ? b.name.slice(0, 6) : b.name, x0 + 4, 47);
      // atmosphere strip
      ctx.fillStyle = ATM[b.atmosphere];
      ctx.globalAlpha = 0.8;
      ctx.fillRect(x0, 100, Math.max(2, x1 - x0 - 1), 14);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.fillText("wavelength (log scale)", 6, 14);
    ctx.fillText("Earth's atmosphere:", 6, 94);
    ctx.fillStyle = ATM.transparent; ctx.fillText("clear", w - 150, 94);
    ctx.fillStyle = ATM.partial; ctx.fillText("partial", w - 112, 94);
    ctx.fillStyle = ATM.opaque; ctx.fillText("blocked", w - 66, 94);
    // ticks
    ctx.fillStyle = CANVAS_COLORS.muted;
    const ticks: [number, string][] = [[-12, "1 pm"], [-9, "1 nm"], [-6, "1 µm"], [-3, "1 mm"], [0, "1 m"], [3, "1 km"]];
    for (const [e, s] of ticks) {
      const x = ((e - LO) / (HI - LO)) * w;
      ctx.fillRect(x, 60, 1, 5);
      ctx.fillText(s, Math.min(w - 28, Math.max(2, x - 10)), 74 - 0);
    }
    // visible zoom
    const y0 = 126;
    for (let px = 0; px < w; px++) {
      const nm = 380 + (370 * px) / (w - 1);
      const [r, g, b] = wavelengthToRGB(nm);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(px, y0, 1, 22);
    }
    ctx.fillStyle = CANVAS_COLORS.text;
    ctx.fillText("380 nm", 4, y0 + 36);
    ctx.fillText("750 nm", w - 44, y0 + 36);
    ctx.fillText("visible light, zoomed", w / 2 - 55, y0 + 36);
    // cursor
    const cx = X(lam);
    ctx.fillStyle = CANVAS_COLORS.text;
    ctx.fillRect(cx - 0.5, 20, 1.5, 96);
    ctx.beginPath();
    ctx.moveTo(cx - 5, 18);
    ctx.lineTo(cx + 5, 18);
    ctx.lineTo(cx, 25);
    ctx.fill();
  });

  const f = C / lam;
  const E = photonEnergyEV(lam);
  const T = WIEN_B / lam;
  void H;
  return (
    <div className="flex flex-col gap-3">
      <Card title="The same thing, many wavelengths">
        <canvas ref={ref} className={canvasCls} style={{ height: 176 }} role="img" aria-label="Electromagnetic spectrum from gamma rays to radio waves with atmospheric transparency" />
        <div className="mt-2">
          <Slider label="Wavelength" value={logL} min={LO} max={HI} step={0.01} onChange={(value) => { setLogL(value); const next = BANDS.find((b) => 10 ** value >= b.range[0] && (10 ** value < b.range[1] || value === HI && b.range[1] === 10 ** HI)); if (next) setBandId(next.id); }} format={() => (lam < 1e-6 ? `${fmt(lam * 1e9)} nm` : lam < 1e-3 ? `${fmt(lam * 1e6)} µm` : lam < 1 ? `${fmt(lam * 1e3)} mm` : `${fmt(lam)} m`)} />
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Stat label="Frequency" value={`${fmt(f)} Hz`} />
          <Stat label="Photon energy" value={E >= 1e3 ? `${fmt(E / 1e3)} keV` : `${fmt(E)} eV`} />
          <Stat label="Wien temp." value={`${fmt(T)} K`} hint="blackbody peaking here" />
        </div>
        <Note>{active ? `${active.name} band.` : "Between bands."} Tap a band below to see what it reveals.</Note>
      </Card>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {[...BANDS].reverse().map((b) => (
          <Chip key={b.id} active={b.id === bandId} color={b.color} onClick={() => { setBandId(b.id); setLogL((Math.log10(b.range[0]) + Math.log10(b.range[1])) / 2); }}>
            {b.name}
          </Chip>
        ))}
      </div>
      <Card title={band.name}>
        <p className="text-sm leading-relaxed">{band.reveals}</p>
        <p className="mt-2 text-xs text-muted"><span className="text-fg">Typical sources:</span> {band.typicalSources}</p>
        <p className="mt-2 text-xs text-muted">
          <span className="text-fg">Atmosphere:</span>{" "}
          {band.atmosphere === "transparent" ? "mostly transparent, observable from the ground." : band.atmosphere === "partial" ? "partly blocked by water vapour; high dry sites, balloons or space help." : "blocked, so telescopes must go to space (gamma rays from the ground are seen through air-shower flashes)."}
        </p>
        <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-muted">Telescopes</h4>
        <ul className="mt-1 list-disc pl-5 text-sm">
          {band.telescopes.map((t) => <li key={t}>{t}</li>)}
        </ul>
        <Note>Mission and telescope status is approximate, as of 2025.</Note>
      </Card>
    </div>
  );
}
