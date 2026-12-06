// Vector spacecraft silhouettes drawn with canvas paths (original line-art, no copyrighted imagery).
// Each sprite lives in a unit box of about [-1, 1] (y down) and is scaled by `scale` = half-size in pixels.
// Usage from other modules:  drawCraft(ctx, "craft:voyager-1", x, y, 28, performance.now() / 1000)
// `id` may be a craft id ("craft:hubble") or a bare sprite family ("hubble"). No per-call allocations.
import { CRAFT_BY_ID } from "./crafts.ts";
import type { Family } from "./types.ts";

const TAU = Math.PI * 2;
const BODY = "#d9d6cc", GREY = "#9aa3ab", DARK = "#5b6670", GOLD = "#e3b341", PAN = "#2f5597", PANHI = "#5b8bd6", WHITE = "#f3f1ea",
  RED = "#c46b5a", TEAL = "#6fb3c4", BLACK = "#20262c", SILVER = "#c9ced3", COPPER = "#b9763f", GREEN = "#7ddf9a";

type Ctx = CanvasRenderingContext2D;
const R = (c: Ctx, x: number, y: number, w: number, h: number, f: string) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
const C = (c: Ctx, x: number, y: number, r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const E = (c: Ctx, x: number, y: number, rx: number, ry: number, f: string, rot = 0) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.fill(); };
const L = (c: Ctx, x1: number, y1: number, x2: number, y2: number, col = DARK, w = 0.05) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
const P = (c: Ctx, p: readonly number[], f: string) => { c.fillStyle = f; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const PAN_ = (c: Ctx, x: number, y: number, w: number, h: number, cells = 3) => {
  R(c, x, y, w, h, PAN);
  c.strokeStyle = PANHI; c.lineWidth = 0.025; c.beginPath();
  if (w >= h) for (let i = 1; i < cells; i++) { const px = x + (w * i) / cells; c.moveTo(px, y); c.lineTo(px, y + h); }
  else for (let i = 1; i < cells; i++) { const py = y + (h * i) / cells; c.moveTo(x, py); c.lineTo(x + w, py); }
  c.stroke();
};
const DISH = (c: Ctx, x: number, y: number, r: number, rot = 0, f = WHITE) => { E(c, x, y, r, r * 0.38, f, rot); L(c, x, y, x - Math.sin(rot) * r * 0.9, y - Math.cos(rot) * r * 0.9, DARK, 0.03); };

// ---- polygons (shared constant arrays: no allocations)
const SHUTTLE_FUS = [-0.9, 0, -0.55, -0.1, 0.5, -0.14, 0.95, -0.03, 0.95, 0.03, 0.5, 0.14, -0.55, 0.1];
const SHUTTLE_WING = [0.45, -0.1, -0.7, -0.78, -0.8, -0.75, -0.55, -0.1];
const SHUTTLE_WING2 = [0.45, 0.1, -0.7, 0.78, -0.8, 0.75, -0.55, 0.1];
const SHUTTLE_TAIL = [-0.5, -0.1, -0.85, -0.22, -0.85, 0.22, -0.5, 0.1];
const CONE = [-0.55, -0.5, 0.35, -0.22, 0.35, 0.22, -0.55, 0.5];
const BELL = [-0.2, -0.3, 0.55, -0.55, 0.55, 0.55, -0.2, 0.3];
const TRI_NH = [0, -0.5, 0.5, 0.35, -0.5, 0.35];
const STARSHIP_BODY = [-0.2, 0.9, -0.2, -0.45, -0.1, -0.78, 0, -0.95, 0.1, -0.78, 0.2, -0.45, 0.2, 0.9];
const DRAGON_CAP = [-0.04, -0.95, 0.04, -0.95, 0.3, -0.35, -0.3, -0.35];
const HEX = [0.5, 0, 0.25, 0.433, -0.25, 0.433, -0.5, 0, -0.25, -0.433, 0.25, -0.433];
const SHIELD_JWST = [0, 0.1, 0.95, 0.6, 0, 0.98, -0.95, 0.6];
const PLANCK = [-0.35, -0.5, 0.35, -0.5, 0.6, 0.35, -0.6, 0.35];
const LM_BODY = [-0.3, -0.1, 0.3, -0.1, 0.4, 0.2, -0.4, 0.2];
const TETRA = [0, -0.55, 0.6, 0.4, -0.6, 0.4];

function bus(c: Ctx, o: Bus) {
  const bw = o.bw, bh = o.bh, pn = o.pn ?? 0, pw = o.pw ?? 0, ph = o.ph ?? 0;
  if (o.shield) R(c, -o.shield, bh + 0.05, o.shield * 2, 0.07, GOLD);
  for (let s = -1; s <= 1; s += 2) for (let i = 0; i < pn; i++) {
    const x0 = s > 0 ? bw + 0.04 + i * (pw + 0.03) : -bw - 0.04 - (i + 1) * pw - i * 0.03;
    PAN_(c, x0, -ph / 2 + (o.py ?? 0), pw, ph, 3);
  }
  if (o.boom) { L(c, bw * 0.8, bh * 0.3, o.boom[0], o.boom[1], DARK, 0.04); C(c, o.boom[0], o.boom[1], 0.07, GREY); }
  R(c, -bw, -bh, bw * 2, bh * 2, o.col ?? BODY);
  R(c, -bw, -bh, bw * 2, 0.05, o.top ?? GOLD);
  if (o.dish) DISH(c, 0, -bh - 0.02, o.dish);
}
type Bus = { bw: number; bh: number; col?: string; top?: string; pn?: number; pw?: number; ph?: number; py?: number; dish?: number; boom?: [number, number]; shield?: number };
const B = {
  mariner: { bw: 0.2, bh: 0.2, pn: 1, pw: 0.5, ph: 0.2, dish: 0.28, boom: [0.7, -0.5] } as Bus,
  messenger: { bw: 0.2, bh: 0.22, pn: 1, pw: 0.42, ph: 0.2, shield: 0.55, dish: 0.14 } as Bus,
  orbiter: { bw: 0.18, bh: 0.2, pn: 1, pw: 0.62, ph: 0.26, dish: 0.36 } as Bus,
  akatsuki: { bw: 0.24, bh: 0.2, pn: 1, pw: 0.5, ph: 0.35, dish: 0.12 } as Bus,
  near: { bw: 0.2, bh: 0.2, pn: 1, pw: 0.5, ph: 0.34, dish: 0.28 } as Bus,
  hayabusa: { bw: 0.17, bh: 0.17, pn: 1, pw: 0.5, ph: 0.3, dish: 0.4, boom: [0.15, 0.7] } as Bus,
  osiris: { bw: 0.2, bh: 0.2, pn: 1, pw: 0.56, ph: 0.3, dish: 0.22, boom: [-0.35, 0.8] } as Bus,
  rosetta: { bw: 0.18, bh: 0.22, pn: 2, pw: 0.34, ph: 0.4, dish: 0.26 } as Bus,
  impactor: { bw: 0.2, bh: 0.18, pn: 1, pw: 0.42, ph: 0.3, dish: 0.18, boom: [0, 0.65] } as Bus,
  stardust: { bw: 0.16, bh: 0.16, pn: 1, pw: 0.5, ph: 0.28, shield: 0.35 } as Bus,
  dart: { bw: 0.18, bh: 0.18, pn: 1, pw: 0.62, ph: 0.2, dish: 0.14, boom: [0.6, 0.55] } as Bus,
  dawn: { bw: 0.17, bh: 0.2, pn: 2, pw: 0.34, ph: 0.45, dish: 0.14 } as Bus,
  clipper: { bw: 0.17, bh: 0.28, pn: 2, pw: 0.3, ph: 0.62, dish: 0.3 } as Bus,
  juice: { bw: 0.18, bh: 0.22, pn: 2, pw: 0.36, ph: 0.5, dish: 0.16, boom: [0.15, -0.9] } as Bus,
  lucy: { bw: 0.18, bh: 0.2, dish: 0.22 } as Bus,
  euclid: { bw: 0.22, bh: 0.3, col: SILVER, pn: 0, shield: 0.8 } as Bus,
  soho: { bw: 0.2, bh: 0.2, pn: 2, pw: 0.28, ph: 0.34, dish: 0.12, col: GOLD } as Bus,
  solo: { bw: 0.2, bh: 0.2, pn: 1, pw: 0.5, ph: 0.3, shield: 0.8, dish: 0.14 } as Bus,
  fermi: { bw: 0.3, bh: 0.2, col: SILVER, pn: 1, pw: 0.55, ph: 0.32 } as Bus,
  tess: { bw: 0.22, bh: 0.2, col: SILVER, pn: 1, pw: 0.5, ph: 0.3 } as Bus,
  venera: { bw: 0.14, bh: 0.28, pn: 1, pw: 0.5, ph: 0.14, dish: 0.2 } as Bus,
  magellan: { bw: 0.14, bh: 0.2, pn: 1, pw: 0.4, ph: 0.24 } as Bus,
  bepi: { bw: 0.15, bh: 0.34, col: GOLD, pn: 2, pw: 0.34, ph: 0.34 } as Bus,
  ulysses: { bw: 0.18, bh: 0.2, dish: 0.34, boom: [0.7, 0.2] } as Bus,
  spitzer: { bw: 0.17, bh: 0.28, col: SILVER, pn: 1, pw: 0.25, ph: 0.4 } as Bus,
};
const bp = (k: keyof typeof B) => (c: Ctx) => bus(c, B[k]);

function capsuleCone(c: Ctx, col = BODY) { P(c, CONE, col); R(c, 0.35, -0.22, 0.12, 0.44, DARK); C(c, -0.2, 0, 0.12, GOLD); }
function legs(c: Ctx, w: number, y: number, h: number) { L(c, -w * 0.6, y, -w, y + h, DARK, 0.06); L(c, w * 0.6, y, w, y + h, DARK, 0.06); L(c, -w, y + h, -w - 0.12, y + h, DARK, 0.06); L(c, w, y + h, w + 0.12, y + h, DARK, 0.06); }
function wheels(c: Ctx, x0: number, x1: number, y: number, r: number, n: number) { for (let i = 0; i < n; i++) C(c, x0 + ((x1 - x0) * i) / (n - 1), y, r, BLACK); }
function rotor(c: Ctx, x: number, y: number, t: number, ph: number) { c.strokeStyle = "rgba(240,240,240,.85)"; c.lineWidth = 0.07; const a = t * 30 + ph; c.beginPath(); c.moveTo(x - Math.cos(a) * 0.7, y - Math.sin(a) * 0.12); c.lineTo(x + Math.cos(a) * 0.7, y + Math.sin(a) * 0.12); c.stroke(); }

type Fn = (c: Ctx, t: number) => void;
const SPR: Record<Family, Fn> = {
  sputnik: (c) => { for (let i = 0; i < 4; i++) { const a = 2.7 + (i - 1.5) * 0.28; L(c, 0, 0, Math.cos(a) * (i % 2 ? 1 : 0.85), Math.sin(a) * (i % 2 ? 1 : 0.85), SILVER, 0.04); } C(c, 0.15, 0, 0.4, SILVER); C(c, 0.02, -0.12, 0.1, WHITE); },
  explorer: (c) => { L(c, 0, -0.9, 0, -1.1, GREY, 0.04); P(c, [-0.17, -0.55, 0, -0.95, 0.17, -0.55], BODY); R(c, -0.17, -0.55, 0.34, 1.4, WHITE); R(c, -0.17, -0.1, 0.34, 0.14, DARK); R(c, -0.17, 0.35, 0.34, 0.14, DARK); P(c, [-0.17, 0.85, 0.17, 0.85, 0.12, 1, -0.12, 1], GREY); },
  vostok: (c) => { P(c, BELL, DARK); C(c, -0.35, 0, 0.45, SILVER); C(c, -0.45, -0.1, 0.08, WHITE); L(c, 0.55, -0.4, 0.75, -0.55, GREY, 0.04); L(c, 0.55, 0.4, 0.75, 0.55, GREY, 0.04); },
  capsule: (c) => { P(c, CONE, DARK); R(c, -0.62, -0.1, 0.12, 0.2, GREY); P(c, [0.35, -0.22, 0.6, -0.4, 0.6, 0.4, 0.35, 0.22], BODY); C(c, -0.1, 0, 0.1, TEAL); },
  apollo: (c) => { P(c, [0.0, -0.55, 0.95, -0.55, 0.55, -0.85, 0.2, -0.85], DARK); R(c, -0.75, -0.85, 0.95, 0.5, BODY); P(c, [0.2, -0.85, 0.2, -0.35, 0.95, -0.6], WHITE); P(c, [-0.75, -0.7, -0.95, -0.9, -0.95, -0.3, -0.75, -0.4], GREY);
    L(c, -0.3, -0.35, -0.3, 0, DARK, 0.04); P(c, LM_BODY, GOLD); R(c, -0.28, 0.2, 0.56, 0.2, GOLD); L(c, -0.4, 0.2, -0.8, 0.8, DARK, 0.05); L(c, 0.4, 0.2, 0.8, 0.8, DARK, 0.05); L(c, -0.9, 0.82, -0.7, 0.82, DARK, 0.05); L(c, 0.7, 0.82, 0.9, 0.82, DARK, 0.05); },
  skylab: (c) => { R(c, -0.9, -0.15, 1.5, 0.3, BODY); P(c, [0.6, -0.15, 0.95, -0.05, 0.95, 0.05, 0.6, 0.15], DARK); PAN_(c, -0.7, -0.95, 0.6, 0.75, 4); PAN_(c, -0.7, 0.2, 0.6, 0.75, 4); R(c, 0.15, -0.6, 0.08, 0.45, GOLD); PAN_(c, 0.28, -0.6, 0.12, 0.45, 3); PAN_(c, 0.28, 0.15, 0.12, 0.45, 3); },
  salyut: (c) => { R(c, -0.8, -0.14, 1.5, 0.28, BODY); P(c, [0.7, -0.14, 0.95, -0.07, 0.95, 0.07, 0.7, 0.14], GREY); R(c, -0.1, -0.2, 0.06, 0.4, DARK); PAN_(c, -0.65, -0.9, 0.3, 0.76, 4); PAN_(c, -0.65, 0.14, 0.3, 0.76, 4); PAN_(c, 0.25, -0.9, 0.3, 0.76, 4); PAN_(c, 0.25, 0.14, 0.3, 0.76, 4); },
  mir: (c) => { R(c, -0.12, -0.6, 0.24, 1.2, BODY); R(c, -0.7, -0.12, 1.4, 0.24, SILVER); R(c, -0.12, -0.18, 0.24, 0.36, GOLD); PAN_(c, -0.95, -0.85, 0.3, 0.5, 3); PAN_(c, 0.65, -0.85, 0.3, 0.5, 3); PAN_(c, -0.95, 0.35, 0.3, 0.5, 3); PAN_(c, 0.65, 0.35, 0.3, 0.5, 3); R(c, -0.2, -0.82, 0.4, 0.2, GREY); },
  iss: (c) => { R(c, -0.95, -0.03, 1.9, 0.06, GREY); R(c, -0.28, -0.09, 0.56, 0.18, BODY); R(c, -0.06, -0.38, 0.12, 0.76, SILVER); for (const x of [-0.84, -0.6, 0.6, 0.84]) { PAN_(c, x - 0.1, -0.95, 0.2, 0.8, 4); PAN_(c, x - 0.1, 0.15, 0.2, 0.8, 4); } R(c, -0.45, -0.46, 0.1, 0.4, WHITE); R(c, 0.35, 0.06, 0.1, 0.4, WHITE); },
  tiangong: (c) => { R(c, -0.12, -0.5, 0.24, 1.0, BODY); R(c, -0.75, -0.12, 1.5, 0.24, SILVER); R(c, -0.12, -0.12, 0.24, 0.24, GOLD); PAN_(c, -0.95, -0.95, 0.5, 0.3, 4); PAN_(c, 0.45, -0.95, 0.5, 0.3, 4); PAN_(c, -0.95, 0.65, 0.5, 0.3, 4); PAN_(c, 0.45, 0.65, 0.5, 0.3, 4); },
  shuttle: (c) => { P(c, SHUTTLE_WING, DARK); P(c, SHUTTLE_WING2, DARK); P(c, SHUTTLE_TAIL, GREY); P(c, SHUTTLE_FUS, WHITE); P(c, [0.7, -0.06, 0.92, -0.02, 0.92, 0.02, 0.7, 0.06], BLACK); R(c, -0.55, -0.05, 0.9, 0.1, DARK); },
  soyuz: (c) => { PAN_(c, -0.55, -0.95, 0.22, 0.75, 4); PAN_(c, -0.55, 0.2, 0.22, 0.75, 4); R(c, -0.62, -0.2, 0.55, 0.4, GOLD); P(c, [-0.07, -0.2, 0.35, -0.3, 0.35, 0.3, -0.07, 0.2], BODY); C(c, 0.62, 0, 0.3, BODY); L(c, 0.35, 0, 0.35, 0, GREY); },
  shenzhou: (c) => { PAN_(c, -0.7, -0.95, 0.28, 0.72, 4); PAN_(c, -0.35, -0.95, 0.28, 0.72, 4); PAN_(c, -0.7, 0.23, 0.28, 0.72, 4); PAN_(c, -0.35, 0.23, 0.28, 0.72, 4); R(c, -0.75, -0.2, 0.5, 0.4, BODY); P(c, [-0.25, -0.22, 0.2, -0.32, 0.2, 0.32, -0.25, 0.22], WHITE); R(c, 0.2, -0.2, 0.7, 0.4, SILVER); },
  dragon: (c) => { R(c, -0.28, -0.35, 0.56, 0.8, BLACK); R(c, -0.28, 0.15, 0.56, 0.3, GREY); P(c, DRAGON_CAP, WHITE); R(c, -0.3, -0.38, 0.6, 0.06, DARK); PAN_(c, -0.28, 0.5, 0.56, 0.4, 5); },
  starship: (c, t) => { P(c, [-0.2, 0.7, -0.62, 0.95, -0.2, 0.95], DARK); P(c, [0.2, 0.7, 0.62, 0.95, 0.2, 0.95], DARK); P(c, STARSHIP_BODY, SILVER); P(c, [-0.2, -0.5, -0.5, -0.35, -0.2, -0.2], DARK); P(c, [0.2, -0.5, 0.5, -0.35, 0.2, -0.2], DARK); R(c, -0.2, -0.05, 0.4, 0.04, GREY); E(c, 0, 1.0 + Math.sin(t * 20) * 0.03, 0.12, 0.2, "rgba(255,170,80,.8)"); },
  orion: (c) => { P(c, CONE, DARK); P(c, [0.0, -0.3, 0.55, -0.5, 0.55, 0.5, 0.0, 0.3], BODY); R(c, -0.62, -0.3, 0.62, 0.6, GOLD); P(c, [-0.35, -0.3, -0.35, -0.95, -0.2, -0.95, -0.2, -0.3], PAN); P(c, [-0.35, 0.3, -0.35, 0.95, -0.2, 0.95, -0.2, 0.3], PAN); R(c, -0.95, -0.15, 0.35, 0.3, GREY); },
  luna: (c) => { C(c, 0, -0.35, 0.35, SILVER); R(c, -0.25, 0, 0.5, 0.35, BODY); legs(c, 0.55, 0.3, 0.55); L(c, 0.2, -0.65, 0.5, -0.95, GREY, 0.04); },
  surveyor: (c) => { P(c, TETRA, GREY); L(c, 0, -0.55, 0, -0.95, DARK, 0.05); DISH(c, 0.25, -0.85, 0.22, 0.3); PAN_(c, -0.35, -0.82, 0.35, 0.18, 2); L(c, -0.4, 0.3, -0.85, 0.75, DARK, 0.05); L(c, 0.4, 0.3, 0.85, 0.75, DARK, 0.05); L(c, 0, 0.35, 0, 0.8, DARK, 0.05); },
  lunokhod: (c) => { P(c, [-0.75, 0, 0.75, 0, 0.6, 0.45, -0.6, 0.45], GREY); E(c, 0, -0.1, 0.78, 0.35, SILVER); wheels(c, -0.7, 0.7, 0.58, 0.17, 4); L(c, 0.5, -0.1, 0.9, -0.7, DARK, 0.04); },
  change: (c) => { R(c, -0.55, -0.25, 0.7, 0.35, GOLD); PAN_(c, -0.9, -0.95, 0.5, 0.2, 3); L(c, -0.45, 0.1, -0.7, 0.55, DARK, 0.05); L(c, 0.05, 0.1, 0.25, 0.55, DARK, 0.05); R(c, 0.35, 0.15, 0.5, 0.2, SILVER); PAN_(c, 0.42, 0.0, 0.36, 0.14, 2); wheels(c, 0.4, 0.8, 0.45, 0.07, 3); },
  lander: (c) => { P(c, HEX, GOLD); R(c, -0.3, -0.5, 0.6, 0.2, GREY); legs(c, 0.7, 0.3, 0.55); PAN_(c, -0.28, -0.95, 0.56, 0.4, 3); },
  slim: (c) => { R(c, -0.4, -0.4, 0.8, 0.5, GOLD); L(c, -0.3, -0.4, -0.55, -0.85, DARK, 0.05); L(c, 0.3, -0.4, 0.55, -0.85, DARK, 0.05); PAN_(c, -0.4, 0.15, 0.8, 0.12, 4); C(c, 0.6, 0.6, 0.1, SILVER); C(c, -0.6, 0.6, 0.1, SILVER); },
  mariner: bp("mariner"), messenger: bp("messenger"), venera: (c) => { bus(c, B.venera); C(c, 0, 0.55, 0.28, BODY); R(c, -0.1, 0.25, 0.2, 0.08, DARK); }, magellan: (c) => { bus(c, B.magellan); E(c, 0, -0.55, 0.5, 0.3, WHITE); },
  orbiter: bp("orbiter"), bepi: bp("bepi"), akatsuki: bp("akatsuki"),
  viking: (c) => { P(c, HEX, SILVER); R(c, -0.4, -0.25, 0.8, 0.2, GREY); L(c, -0.5, 0.2, -0.9, 0.75, DARK, 0.05); L(c, 0.5, 0.2, 0.9, 0.75, DARK, 0.05); L(c, 0, 0.3, 0, 0.8, DARK, 0.05); DISH(c, 0.4, -0.55, 0.3, 0.3); L(c, -0.3, -0.25, -0.3, -0.85, DARK, 0.04); },
  pathfinder: (c) => { P(c, TETRA, SILVER); P(c, [-0.6, 0.4, -0.95, 0.6, -0.5, 0.65], GREY); P(c, [0.6, 0.4, 0.95, 0.6, 0.5, 0.65], GREY); R(c, -0.15, 0.0, 0.3, 0.2, GOLD); },
  rover: (c) => { R(c, -0.5, -0.15, 1.0, 0.35, GOLD); PAN_(c, -0.6, -0.3, 1.2, 0.14, 5); L(c, 0.35, -0.3, 0.35, -0.85, DARK, 0.05); R(c, 0.28, -0.95, 0.14, 0.12, BODY); wheels(c, -0.55, 0.55, 0.38, 0.17, 3); },
  curiosity: (c) => { R(c, -0.55, -0.2, 1.0, 0.4, BODY); R(c, -0.85, -0.05, 0.3, 0.14, DARK); L(c, 0.2, -0.2, 0.2, -0.9, DARK, 0.06); R(c, 0.1, -1.0, 0.22, 0.14, SILVER); L(c, 0.45, 0, 0.9, 0.1, GREY, 0.06); wheels(c, -0.65, 0.65, 0.45, 0.2, 3); },
  zhurong: (c) => { R(c, -0.35, -0.1, 0.7, 0.3, SILVER); P(c, [-0.35, -0.1, -0.9, -0.7, -0.5, -0.8, -0.1, -0.1], PAN); P(c, [0.35, -0.1, 0.9, -0.7, 0.5, -0.8, 0.1, -0.1], PAN); L(c, 0, -0.1, 0, -0.75, DARK, 0.05); wheels(c, -0.55, 0.55, 0.38, 0.17, 3); },
  ingenuity: (c, t) => { R(c, -0.18, 0.0, 0.36, 0.3, GOLD); L(c, 0, 0, 0, -0.55, DARK, 0.05); rotor(c, 0, -0.45, t, 0); rotor(c, 0, -0.65, t, 1.6); R(c, -0.3, -0.1, 0.6, 0.1, PAN); for (const x of [-0.4, -0.15, 0.15, 0.4]) L(c, x * 0.4, 0.3, x, 0.7, DARK, 0.04); },
  insight: (c) => { R(c, -0.4, 0.2, 0.8, 0.14, GREY); L(c, -0.3, 0.2, -0.7, 0.6, DARK, 0.04); L(c, 0.3, 0.2, 0.7, 0.6, DARK, 0.04); E(c, -0.65, -0.3, 0.38, 0.38, PAN); E(c, 0.65, -0.3, 0.38, 0.38, PAN); C(c, -0.65, -0.3, 0.1, PANHI); C(c, 0.65, -0.3, 0.1, PANHI); R(c, -0.3, -0.1, 0.6, 0.3, SILVER); L(c, 0.1, 0.0, 0.35, 0.6, DARK, 0.05); },
  pioneer: (c) => { E(c, 0, -0.45, 0.8, 0.5, WHITE); P(c, [-0.28, -0.1, 0.28, -0.1, 0.4, 0.28, 0, 0.45, -0.4, 0.28], GREY); L(c, -0.3, 0.25, -0.95, 0.4, DARK, 0.04); R(c, -1.0, 0.33, 0.25, 0.14, DARK); L(c, 0.3, 0.25, 0.95, 0.4, DARK, 0.04); R(c, 0.75, 0.33, 0.25, 0.14, DARK); L(c, 0, 0.4, 0, 0.95, DARK, 0.04); },
  voyager: (c, t) => { E(c, 0, -0.55, 0.8, 0.28, WHITE); L(c, 0, -0.55, 0, -0.35, DARK, 0.04); P(c, [-0.22, -0.3, 0.22, -0.3, 0.3, 0.1, 0, 0.25, -0.3, 0.1], GOLD); L(c, 0.25, 0, 0.95, 0.35, DARK, 0.05); R(c, 0.7, 0.3, 0.24, 0.12, GREY); L(c, -0.25, 0, -0.95, -0.1, DARK, 0.04); R(c, -1.0, -0.16, 0.2, 0.12, GREY); L(c, 0, 0.2, 0.2, 0.95, DARK, 0.04); C(c, 0.2, 0.95, 0.08, SILVER); C(c, 0.05 + Math.sin(t) * 0.02, 0.1, 0.05, TEAL); },
  galileo: (c) => { P(c, [0, -0.15, 0.85, -0.95, -0.85, -0.95], "rgba(235,235,225,.6)"); L(c, 0, -0.15, 0, -0.95, DARK, 0.04); R(c, -0.2, -0.1, 0.4, 0.4, GOLD); L(c, -0.2, 0.1, -0.9, 0.3, DARK, 0.05); L(c, 0.2, 0.1, 0.9, 0.3, DARK, 0.05); R(c, -1.0, 0.25, 0.2, 0.14, GREY); R(c, 0.8, 0.25, 0.2, 0.14, GREY); C(c, 0, 0.55, 0.22, SILVER); },
  cassini: (c) => { E(c, -0.1, -0.7, 0.62, 0.34, WHITE, -0.25); R(c, -0.2, -0.45, 0.4, 0.8, GOLD); L(c, 0.2, -0.1, 0.95, -0.35, DARK, 0.05); R(c, 0.78, -0.45, 0.18, 0.1, GREY); R(c, -0.12, 0.35, 0.24, 0.3, GREY); L(c, -0.2, 0.0, -0.5, 0.5, DARK, 0.05); C(c, -0.55, 0.55, 0.18, SILVER); },
  juno: (c) => { P(c, HEX, GREY); DISH(c, 0, -0.35, 0.34); PAN_(c, 0.4, -0.18, 0.55, 0.36, 4); PAN_(c, -0.95, -0.7, 0.4, 0.3, 3); PAN_(c, -0.95, 0.4, 0.4, 0.3, 3); L(c, -0.25, -0.2, -0.55, -0.55, DARK, 0.05); L(c, -0.25, 0.2, -0.55, 0.5, DARK, 0.05); },
  ulysses: bp("ulysses"),
  horizons: (c) => { P(c, TRI_NH, GOLD); E(c, 0, -0.55, 0.45, 0.2, WHITE); R(c, 0.38, 0.1, 0.4, 0.14, GREY); },
  clipper: bp("clipper"), juice: bp("juice"),
  lucy: (c) => { bus(c, B.lucy); C(c, -0.7, 0, 0.42, PAN); C(c, 0.7, 0, 0.42, PAN); C(c, -0.7, 0, 0.1, PANHI); C(c, 0.7, 0, 0.1, PANHI); },
  psyche: (c) => { bus(c, { bw: 0.14, bh: 0.2, dish: 0.2 }); P(c, [-0.14, -0.1, -0.85, -0.9, -0.55, -0.95, 0, -0.2], PAN); P(c, [-0.14, 0.1, -0.85, 0.9, -0.55, 0.95, 0, 0.2], PAN); P(c, [0.14, -0.1, 0.85, -0.9, 0.55, -0.95, 0, -0.2], PAN); P(c, [0.14, 0.1, 0.85, 0.9, 0.55, 0.95, 0, 0.2], PAN); },
  huygens: (c) => { E(c, 0, 0, 0.9, 0.4, DARK); E(c, 0, -0.1, 0.55, 0.28, GOLD); R(c, -0.05, -0.4, 0.1, 0.25, GREY); },
  near: bp("near"), hayabusa: bp("hayabusa"), osiris: bp("osiris"), rosetta: bp("rosetta"),
  giotto: (c) => { R(c, -0.4, -0.2, 0.8, 0.7, SILVER); E(c, 0, -0.35, 0.65, 0.25, WHITE); R(c, -0.4, 0.5, 0.8, 0.06, GOLD); L(c, 0, -0.5, 0, -0.9, DARK, 0.04); },
  impactor: bp("impactor"), stardust: bp("stardust"), dart: bp("dart"), dawn: bp("dawn"),
  hubble: (c) => { R(c, -0.8, -0.22, 1.3, 0.44, SILVER); R(c, 0.5, -0.26, 0.2, 0.52, GOLD); R(c, -0.95, -0.2, 0.15, 0.4, DARK); L(c, -0.8, -0.22, -0.4, -0.45, DARK, 0.04); PAN_(c, -0.15, -0.95, 0.2, 0.65, 3); PAN_(c, -0.15, 0.3, 0.2, 0.65, 3); R(c, -0.5, -0.22, 0.05, 0.44, BODY); E(c, 0.7, 0, 0.1, 0.24, BLACK); },
  jwst: (c) => { P(c, SHIELD_JWST, "rgba(190,180,230,.75)"); L(c, 0, 0.1, 0, 0.98, "rgba(255,255,255,.4)", 0.02); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; C(c, Math.cos(a) * 0.3, -0.3 + Math.sin(a) * 0.3, 0.17, GOLD); } C(c, 0, -0.3, 0.17, GOLD); L(c, 0, -0.1, 0, -0.45, DARK, 0.02); },
  chandra: (c) => { R(c, -0.9, -0.1, 1.6, 0.2, SILVER); R(c, 0.4, -0.15, 0.3, 0.3, GOLD); PAN_(c, -0.5, -0.95, 0.25, 0.8, 3); PAN_(c, -0.5, 0.15, 0.25, 0.8, 3); R(c, -0.95, -0.14, 0.12, 0.28, DARK); },
  spitzer: bp("spitzer"),
  kepler: (c) => { P(c, HEX, SILVER); R(c, -0.52, -0.6, 1.04, 0.14, GREY); PAN_(c, -0.9, 0.0, 0.4, 0.3, 3); PAN_(c, 0.5, 0.0, 0.4, 0.3, 3); DISH(c, 0, 0.55, 0.2); },
  tess: bp("tess"), fermi: bp("fermi"),
  gaia: (c) => { E(c, 0, 0.25, 0.95, 0.4, "rgba(150,170,210,.8)"); R(c, -0.28, -0.5, 0.56, 0.7, SILVER); E(c, 0, -0.5, 0.28, 0.12, GOLD); C(c, 0, 0.25, 0.1, GOLD); },
  planck: (c) => { P(c, PLANCK, SILVER); E(c, 0, 0.4, 0.62, 0.2, GREY); E(c, 0, -0.5, 0.35, 0.12, GOLD); R(c, -0.12, 0.55, 0.24, 0.3, DARK); },
  euclid: (c) => { R(c, -0.28, -0.5, 0.56, 0.8, SILVER); E(c, 0, 0.55, 0.9, 0.25, "rgba(150,170,210,.8)"); R(c, -0.28, -0.55, 0.56, 0.1, GOLD); },
  parker: (c) => { P(c, [-0.55, -0.9, 0.55, -0.9, 0.3, -0.5, -0.3, -0.5], WHITE); R(c, -0.12, -0.5, 0.24, 0.5, GOLD); R(c, -0.18, 0.0, 0.36, 0.3, SILVER); PAN_(c, -0.55, 0.0, 0.28, 0.14, 2); PAN_(c, 0.27, 0.0, 0.28, 0.14, 2); L(c, 0, 0.3, 0, 0.7, DARK, 0.04); DISH(c, 0, 0.75, 0.2); },
  solo: bp("solo"), soho: bp("soho"),
  roadster: (c) => { P(c, [-0.95, 0.15, -0.85, -0.1, -0.3, -0.18, -0.05, -0.45, 0.35, -0.45, 0.5, -0.15, 0.95, -0.05, 0.95, 0.15], RED); P(c, [-0.02, -0.4, 0.3, -0.4, 0.4, -0.15, -0.12, -0.15], "#cfe8ff"); C(c, 0.06, -0.5, 0.1, WHITE); C(c, -0.55, 0.2, 0.2, BLACK); C(c, 0.6, 0.2, 0.2, BLACK); C(c, -0.55, 0.2, 0.08, SILVER); C(c, 0.6, 0.2, 0.08, SILVER); },
};

export const SPRITE_FAMILIES = Object.keys(SPR) as Family[];
export function familyOf(id: string): Family | null {
  const c = CRAFT_BY_ID[id];
  if (c) return c.family;
  return (SPR as Record<string, Fn>)[id] ? (id as Family) : null;
}
/** Draw a craft sprite at (x, y); `scale` is the half-size in pixels; `t` is time in seconds (drives small animations). */
export function drawCraft(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, scale: number, t = 0): void {
  const fam = familyOf(id);
  if (!fam) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  SPR[fam](ctx, t);
  ctx.restore();
}
export const STATUS_COLOR: Record<string, string> = { active: GREEN, dormant: "#e3a445", lost: "#c46b5a", crashed: "#e36a4a", landed: "#8eb6c6", burned: "#ff9a5c", retired: "#8d948c" };
