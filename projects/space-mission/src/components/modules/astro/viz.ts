// Small drawing helpers shared by the astro views. No allocations in per-frame hot paths beyond gradients.

/** Approximate blackbody colour for a star of temperature T (K), slightly saturated for dark UIs. */
export function teffColor(t: number): string {
  const stops: Array<[number, [number, number, number]]> = [
    [2500, [255, 90, 60]],
    [3500, [255, 130, 70]],
    [4500, [255, 175, 100]],
    [5800, [255, 225, 160]],
    [7500, [255, 245, 225]],
    [10000, [205, 222, 255]],
    [20000, [170, 195, 255]],
    [40000, [140, 168, 255]],
  ];
  if (t <= stops[0][0]) return `rgb(${stops[0][1].join(",")})`;
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      const f = (t - t0) / (t1 - t0);
      return `rgb(${Math.round(c0[0] + (c1[0] - c0[0]) * f)},${Math.round(c0[1] + (c1[1] - c0[1]) * f)},${Math.round(c0[2] + (c1[2] - c0[2]) * f)})`;
    }
  }
  return `rgb(${stops[stops.length - 1][1].join(",")})`;
}

export function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color = "#8d948c", size = 11, align: CanvasTextAlign = "left") {
  ctx.fillStyle = color;
  ctx.font = `${size}px ui-sans-serif, system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

/** Cheap deterministic hash noise in [0,1). */
export function hash01(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export const PALETTE = {
  bg: "#07090c",
  surface: "#12171c",
  border: "#2c353d",
  fg: "#e7e2d6",
  muted: "#8d948c",
  primary: "#e3a445",
  danger: "#e36a4a",
  blue: "#8aa4ff",
  teal: "#6fcf97",
};

export function fmtSci(x: number, digits = 2): string {
  if (!isFinite(x)) return "∞";
  if (x === 0) return "0";
  const e = Math.floor(Math.log10(Math.abs(x)));
  if (e >= -2 && e <= 4) return x.toPrecision(digits + 1).replace(/\.?0+$/, "");
  return `${(x / Math.pow(10, e)).toFixed(digits - 1)}×10^${e}`;
}
