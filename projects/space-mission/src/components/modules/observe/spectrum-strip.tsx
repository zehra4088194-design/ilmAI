import { SPEC_MAX, SPEC_MIN, wavelengthToRGB, type Line } from "@/modules/observe/spectra";
import { CANVAS_COLORS, useCanvas } from "./use-canvas";
import { canvasCls } from "./ui";

export type Overlay = { line: Line; color: string };

/** Rainbow spectrum strip: brightness per wavelength = flux (0..1), plus optional labelled line ticks. */
export function SpectrumStrip({
  flux, overlays = [], z = 0, height = 150, emission = false, label,
}: {
  flux: Float32Array; overlays?: Overlay[]; z?: number; height?: number; emission?: boolean; label?: string;
}) {
  const ref = useCanvas((ctx, w, h) => {
    const n = flux.length;
    const stripH = Math.round(h * 0.42);
    const plotH = h - stripH - 34;
    // colour strip
    for (let px = 0; px < w; px++) {
      const nm = SPEC_MIN + ((SPEC_MAX - SPEC_MIN) * px) / (w - 1);
      const [r, g, b] = wavelengthToRGB(nm);
      const f = flux[Math.min(n - 1, Math.round((px / (w - 1)) * (n - 1)))];
      ctx.fillStyle = `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
      ctx.fillRect(px, 24 + plotH, 1, stripH);
    }
    // graph
    ctx.strokeStyle = CANVAS_COLORS.primary;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let px = 0; px < w; px += 1) {
      const f = flux[Math.min(n - 1, Math.round((px / (w - 1)) * (n - 1)))];
      const y = 24 + plotH - f * (plotH - 6);
      if (px) ctx.lineTo(px, y); else ctx.moveTo(px, y);
    }
    ctx.stroke();
    ctx.lineWidth = 1;
    // axis
    ctx.fillStyle = CANVAS_COLORS.muted;
    ctx.font = "11px sans-serif";
    for (let nm = 400; nm <= 700; nm += 100) {
      const x = ((nm - SPEC_MIN) / (SPEC_MAX - SPEC_MIN)) * w;
      ctx.fillRect(x, h - 10, 1, 4);
      ctx.fillText(`${nm} nm`, x - 16, h - 0);
    }
    ctx.fillText(emission ? "bright lines on dark" : "relative brightness", 4, 12);
    if (label) ctx.fillText(label, w - ctx.measureText(label).width - 4, 12);
    // overlays
    let row = 0;
    for (const { line, color } of overlays) {
      const x = ((line.nm * (1 + z) - SPEC_MIN) / (SPEC_MAX - SPEC_MIN)) * w;
      if (x < 0 || x > w) continue;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, 24 + plotH + stripH);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(line.el, x + 2, 22 + ((row++ % 3) * 11) + 9);
    }
  });
  return <canvas ref={ref} className={canvasCls} style={{ height }} role="img" aria-label="Spectrum of the light, shown as a rainbow strip with a brightness graph" />;
}
