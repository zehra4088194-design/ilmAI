import type { GalaxyType } from "@/modules/cosmos/data";
import { rng } from "@/modules/cosmos/rng";

const SIZE = 192;
const SIZE_HI = 768; // close-up version, built on demand when a galaxy is drawn larger than ~360 px (diving into Andromeda)
const cache = new Map<GalaxyType, HTMLCanvasElement>();
const cacheHi = new Map<GalaxyType, HTMLCanvasElement>();

function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, stops: [number, string][]) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function arms(c: CanvasRenderingContext2D, S: number, barred: boolean, seed: number) {
  const r = rng(seed);
  const R = S * 0.46;
  const bar = barred ? R * 0.34 : 0;
  const f = S / SIZE; // detail factor: more, bigger stars on the close-up sprite
  c.globalCompositeOperation = "lighter";
  glow(c, S / 2, S / 2, R, [[0, "rgba(150,175,255,0.22)"], [0.6, "rgba(120,150,255,0.07)"], [1, "rgba(0,0,0,0)"]]);
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < 1500 * f * f; i++) {
      const t = Math.pow(r.next(), 0.8);
      const rad = bar + t * (R - bar);
      const th = arm * Math.PI + (barred ? (arm ? Math.PI : 0) * 0 : 0) + t * 4.6 + (barred ? 0.2 : 0);
      const sc = (1.2 + t * 5) * f;
      const bx = barred ? (arm ? -1 : 1) * bar : 0;
      const x = S / 2 + bx + Math.cos(th) * rad + r.gauss() * sc;
      const y = S / 2 + Math.sin(th) * rad * (barred ? 1 : 1) + r.gauss() * sc;
      const mix = Math.min(1, t * 1.3);
      const rr = Math.round(255 - 95 * mix);
      const gg = Math.round(226 - 36 * mix);
      const bb = Math.round(168 + 87 * mix);
      // More fine stars should add detail, not extra luminosity. Their total disc
      // area grows by f at high resolution, so preserve the same surface brightness.
      c.fillStyle = `rgba(${rr},${gg},${bb},${(0.22 + 0.25 * (1 - t)) / f})`;
      c.beginPath();
      c.arc(x, y, (0.5 + r.next() * 1.1) * Math.sqrt(f), 0, 6.3);
      c.fill();
    }
  }
  for (let i = 0; i < 26 * f; i++) {
    const t = r.next();
    const th = r.next() * Math.PI * 2 + t * 4.6;
    c.fillStyle = "rgba(255,120,170,0.55)";
    c.beginPath();
    c.arc(S / 2 + Math.cos(th) * (bar + t * (R - bar)), S / 2 + Math.sin(th) * (bar + t * (R - bar)), 1.3 * Math.sqrt(f), 0, 6.3);
    c.fill();
  }
  if (barred) {
    c.save();
    c.translate(S / 2, S / 2);
    c.scale(1, 0.3);
    glow(c, 0, 0, bar * 1.5, [[0, "rgba(255,230,170,0.7)"], [0.6, "rgba(255,210,140,0.3)"], [1, "rgba(0,0,0,0)"]]);
    c.restore();
  }
  glow(c, S / 2, S / 2, R * 0.36, [[0, "rgba(255,240,205,0.95)"], [0.35, "rgba(255,214,150,0.55)"], [1, "rgba(0,0,0,0)"]]);
}

function build(type: GalaxyType, S = SIZE): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const c = cv.getContext("2d");
  if (!c) return cv;
  const r = rng(type.length * 977 + 13);
  switch (type) {
    case "spiral":
      arms(c, S, false, 7);
      break;
    case "barred":
      arms(c, S, true, 11);
      break;
    case "elliptical":
      glow(c, S / 2, S / 2, S * 0.48, [[0, "rgba(255,244,214,1)"], [0.12, "rgba(246,216,160,0.85)"], [0.35, "rgba(214,168,108,0.38)"], [0.7, "rgba(180,130,80,0.1)"], [1, "rgba(0,0,0,0)"]]);
      break;
    case "lenticular": {
      c.save();
      c.translate(S / 2, S / 2);
      c.scale(1, 0.38);
      glow(c, 0, 0, S * 0.48, [[0, "rgba(255,236,196,0.9)"], [0.4, "rgba(226,190,140,0.45)"], [0.85, "rgba(200,160,110,0.12)"], [1, "rgba(0,0,0,0)"]]);
      c.restore();
      glow(c, S / 2, S / 2, S * 0.2, [[0, "rgba(255,244,214,1)"], [1, "rgba(0,0,0,0)"]]);
      c.fillStyle = "rgba(20,10,5,0.5)";
      c.fillRect(S * 0.12, S / 2 - 1, S * 0.76, 2);
      break;
    }
    case "irregular": {
      c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 16; i++) {
        const x = S / 2 + r.gauss() * S * 0.14;
        const y = S / 2 + r.gauss() * S * 0.12;
        const rad = S * (0.05 + r.next() * 0.09);
        glow(c, x, y, rad, [[0, r.next() < 0.3 ? "rgba(255,150,190,0.55)" : "rgba(150,190,255,0.5)"], [1, "rgba(0,0,0,0)"]]);
      }
      for (let i = 0; i < 160; i++) {
        c.fillStyle = "rgba(220,230,255,0.6)";
        c.fillRect(S / 2 + r.gauss() * S * 0.16, S / 2 + r.gauss() * S * 0.14, 1.3, 1.3);
      }
      break;
    }
    case "dwarf":
      glow(c, S / 2, S / 2, S * 0.4, [[0, "rgba(210,215,235,0.5)"], [0.4, "rgba(180,190,220,0.2)"], [1, "rgba(0,0,0,0)"]]);
      for (let i = 0; i < 40; i++) {
        c.fillStyle = "rgba(230,235,255,0.5)";
        c.fillRect(S / 2 + r.gauss() * S * 0.1, S / 2 + r.gauss() * S * 0.1, 1.2, 1.2);
      }
      break;
    case "ring": {
      c.globalCompositeOperation = "lighter";
      glow(c, S / 2, S / 2, S * 0.17, [[0, "rgba(255,220,140,1)"], [0.7, "rgba(255,190,100,0.6)"], [1, "rgba(0,0,0,0)"]]);
      for (let i = 0; i < 900; i++) {
        const th = r.next() * Math.PI * 2;
        const rad = S * (0.34 + r.gauss() * 0.03);
        c.fillStyle = `rgba(${140 + (r.next() * 40) | 0},${180 + (r.next() * 30) | 0},255,${0.3 + r.next() * 0.4})`;
        c.beginPath();
        c.arc(S / 2 + Math.cos(th) * rad, S / 2 + Math.sin(th) * rad, 0.8 + r.next() * 1.8, 0, 6.3);
        c.fill();
      }
      break;
    }
  }
  return cv;
}

export function galaxySprite(type: GalaxyType, hi = false): HTMLCanvasElement {
  const store = hi ? cacheHi : cache;
  let s = store.get(type);
  if (!s) {
    s = build(type, hi ? SIZE_HI : SIZE);
    store.set(type, s);
  }
  return s;
}

/** Draw a sprite centred at (x,y), `size` px wide, rotated and squashed by `tilt` (1 = face-on, ~0.2 = edge-on). */
export function drawGalaxy(c: CanvasRenderingContext2D, type: GalaxyType, x: number, y: number, size: number, tilt = 1, rot = 0, alpha = 1) {
  c.save();
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.rotate(rot);
  c.scale(1, tilt);
  c.drawImage(galaxySprite(type, size > 360), -size / 2, -size / 2, size, size);
  c.restore();
}
