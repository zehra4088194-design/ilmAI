import { mulberry, TAU } from "./primitives.ts";

/**
 * Procedural, decorative nebulae. Sprites are rendered ONCE into an offscreen canvas (additive blending,
 * seeded RNG so they look the same every time) and then blitted. They are artistic impressions, not images.
 * Reusable by other modules: drawNebula(ctx, "crab", x, y, sizePx).
 */

export type NebulaId = "orion" | "pillars" | "horsehead" | "crab" | "ring" | "helix" | "cateye" | "merope";
export const NEBULA_IDS: NebulaId[] = ["orion", "pillars", "horsehead", "crab", "ring", "helix", "cateye", "merope"];

type RGB = readonly [number, number, number];
const C = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: RGB, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, C(c, a));
  g.addColorStop(0.5, C(c, a * 0.4));
  g.addColorStop(1, C(c, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function stars(ctx: CanvasRenderingContext2D, s: number, rnd: () => number, n: number) {
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const x = rnd() * s;
    const y = rnd() * s;
    const r = 0.5 + rnd() * rnd() * 1.6;
    ctx.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }
}

function ringShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, width: number, c: RGB, a: number, rot = 0) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx - width, 0, 0, rx + width);
  g.addColorStop(0, C(c, 0));
  g.addColorStop(0.5, C(c, a));
  g.addColorStop(1, C(c, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx + width, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function paint(id: NebulaId, ctx: CanvasRenderingContext2D, s: number, rnd: () => number) {
  const m = s / 2;
  ctx.globalCompositeOperation = "source-over";
  ctx.clearRect(0, 0, s, s);
  ctx.globalCompositeOperation = "lighter";
  switch (id) {
    case "orion": {
      for (let i = 0; i < 70; i++) {
        const a = rnd() * TAU;
        const d = Math.pow(rnd(), 0.8) * s * 0.34;
        blob(ctx, m + Math.cos(a) * d * 1.1, m + Math.sin(a) * d * 0.8, s * (0.08 + rnd() * 0.16), i % 3 ? [225, 70, 110] : [90, 110, 230], 0.12 + rnd() * 0.1);
      }
      blob(ctx, m - s * 0.02, m + s * 0.02, s * 0.2, [255, 230, 240], 0.5);
      blob(ctx, m, m, s * 0.07, [255, 255, 255], 0.9);
      // dark lanes
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = "rgba(5,7,10,0.55)";
      for (let i = 0; i < 6; i++) {
        ctx.lineWidth = 4 + rnd() * 10;
        ctx.beginPath();
        const a0 = rnd() * TAU;
        ctx.moveTo(m + Math.cos(a0) * s * 0.05, m + Math.sin(a0) * s * 0.05);
        ctx.quadraticCurveTo(m + Math.cos(a0 + 0.8) * s * 0.2, m + Math.sin(a0 + 0.8) * s * 0.2, m + Math.cos(a0 + 0.3) * s * 0.4, m + Math.sin(a0 + 0.3) * s * 0.35);
        ctx.stroke();
      }
      stars(ctx, s, rnd, 120);
      // Trapezium
      ctx.globalCompositeOperation = "lighter";
      for (let k = 0; k < 4; k++) blob(ctx, m + (rnd() - 0.5) * 16, m + (rnd() - 0.5) * 16, 9, [190, 215, 255], 1);
      break;
    }
    case "pillars": {
      blob(ctx, m, s * 0.3, s * 0.55, [60, 140, 150], 0.35);
      blob(ctx, m, s * 0.12, s * 0.38, [230, 160, 90], 0.28);
      // Three tapered dust columns, edge-lit by the cluster above-left. Each is one smooth shape plus ragged edge wisps.
      const cols: Array<[number, number, number, number]> = [
        [0.3, 0.98, 0.52, 0.1],
        [0.52, 0.98, 0.72, 0.115],
        [0.74, 0.98, 0.4, 0.09],
      ];
      ctx.globalCompositeOperation = "source-over";
      for (const [fx, fy, hh, ww] of cols) {
        const x0 = fx * s;
        const yb = fy * s;
        const H = hh * s;
        const W = ww * s;
        const top = yb - H;
        const g = ctx.createLinearGradient(0, top, 0, yb);
        g.addColorStop(0, "rgba(128,92,66,0.97)");
        g.addColorStop(0.35, "rgba(86,62,48,0.97)");
        g.addColorStop(1, "rgba(34,24,22,0.99)");
        const trace = () => {
          ctx.beginPath();
          ctx.moveTo(x0 - W * 1.15, yb);
          ctx.bezierCurveTo(x0 - W * 0.8, yb - H * 0.45, x0 - W * 0.62, yb - H * 0.8, x0 - W * 0.3, top + H * 0.04);
          ctx.quadraticCurveTo(x0 - W * 0.05, top - H * 0.04, x0 + W * 0.3, top + H * 0.05);
          ctx.bezierCurveTo(x0 + W * 0.75, yb - H * 0.78, x0 + W * 0.95, yb - H * 0.4, x0 + W * 1.25, yb);
          ctx.closePath();
        };
        ctx.fillStyle = g;
        trace();
        ctx.fill();
        // ragged edges: small dark wisps along both sides
        for (let k = 0; k < 150; k++) {
          const f = rnd();
          const side = rnd() < 0.5 ? -1 : 1;
          const yy = yb - f * H;
          const half = W * (0.55 + 0.6 * (1 - f) + 0.16 * Math.sin(f * 23 + x0 * 0.1 + side));
          blob(ctx, x0 + side * half + (rnd() - 0.5) * 10, yy, s * (0.01 + rnd() * 0.026), [86, 62, 48], 0.55);
        }
        // rim light on the side facing the stars, and glowing evaporating gas at the tip
        ctx.globalCompositeOperation = "lighter";
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, x0 + W * 0.05, s); // light only the edge that faces the stars
        ctx.clip();
        const rg = ctx.createLinearGradient(0, top, 0, yb);
        rg.addColorStop(0, "rgba(255,215,150,0.85)");
        rg.addColorStop(0.6, "rgba(255,190,120,0.35)");
        rg.addColorStop(1, "rgba(255,190,120,0)");
        ctx.strokeStyle = rg;
        ctx.lineWidth = 3.2;
        ctx.lineJoin = "round";
        trace();
        ctx.stroke();
        ctx.lineWidth = 9;
        ctx.globalAlpha = 0.18;
        trace();
        ctx.stroke();
        ctx.restore();
        blob(ctx, x0 - W * 0.1, top + s * 0.01, s * 0.07, [255, 205, 130], 0.5);
        blob(ctx, x0 - W * 0.1, top - s * 0.02, s * 0.04, [255, 235, 190], 0.45);
        ctx.globalCompositeOperation = "source-over";
      }
      stars(ctx, s, rnd, 70);
      break;
    }
    case "horsehead": {
      const g = ctx.createLinearGradient(0, s, 0, 0);
      g.addColorStop(0, "rgba(200,40,60,0.0)");
      g.addColorStop(0.45, "rgba(220,60,80,0.65)");
      g.addColorStop(1, "rgba(180,40,70,0.15)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 40; i++) blob(ctx, rnd() * s, s * (0.2 + rnd() * 0.5), s * (0.1 + rnd() * 0.15), [230, 70, 90], 0.12);
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "rgba(6,4,8,0.97)";
      ctx.beginPath();
      // dark column with a horse-head silhouette
      ctx.moveTo(m - s * 0.14, s);
      ctx.lineTo(m - s * 0.12, s * 0.6);
      ctx.bezierCurveTo(m - s * 0.12, s * 0.5, m - s * 0.2, s * 0.44, m - s * 0.12, s * 0.36);
      ctx.bezierCurveTo(m - s * 0.06, s * 0.3, m - s * 0.02, s * 0.26, m + s * 0.02, s * 0.2);
      ctx.bezierCurveTo(m + s * 0.05, s * 0.14, m + s * 0.1, s * 0.16, m + s * 0.12, s * 0.22);
      ctx.bezierCurveTo(m + s * 0.15, s * 0.28, m + s * 0.2, s * 0.34, m + s * 0.17, s * 0.4);
      ctx.bezierCurveTo(m + s * 0.15, s * 0.45, m + s * 0.1, s * 0.5, m + s * 0.12, s * 0.58);
      ctx.lineTo(m + s * 0.14, s);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 160; i++) blob(ctx, m + (rnd() - 0.5) * s * 0.3, s * (0.2 + rnd() * 0.8), s * 0.03 + rnd() * s * 0.03, [6, 4, 8], 0.4);
      stars(ctx, s, rnd, 90);
      break;
    }
    case "crab": {
      blob(ctx, m, m, s * 0.34, [70, 110, 220], 0.28); // synchrotron haze
      blob(ctx, m, m, s * 0.18, [140, 170, 255], 0.3);
      ctx.lineCap = "round";
      for (let i = 0; i < 150; i++) {
        const a = rnd() * TAU;
        const r0 = s * (0.08 + rnd() * 0.15);
        const r1 = s * (0.22 + rnd() * 0.2);
        const bend = (rnd() - 0.5) * 0.9;
        ctx.strokeStyle = C(rnd() > 0.3 ? [235, 110, 60] : [240, 190, 90], 0.22 + rnd() * 0.3);
        ctx.lineWidth = 0.8 + rnd() * 1.6;
        ctx.beginPath();
        ctx.moveTo(m + Math.cos(a) * r0 * 1.1, m + Math.sin(a) * r0 * 0.8);
        ctx.quadraticCurveTo(m + Math.cos(a + bend) * (r0 + r1) * 0.55, m + Math.sin(a + bend) * (r0 + r1) * 0.4, m + Math.cos(a + bend * 1.6) * r1 * 1.05, m + Math.sin(a + bend * 1.6) * r1 * 0.78);
        ctx.stroke();
      }
      blob(ctx, m, m, 10, [255, 255, 255], 1);
      stars(ctx, s, rnd, 60);
      break;
    }
    case "ring": {
      ringShape(ctx, m, m, s * 0.2, s * 0.16, s * 0.07, [230, 80, 70], 0.75, -0.4);
      ringShape(ctx, m, m, s * 0.16, s * 0.12, s * 0.05, [80, 200, 160], 0.45, -0.4);
      blob(ctx, m, m, s * 0.15, [90, 130, 255], 0.3);
      blob(ctx, m, m, 6, [255, 255, 255], 1);
      for (let i = 0; i < 40; i++) {
        const a = rnd() * TAU;
        blob(ctx, m + Math.cos(a) * s * 0.28, m + Math.sin(a) * s * 0.22, s * 0.04, [210, 60, 60], 0.08);
      }
      stars(ctx, s, rnd, 70);
      break;
    }
    case "helix": {
      ringShape(ctx, m, m, s * 0.27, s * 0.25, s * 0.05, [80, 200, 210], 0.55, 0.5);
      ringShape(ctx, m, m, s * 0.31, s * 0.29, s * 0.045, [235, 80, 70], 0.55, 0.5);
      ringShape(ctx, m, m + s * 0.01, s * 0.22, s * 0.2, s * 0.03, [255, 190, 110], 0.3, 0.2);
      for (let i = 0; i < 220; i++) {
        const a = rnd() * TAU;
        const r = s * (0.18 + rnd() * 0.17);
        blob(ctx, m + Math.cos(a) * r, m + Math.sin(a) * r * 0.95, 2 + rnd() * 4, rnd() > 0.5 ? [255, 160, 100] : [120, 220, 230], 0.5);
      }
      blob(ctx, m, m, 5, [210, 230, 255], 1);
      stars(ctx, s, rnd, 70);
      break;
    }
    case "cateye": {
      for (let k = 1; k <= 7; k++) ringShape(ctx, m, m, s * (0.05 + k * 0.035), s * (0.05 + k * 0.035), s * 0.008, [120, 230, 190], 0.22);
      blob(ctx, m, m, s * 0.2, [90, 220, 170], 0.55);
      ringShape(ctx, m, m, s * 0.16, s * 0.1, s * 0.05, [235, 90, 80], 0.55, 0.7);
      blob(ctx, m - s * 0.12, m - s * 0.1, s * 0.07, [230, 80, 70], 0.4);
      blob(ctx, m + s * 0.12, m + s * 0.1, s * 0.07, [230, 80, 70], 0.4);
      blob(ctx, m, m, 8, [255, 255, 255], 1);
      stars(ctx, s, rnd, 60);
      break;
    }
    case "merope": {
      for (let i = 0; i < 60; i++) {
        const a = -0.6 + (rnd() - 0.5) * 0.7;
        const d = rnd() * s * 0.55;
        blob(ctx, m * 0.6 + Math.cos(a) * d + rnd() * 30, m * 0.5 + Math.sin(a) * d * 0.9 + rnd() * 30, s * (0.08 + rnd() * 0.12), [90, 140, 255], 0.08 + rnd() * 0.08);
      }
      blob(ctx, m * 0.55, m * 0.5, s * 0.1, [190, 215, 255], 0.5);
      stars(ctx, s, rnd, 90);
      for (let k = 0; k < 5; k++) blob(ctx, rnd() * s * 0.7 + s * 0.1, rnd() * s * 0.7 + s * 0.1, 14 + rnd() * 10, [190, 215, 255], 0.9);
      break;
    }
  }
  ctx.globalCompositeOperation = "source-over";
}

const cache = new Map<string, HTMLCanvasElement>();

/** Cached offscreen sprite (browser only). Returns null when there is no DOM. */
export function getNebulaSprite(id: NebulaId, size = 512): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const key = `${id}:${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const seed = NEBULA_IDS.indexOf(id) * 977 + 31;
  paint(id, ctx, size, mulberry(seed));
  cache.set(key, cv);
  return cv;
}

/** Decorative nebula, centred on (x, y) and `sizePx` wide. Spin in radians (0 for none). */
export function drawNebula(ctx: CanvasRenderingContext2D, id: NebulaId, x: number, y: number, sizePx: number, alpha = 1, spin = 0) {
  const sp = getNebulaSprite(id, sizePx > 700 ? 1024 : 512);
  if (!sp) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (spin) ctx.rotate(spin);
  ctx.drawImage(sp, -sizePx / 2, -sizePx / 2, sizePx, sizePx);
  ctx.restore();
}
