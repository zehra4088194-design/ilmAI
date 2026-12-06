import { useEffect, useMemo, useRef, useState } from "react";
import { fmtDistLy, recessionKmS, C_KM_S, HUBBLE_RADIUS_GLY, OBSERVABLE_RADIUS_GLY, CMB_DISTANCE_GLY } from "@/modules/cosmos/cosmology";
import { EXOTICS, OBJECTS, PINS, TIERS, log10MetresFromMly, polar, type CosmosObj } from "@/modules/cosmos/data";
import { genWeb } from "@/modules/cosmos/web";
import { rng } from "@/modules/cosmos/rng";
import { MilkomedaSim, END_GYR } from "@/modules/cosmos/merger";
import { makeChirp } from "@/modules/cosmos/gw";
import { completeMission, countMission, useMissionVersion } from "@/modules/cosmos/missions";
import { drawGalaxy } from "./sprites";
import { CAPTIONS, VARIANTS, drawExotic } from "./exotics";
import { report } from "@/modules/campaign/events";
import { Badge, Btn, CodexBlock, LadderPanel, MissionsPanel, missionCount, st, useCanvasLoop, useReducedMotion, v, type DrawFn } from "./ui";

type Mode = "zoom" | "collide" | "zoo";
const TAU = Math.PI * 2;
const FONT = "12px Outfit, system-ui, sans-serif";
const MIN_LOG = Math.log10(0.0006); // deep galaxy close-ups (600 ly half-width); Milky Way hands off at 60,000 ly
const MAX_LOG = Math.log10(52000);
const MLY_M = 9.4607e15 * 1e6;

// ---------- static data (built lazily, once) ----------
type Item = CosmosObj & { x: number; y: number };
let ITEMS: Item[] | null = null;
let PINPOS: { id: string; name: string; d: number; x: number; y: number; exotic: string }[] | null = null;
let MEMBERS: Map<string, Float32Array> | null = null;
let FIELD: Float32Array | null = null;
let WEB: { cv: HTMLCanvasElement; L: number; rot: number }[] | null = null;
let CMB: { a: number; dr: number; hue: number; r: number }[] | null = null;

function statics() {
  if (ITEMS) return;
  ITEMS = OBJECTS.map((o) => ({ ...o, ...polar(o.d, o.ang) })).sort((a, b) => b.size - a.size);
  PINPOS = PINS.map((p) => ({ id: p.id, name: p.name, d: p.d, exotic: p.exotic, ...polar(p.d, p.ang) }));
  MEMBERS = new Map();
  for (const o of OBJECTS) {
    if (o.kind !== "cluster") continue;
    const r = rng(o.id.length * 131 + o.d);
    const n = o.members ?? 100;
    const f = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const rad = Math.pow(r.next(), 1.6);
      const th = r.next() * TAU;
      f[i * 2] = Math.cos(th) * rad * 0.8 * (1 + 0.3 * r.gauss() * 0.3);
      f[i * 2 + 1] = Math.sin(th) * rad * 0.55;
    }
    MEMBERS.set(o.id, f);
  }
  const r = rng(77);
  FIELD = new Float32Array(120);
  for (let i = 0; i < 60; i++) {
    const near = r.next() < 0.5;
    const cxm = near ? 0 : polar(2.54, 40).x;
    const cym = near ? 0 : polar(2.54, 40).y;
    const rad = (near ? 0.15 : 0.12) + Math.abs(r.gauss()) * (near ? 0.45 : 0.4);
    const th = r.next() * TAU;
    FIELD[i * 2] = cxm + Math.cos(th) * rad;
    FIELD[i * 2 + 1] = cym + Math.sin(th) * rad;
  }
  const rc = rng(5);
  CMB = Array.from({ length: 700 }, () => ({ a: rc.next() * TAU, dr: rc.next(), hue: rc.next() < 0.5 ? 215 + rc.next() * 30 : 8 + rc.next() * 35, r: 1 + rc.next() * 3 }));
}

function webLayers() {
  if (WEB) return WEB;
  WEB = [
    { seed: 3, L: 6000, rot: 0 },
    { seed: 12, L: 8500, rot: 0.9 },
    { seed: 29, L: 12000, rot: 2.1 },
  ].map(({ seed, L, rot }) => {
    const S = 1024;
    const cv = document.createElement("canvas");
    cv.width = cv.height = S;
    const c = cv.getContext("2d");
    if (c) {
      const web = genWeb(seed, 3600, 26);
      c.fillStyle = "#000";
      c.fillRect(0, 0, S, S);
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round";
      for (const [ia, ib] of web.edges) {
        const a = web.nodes[ia], b = web.nodes[ib];
        c.strokeStyle = "rgba(90,120,200,0.10)";
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(((a.x + 1) / 2) * S, ((a.y + 1) / 2) * S);
        c.lineTo(((b.x + 1) / 2) * S, ((b.y + 1) / 2) * S);
        c.stroke();
      }
      for (let i = 0; i < web.x.length; i++) {
        const x = ((web.x[i] + 1) / 2) * S, y = ((web.y[i] + 1) / 2) * S, wgt = web.w[i];
        const rr = 1.2 + wgt * 3.2;
        const g = c.createRadialGradient(x, y, 0, x, y, rr * 2);
        g.addColorStop(0, wgt > 0.6 ? "rgba(255,226,180,0.85)" : "rgba(190,210,255,0.6)");
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - rr * 2, y - rr * 2, rr * 4, rr * 4);
      }
    }
    return { cv, L, rot };
  });
  return WEB;
}

const band = (l: number, lo: number, hi: number) => {
  const f = 0.4;
  if (l < lo - f || l > hi + f) return 0;
  if (l < lo) return (l - (lo - f)) / f;
  if (l > hi) return 1 - (l - hi) / f;
  return 1;
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ---------- zoom view ----------
type Sel = { kind: "obj" | "pin"; id: string } | null;
type Hit = { id: string; kind: "obj" | "pin"; x: number; y: number; r: number };

function ZoomView(p: { onZoo: (id: string) => void; onView: (exp: number) => void; cmd: { exp: number; n: number } | null }) {
  const reduced = useReducedMotion();
  const start = Math.log10(TIERS[1].r);
  const target = useRef(start);
  const cur = useRef(reduced ? start : Math.log10(TIERS[0].r));
  const [uiLog, setUiLog] = useState(cur.current);
  const [sel, setSel] = useState<Sel>(null);
  const selRef = useRef<Sel>(null);
  selRef.current = sel;
  const [tg, setTg] = useState({ labels: true, hubble: true, edge: true });
  const tgRef = useRef(tg);
  tgRef.current = tg;
  const hits = useRef<Hit[]>([]);
  const off = useRef({ x: 0, y: 0 }); // pan, in Mly: where the Milky Way sits relative to the screen centre
  const sRef = useRef(1);
  const sizeRef = useRef({ w: 1, h: 1 });
  const nHits = useRef(0);
  const rects = useRef<number[]>([]);
  const lastUi = useRef(0);
  const visited = useRef<Set<string>>(new Set());

  useMemo(() => statics(), []);

  useEffect(() => {
    if (p.cmd) {
      const mly = Math.pow(10, p.cmd.exp) / MLY_M;
      target.current = Math.max(MIN_LOG, Math.min(MAX_LOG, Math.log10(mly)));
      if (reduced) cur.current = target.current;
    }
  }, [p.cmd, reduced]);

  // [merge:zoom-world] scroll zooms toward the cursor (so you can dive into Andromeda or any galaxy) and drag pans.
  // Returning false hands the scroll to the zoom world: zooming in at the Milky Way's size goes down to the galaxy view.
  const scrollZoom = (d: number, fx: number, fy: number): boolean => {
    const { w, h } = sizeRef.current;
    const sOf = (l: number) => Math.min(w, h * 0.95) / (2 * Math.pow(10, l));
    const l0 = target.current, dl = -Math.log10(Math.exp(-d * 1.09));
    const o = off.current;
    // Only the Milky Way connects to our Galaxy scene. A galaxy such as M31,
    // M33 or M87 remains a zoomable destination rather than jumping home.
    const mwX = w / 2 + o.x * sOf(l0), mwY = h * 0.43 + o.y * sOf(l0);
    const onMilkyWay = Math.hypot(fx - mwX, fy - mwY) < Math.max(45, Math.min(w, h) * 0.18);
    if (dl < 0 && l0 <= Math.log10(0.06) + 0.003 && onMilkyWay) return false;
    const l1 = Math.max(MIN_LOG, Math.min(MAX_LOG, l0 + dl));
    if (l1 === l0) return true;
    const s0 = sOf(l0), s1 = sOf(l1);
    // Preserve the world point under the cursor in both directions, at every scale.
    const px = (fx - (w / 2 + o.x * s0)) / s0, py = (fy - (h * 0.43 + o.y * s0)) / s0; // Mly under the focus
    o.x = (fx - w / 2) / s1 - px;
    o.y = (fy - h * 0.43) / s1 - py;
    target.current = l1;
    cur.current = l1;
    return true;
  };
  const scrollRef = useRef(scrollZoom);
  scrollRef.current = scrollZoom;
  useEffect(() => {
    const w = window as unknown as { __apsisScroll?: Record<string, (d: number, x: number, y: number) => boolean>; __apsisCosmos?: unknown };
    if (window.__apsisEntry?.id === "cosmos:universe" && window.__apsisEntry.direction === "out") {
      target.current = cur.current = Math.log10(0.16); // matches the wide Milky Way view, without an automatic camera flight
    }
    const scroll = (d: number, fx: number, fy: number) => scrollRef.current(d, fx, fy);
    const debug = {
      get l() { return cur.current; }, get ox() { return off.current.x; }, get oy() { return off.current.y; },
      hit: (id: string) => hits.current.slice(0, nHits.current).find((x) => x.id === id),
      ids: () => hits.current.slice(0, nHits.current).map((x) => x.id),
    };
    (w.__apsisScroll ??= {})["cosmos:universe"] = scroll;
    w.__apsisCosmos = debug;
    return () => {
      if (w.__apsisScroll?.["cosmos:universe"] === scroll) delete w.__apsisScroll["cosmos:universe"];
      if (w.__apsisCosmos === debug) delete w.__apsisCosmos;
    };
  }, []);

  const draw: DrawFn = (c, w, h, dt, time) => {
    const d = target.current - cur.current;
    cur.current = reduced || Math.abs(d) < 5e-4 ? target.current : cur.current + d * Math.min(1, dt * 5);
    const l = cur.current;
    const R = Math.pow(10, l);
    const s = Math.min(w, h * 0.95) / (2 * R);
    sRef.current = s;
    sizeRef.current = { w, h };
    const po = off.current;
    const cx = w / 2 + po.x * s, cy = h * 0.43 + po.y * s;
    const T = tgRef.current;
    c.fillStyle = "#02030a";
    c.fillRect(0, 0, w, h);
    c.textBaseline = "middle";
    c.font = FONT;
    nHits.current = 0;
    rects.current.length = 0;
    const addHit = (id: string, kind: "obj" | "pin", x: number, y: number, r: number) => {
      let hh = hits.current[nHits.current];
      if (!hh) hh = hits.current[nHits.current] = { id, kind, x, y, r };
      else { hh.id = id; hh.kind = kind; hh.x = x; hh.y = y; hh.r = r; }
      nHits.current++;
    };
    const label = (text: string, x: number, y: number, col = "rgba(225,230,240,0.92)", align: CanvasTextAlign = "left", force = false) => {
      if (!T.labels && !force) return;
      const tw = c.measureText(text).width;
      const bx = align === "center" ? x - tw / 2 : align === "right" ? x - tw : x;
      const rr = rects.current;
      if (!force) for (let i = 0; i < rr.length; i += 4) if (bx < rr[i] + rr[i + 2] && bx + tw > rr[i] && y - 7 < rr[i + 1] + 14 && y + 7 > rr[i + 1]) return;
      rr.push(bx, y - 7, tw, 14);
      c.textAlign = "left";
      c.strokeStyle = "rgba(2,3,10,0.85)";
      c.lineWidth = 3;
      c.strokeText(text, bx, y);
      c.fillStyle = col;
      c.fillText(text, bx, y);
    };

    // cosmic web background
    const webA = smooth(2.75, 3.6, l);
    if (webA > 0.01) {
      c.globalCompositeOperation = "lighter";
      c.globalAlpha = webA * 0.9;
      for (const lay of webLayers()) {
        const pat = c.createPattern(lay.cv, "repeat");
        if (!pat) continue;
        const k = (lay.L * s) / lay.cv.width;
        pat.setTransform(new DOMMatrix().translate(cx, cy).rotate((lay.rot * 180) / Math.PI).scale(k));
        c.fillStyle = pat;
        c.fillRect(0, 0, w, h);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
    }

    // regions, voids, walls
    for (const o of ITEMS!) {
      if (o.kind === "galaxy" || o.kind === "cluster" || o.kind === "marker") continue;
      const a = band(l, Math.log10(Math.max(o.minR, 0.01)), Math.log10(o.maxR));
      if (a <= 0.02) continue;
      const x = cx + o.x * s, y = cy + o.y * s, rad = (o.size / 2) * s;
      if (rad < 5) continue;
      c.globalAlpha = a;
      if (o.kind === "wall") {
        const ang = ((o.ang + 90) * Math.PI) / 180;
        c.strokeStyle = "rgba(150,190,255,0.55)";
        c.lineWidth = 2.5;
        c.setLineDash(o.note ? [6, 6] : []);
        c.beginPath();
        c.moveTo(x - Math.cos(ang) * rad, y - Math.sin(ang) * rad);
        c.lineTo(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad);
        c.stroke();
        c.setLineDash([]);
      } else {
        if (o.kind === "void") {
          const g = c.createRadialGradient(x, y, 0, x, y, rad);
          g.addColorStop(0, "rgba(2,3,10,0.9)");
          g.addColorStop(0.8, "rgba(2,3,10,0.6)");
          g.addColorStop(1, "rgba(2,3,10,0)");
          c.fillStyle = g;
          c.beginPath();
          c.arc(x, y, rad, 0, TAU);
          c.fill();
        }
        c.strokeStyle = o.kind === "void" ? "rgba(160,140,200,0.55)" : "rgba(110,200,190,0.5)";
        c.lineWidth = 1.5;
        c.setLineDash([7, 6]);
        c.beginPath();
        c.arc(x, y, rad, 0, TAU);
        c.stroke();
        c.setLineDash([]);
      }
      if (Math.abs(x - cx) < w && Math.abs(y - cy) < h) {
        label(o.name + (o.note?.startsWith("DISPUTED") ? " (disputed)" : ""), x, o.kind === "wall" ? y : y - Math.min(rad, 4000) - 10 > 20 ? y - Math.min(rad, 4000) - 10 : y, o.kind === "void" ? "rgba(200,185,235,0.95)" : "rgba(130,225,210,0.95)", "center");
        addHit(o.id, "obj", x, y, Math.max(14, Math.min(rad, 60)));
      }
      c.globalAlpha = 1;
    }

    // faint Local-Group dwarfs
    const fa = band(l, -1, 1.1) * 0.8;
    if (fa > 0.02 && FIELD) {
      c.fillStyle = `rgba(190,200,225,${fa * 0.7})`;
      for (let i = 0; i < FIELD.length; i += 2) c.fillRect(cx + FIELD[i] * s - 1, cy + FIELD[i + 1] * s - 1, 2, 2);
    }

    // clusters and galaxies
    for (const o of ITEMS!) {
      if (o.kind !== "cluster" && o.kind !== "galaxy") continue;
      const x = cx + o.x * s, y = cy + o.y * s;
      // Deep zoom: preserve the galaxy beneath the camera, even below the
      // coarse-map visibility band where its sprite used to vanish.
      const deepGalaxy = o.kind === "galaxy" && l < Math.log10(Math.max(o.minR, 0.01))
        && x > -1500 && y > -1500 && x < w + 1500 && y < h + 1500;
      const a = deepGalaxy ? 1 : band(l, Math.log10(Math.max(o.minR, 0.01)), Math.log10(o.maxR));
      if (a <= 0.02) continue;
      if (x < -1500 || y < -1500 || x > w + 1500 || y > h + 1500) continue;
      if (o.kind === "cluster") {
        const rad = (o.size / 2) * s;
        c.globalCompositeOperation = "lighter";
        const gr = Math.max(rad, 9);
        const g = c.createRadialGradient(x, y, 0, x, y, gr * 1.5);
        g.addColorStop(0, `rgba(255,215,160,${0.5 * a})`);
        g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g;
        c.fillRect(x - gr * 1.5, y - gr * 1.5, gr * 3, gr * 3);
        const m = MEMBERS!.get(o.id);
        if (m && rad > 10) {
          c.fillStyle = `rgba(255,236,205,${0.85 * a})`;
          for (let i = 0; i < m.length; i += 2) c.fillRect(x + m[i] * rad, y + m[i + 1] * rad, 1.6, 1.6);
        }
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = a;
        label(o.name, x + Math.max(rad, 8) + 4, y, "rgba(255,225,185,0.95)");
        c.globalAlpha = 1;
        addHit(o.id, "obj", x, y, Math.max(16, Math.min(rad, 60)));
      } else if (o.gtype) {
        const minPx = o.gtype === "dwarf" ? 6 : o.size >= 0.05 ? 22 : 12;
        const px = Math.max(minPx, Math.min(1500, o.size * s)); // large: you can dive into Andromeda and see its disc
        c.globalCompositeOperation = "lighter";
        drawGalaxy(c, o.gtype, x, y, px, o.tilt ?? 1, o.rot ?? 0, a);
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = a;
        label(o.name, x + px / 2 * 0.7 + 5, y + px * 0.18, "rgba(225,232,255,0.95)");
        c.globalAlpha = 1;
        addHit(o.id, "obj", x, y, Math.max(14, px / 2));
        if (o.id === "mw" && l < 2.2) {
          c.strokeStyle = "rgba(227,164,69,0.9)";
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(x + px * 0.17, y + px * 0.02, 4, 0, TAU);
          c.stroke();
          if (l < 0.2) label("You are here (Sun)", x + px * 0.17 + 8, y + px * 0.02 - 10, "rgba(227,164,69,1)", "left", true);
        }
      }
    }

    // markers (far galaxies/quasars)
    for (const o of ITEMS!) {
      if (o.kind !== "marker") continue;
      const a = band(l, Math.log10(o.minR), Math.log10(o.maxR));
      if (a <= 0.02) continue;
      const x = cx + o.x * s, y = cy + o.y * s;
      c.strokeStyle = `rgba(255,215,140,${a})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(x, y, 5, 0, TAU);
      c.stroke();
      c.globalAlpha = a;
      label(o.name, x + 9, y, "rgba(255,225,170,0.95)");
      c.globalAlpha = 1;
      addHit(o.id, "obj", x, y, 16);
    }

    // exotic pins
    for (const pn of PINPOS!) {
      if (R < pn.d * 0.9 || R > pn.d * 60 + 0.5) continue;
      const x = cx + pn.x * s, y = cy + pn.y * s;
      if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue;
      const on = selRef.current?.id === pn.id;
      c.fillStyle = on ? "#fff" : "#e3a445";
      c.beginPath();
      c.moveTo(x, y - 6);
      c.lineTo(x + 5, y);
      c.lineTo(x, y + 6);
      c.lineTo(x - 5, y);
      c.fill();
      if (R < pn.d * 12 + 0.3 || on) label(pn.name, x + 9, y, "rgba(255,205,120,1)");
      addHit(pn.id, "pin", x, y, 16);
    }

    // horizon, Hubble sphere, CMB shell
    if (l > 3.9) {
      const a = smooth(3.9, 4.4, l);
      const Rh = OBSERVABLE_RADIUS_GLY * 1000 * s;
      if (T.edge) {
        const Rc = CMB_DISTANCE_GLY * 1000 * s;
        c.fillStyle = `rgba(14,8,30,${0.7 * a})`;
        c.beginPath();
        c.rect(0, 0, w, h);
        c.arc(cx, cy, Rh, 0, TAU, true);
        c.fill("evenodd");
        c.globalCompositeOperation = "lighter";
        const ring = c.createRadialGradient(cx, cy, Math.max(1, Rc - 4), cx, cy, Rh + 4);
        ring.addColorStop(0, "rgba(255,150,80,0)");
        ring.addColorStop(0.5, `rgba(255,150,80,${0.5 * a})`);
        ring.addColorStop(1, "rgba(255,150,80,0)");
        c.fillStyle = ring;
        c.beginPath();
        c.arc(cx, cy, Rh + 4, 0, TAU);
        c.fill();
        if (Rh - Rc > 2) for (const b of CMB!) {
          const rr = Rc + (Rh - Rc) * b.dr;
          const bx = cx + Math.cos(b.a) * rr, by = cy + Math.sin(b.a) * rr;
          if (bx < -10 || by < -10 || bx > w + 10 || by > h + 10) continue;
          c.fillStyle = `hsla(${b.hue},90%,60%,${0.22 * a})`;
          c.beginPath();
          c.arc(bx, by, b.r * 0.9, 0, TAU);
          c.fill();
        }
        c.globalCompositeOperation = "source-over";
        c.strokeStyle = `rgba(255,190,140,${0.8 * a})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(cx, cy, Rh, 0, TAU);
        c.stroke();
        c.globalAlpha = a;
        label("Edge of the observable universe · 46.5 billion ly", cx, cy - Rh - 12 > 24 ? cy - Rh - 12 : cy - Rh + 14, "rgba(255,205,160,1)", "center", true);
        label("Cosmic microwave background (≈45 Gly)", cx, cy - Rc + 28, "rgba(255,190,130,0.95)", "center");
        label("Beyond: not observable (yet)", cx, cy + Rh + 16 < h - 20 ? cy + Rh + 16 : cy + Rh - 16, "rgba(190,170,230,0.9)", "center");
        c.globalAlpha = 1;
      }
      if (T.hubble) {
        const Rb = HUBBLE_RADIUS_GLY * 1000 * s;
        c.strokeStyle = `rgba(110,200,190,${0.75 * a})`;
        c.lineWidth = 1.2;
        c.setLineDash([5, 6]);
        c.beginPath();
        c.arc(cx, cy, Rb, 0, TAU);
        c.stroke();
        c.setLineDash([]);
        c.globalAlpha = a;
        label("Hubble radius c/H₀ ≈ 14.5 Gly: expansion beats c beyond it", cx, cy + Rb + 14, "rgba(130,225,210,1)", "center");
        c.globalAlpha = 1;
      }
    }
    // our position
    if (l > 0.3) {
      c.fillStyle = "#e3a445";
      c.beginPath();
      c.arc(cx, cy, l > 2.5 ? 2.5 : 3, 0, TAU);
      c.fill();
    }
    const sl = selRef.current;
    if (sl) {
      for (let i = 0; i < nHits.current; i++) {
        const hh = hits.current[i];
        if (hh.id === sl.id) {
          c.strokeStyle = "#fff";
          c.lineWidth = 1.5;
          c.setLineDash([3, 3]);
          c.lineDashOffset = -time * 8;
          c.beginPath();
          c.arc(hh.x, hh.y, hh.r + 5, 0, TAU);
          c.stroke();
          c.setLineDash([]);
        }
      }
    }
    // UI sync (throttled) and Grand Tour mission
    if (time - lastUi.current > 0.1) {
      lastUi.current = time;
      setUiLog(l);
      p.onView(log10MetresFromMly(R));
      for (const t of TIERS) if (Math.abs(l - Math.log10(t.r)) < 0.12 && !visited.current.has(t.id)) {
        visited.current.add(t.id);
        countMission("cosmos:m-tour", t.id, TIERS.length);
      }
    }
  };
  const ref = useCanvasLoop(draw);

  // wheel / pinch / tap
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0, moved = 0, down = { x: 0, y: 0 };
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = cv.getBoundingClientRect(); scrollRef.current(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? cv.clientHeight : 1) * 0.0011, e.clientX - r.left, e.clientY - r.top); };
    const pd = (e: PointerEvent) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      cv.setPointerCapture?.(e.pointerId);
      if (pts.size === 1) { moved = 0; down = { x: e.clientX, y: e.clientY }; }
      if (pts.size === 2) { moved = 99; const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const pm = (e: PointerEvent) => {
      const previous = pts.get(e.pointerId);
      if (!previous) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      moved = Math.max(moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
      if (pts.size === 1 && moved > 4) { off.current.x += (e.clientX - previous.x) / sRef.current; off.current.y += (e.clientY - previous.y) / sRef.current; } // drag pans
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const dd = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0 && dd > 0) {
          const rect = cv.getBoundingClientRect();
          scrollRef.current(-Math.log(dd / pinch) * 1.6, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
        }
        pinch = dd;
        moved = 99;
      }
    };
    const pu = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      const was = pts.size;
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      if (e.type !== "pointercancel" && was === 1 && moved < 8) {
        const r = cv.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        let best: Hit | null = null, bd = 1e9;
        for (let i = 0; i < nHits.current; i++) {
          const hh = hits.current[i];
          const dd = Math.hypot(hh.x - x, hh.y - y);
          if (dd < Math.max(22, hh.r) && dd < bd) { bd = dd; best = hh; }
        }
        if (best) {
          setSel({ kind: best.kind, id: best.id });
          if (best.id === "m31") completeMission("cosmos:m-neighbour");
        } else setSel(null);
      }
    };
    cv.addEventListener("wheel", wheel, { passive: false });
    cv.addEventListener("pointerdown", pd);
    cv.addEventListener("pointermove", pm);
    cv.addEventListener("pointerup", pu);
    cv.addEventListener("pointercancel", pu);
    return () => {
      cv.removeEventListener("wheel", wheel);
      cv.removeEventListener("pointerdown", pd);
      cv.removeEventListener("pointermove", pm);
      cv.removeEventListener("pointerup", pu);
      cv.removeEventListener("pointercancel", pu);
    };
  }, [ref]);

  const R = Math.pow(10, uiLog);
  const vel = recessionKmS(R);
  const obj = sel?.kind === "obj" ? OBJECTS.find((o) => o.id === sel.id) : undefined;
  const pin = sel?.kind === "pin" ? PINS.find((q) => q.id === sel.id) : undefined;
  const lightYears = R * 1e6;
  const hubbleText = R < 20 ? "Bound by gravity: no cosmic expansion at this scale." : vel > C_KM_S ? `Hubble-law speed at the view edge ≈ ${(vel / C_KM_S).toFixed(1)}× c. Allowed: it is space expanding, not motion through space.` : `Hubble-law speed at the view edge ≈ ${vel < 1e4 ? vel.toFixed(0) : (vel / 1000).toFixed(0) + ",000"} km/s.`;
  return (
    <>
      <canvas ref={ref} style={{ ...st.fill, touchAction: "none" }} aria-label="Map of the universe from the Milky Way's neighbourhood out to the edge of the observable universe. Pinch or use the slider to zoom." />
      <div style={st.sheet}>
        {obj || pin ? (
          <div style={st.card}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <strong>{obj?.name ?? pin?.name}</strong>
              <button type="button" aria-label="Close details" onClick={() => setSel(null)} style={{ minHeight: 44, minWidth: 44, background: "none", border: 0, color: v("muted"), font: "inherit" }}>✕</button>
            </div>
            {obj ? (
              <>
                <div style={st.muted}>
                  {obj.d > 0 ? `${fmtDistLy(obj.d * 1e6)} from the Milky Way` : "Our home"}
                  {obj.size > 0 ? ` · ${fmtDistLy(obj.size * 1e6)} across` : ""}
                </div>
                <div style={{ marginTop: 4 }}>{obj.blurb}</div>
                {obj.note ? <div style={{ marginTop: 4 }}><Badge>{obj.note.startsWith("DISPUTED") ? "Disputed" : "Schematic"}</Badge> <span style={st.muted}>{obj.note}</span></div> : null}
                <CodexBlock key={obj.id} id={obj.codex} />
              </>
            ) : pin ? (
              <>
                <div style={st.muted}>{fmtDistLy(pin.d * 1e6)} from the Milky Way</div>
                <div style={{ marginTop: 6 }}><Btn onClick={() => p.onZoo(pin.exotic)} active>Open in Exotic Zoo →</Btn></div>
              </>
            ) : null}
          </div>
        ) : null}
        <div style={st.scrollX}>
          {TIERS.map((t) => (
            <Btn key={t.id} active={Math.abs(uiLog - Math.log10(t.r)) < 0.12} title={t.blurb} onClick={() => { target.current = Math.log10(t.r); if (reduced) cur.current = target.current; }}>{t.label}</Btn>
          ))}
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ ...st.muted, minWidth: 34 }}>Zoom</span>
          <input type="range" aria-label="Zoom level (logarithmic)" min={MIN_LOG} max={MAX_LOG} step={0.005} value={uiLog} onChange={(e) => { const x = parseFloat(e.target.value); target.current = x; cur.current = x; setUiLog(x); }} style={{ flex: 1, accentColor: "#e3a445", minHeight: 44 }} />
        </label>
        <div style={st.muted}>
          View half-width <b style={{ color: v("fg") }}>{fmtDistLy(lightYears)}</b> · light needs {fmtDistLy(lightYears).replace(" ly", " years").replace(" kly", " thousand years").replace(" Mly", " million years").replace(" Gly", " billion years")} to reach the edge. {hubbleText}
        </div>
        <div style={st.scrollX}>
          <Btn active={tg.labels} onClick={() => setTg({ ...tg, labels: !tg.labels })}>Labels</Btn>
          <Btn active={tg.hubble} onClick={() => setTg({ ...tg, hubble: !tg.hubble })}>Hubble sphere</Btn>
          <Btn active={tg.edge} onClick={() => setTg({ ...tg, edge: !tg.edge })}>Horizon &amp; CMB</Btn>
        </div>
        <div style={st.muted}>Schematic 2D map: distances to named objects are real, directions are arbitrary, small galaxies are drawn larger than life, and the web/filler galaxies are procedural.</div>
      </div>
    </>
  );
}

// ---------- Andromeda collision ----------
function CollideView(p: { onView: (exp: number) => void }) {
  const reduced = useReducedMotion();
  const sim = useRef<MilkomedaSim | null>(null);
  if (!sim.current) sim.current = new MilkomedaSim();
  const [t, setT] = useState(0);
  const tRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const playRef = useRef(false);
  playRef.current = playing;
  const merged = t >= 7;
  useEffect(() => {
    if (merged) report("merge-galaxies");
  }, [merged]);
  const [speed, setSpeed] = useState(0.5);
  const speedRef = useRef(0.5);
  speedRef.current = speed;
  const [sep, setSep] = useState(770);
  const wRef = useRef(900);
  const trail = useRef(new Float32Array(360));
  const nTrail = useRef(0);
  const prevT = useRef(0);
  const last = useRef(0);
  useEffect(() => { setPlaying(!reduced); }, [reduced]);

  const draw: DrawFn = (c, w, h, dt, time) => {
    const S = sim.current!;
    if (playRef.current) {
      tRef.current = Math.min(END_GYR, tRef.current + speedRef.current * dt);
      if (tRef.current >= END_GYR) setPlaying(false);
    }
    if (Math.abs(tRef.current - prevT.current) > 0.2) nTrail.current = 0;
    prevT.current = tRef.current;
    S.seek(tRef.current);
    const sp = S.separation();
    const wt = Math.max(150, Math.min(1100, sp * 1.35 + 130));
    wRef.current += (wt - wRef.current) * Math.min(1, dt * 3);
    const s = Math.min(w, h * 0.95) / wRef.current;
    const cx = w / 2, cy = h * 0.42;
    c.fillStyle = "#02030a";
    c.fillRect(0, 0, w, h);
    const px = (x: number) => cx + x * s;
    const py = (y: number) => cy + y * s;
    c.globalCompositeOperation = "lighter";
    for (const [i0, i1, col, cc] of [[0, S.n1, "rgba(150,190,255,0.8)", 0], [S.n1, S.n, "rgba(255,200,140,0.7)", 4]] as [number, number, string, number][]) {
      const gx = px(S.c[cc]), gy = py(S.c[cc + 1]);
      const gr = Math.max(12, 14 * s * 3);
      const g = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, cc ? "rgba(255,225,170,0.35)" : "rgba(200,225,255,0.35)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      c.fillStyle = col;
      for (let i = i0; i < i1; i++) c.fillRect(px(S.x[i]), py(S.y[i]), 1.5, 1.5);
    }
    c.globalCompositeOperation = "source-over";
    // the Sun stand-in and its trail
    const sx = px(S.x[S.sun]), sy = py(S.y[S.sun]);
    if (playRef.current && time - last.current > 0.05) {
      last.current = time;
      const tr = trail.current;
      if (nTrail.current >= 180) { tr.copyWithin(0, 2); nTrail.current = 179; }
      tr[nTrail.current * 2] = S.x[S.sun];
      tr[nTrail.current * 2 + 1] = S.y[S.sun];
      nTrail.current++;
    }
    if (tRef.current < 0.01) nTrail.current = 0;
    c.strokeStyle = "rgba(227,164,69,0.45)";
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 0; i < nTrail.current; i++) {
      const x = px(trail.current[i * 2]), y = py(trail.current[i * 2 + 1]);
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.strokeStyle = "#e3a445";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(sx, sy, 5, 0, TAU);
    c.stroke();
    c.font = FONT;
    c.fillStyle = "#e3a445";
    c.textBaseline = "middle";
    c.fillText("Sun (stand-in)", sx + 9, sy - 9);
    c.fillStyle = "rgba(190,215,255,0.9)";
    c.fillText("Milky Way", px(S.c[0]) + 10, py(S.c[1]) - 14 > 20 ? py(S.c[1]) - 14 : 20);
    c.fillStyle = "rgba(255,215,160,0.9)";
    c.fillText("Andromeda", px(S.c[4]) + 10, py(S.c[5]) - 14 > 20 ? py(S.c[5]) + 14 : 20);
    // scale bar
    const bar = wRef.current > 600 ? 200 : wRef.current > 250 ? 50 : 20;
    c.strokeStyle = "rgba(220,225,235,0.8)";
    c.beginPath();
    c.moveTo(14, 118);
    c.lineTo(14 + bar * s, 118);
    c.stroke();
    c.fillStyle = "rgba(220,225,235,0.9)";
    c.fillText(`${bar} kpc (${(bar * 3.26).toFixed(0)} kly)`, 14, 106);
    if (time - lastUiT.current > 0.1) {
      lastUiT.current = time;
      setT(tRef.current);
      setSep(sp);
      p.onView(Math.log10(wRef.current * 3.0857e19 * 0.5));
      if (tRef.current > 6) completeMission("cosmos:m-milkomeda");
    }
  };
  const lastUiT = useRef(0);
  const ref = useCanvasLoop(draw);
  const phase = t < 3.2 ? "Approaching at ~110 km/s" : t < 4.6 ? "First close pass: tidal tails are flung out" : t < 5.8 ? "Galaxies swing apart and fall back" : t < 7 ? "Final merger: the discs are destroyed" : "Merged: one giant elliptical, 'Milkomeda'";
  return (
    <>
      <canvas ref={ref} style={st.fill} aria-label="Simulation of the Milky Way and Andromeda colliding over the next 8 billion years" />
      <div style={st.sheet}>
        <div style={st.card}>
          <strong>+{t.toFixed(2)} billion years</strong> · centres {sep < 1000 ? `${sep.toFixed(0)} kpc` : ""} apart
          <div style={st.muted}>{phase}</div>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ ...st.muted, minWidth: 34 }}>Time</span>
          <input type="range" aria-label="Time from now (billions of years)" min={0} max={END_GYR} step={0.01} value={t} onChange={(e) => { const x = parseFloat(e.target.value); tRef.current = x; setT(x); }} style={{ flex: 1, accentColor: "#e3a445", minHeight: 44 }} />
        </label>
        <div style={st.scrollX}>
          <Btn active={playing} onClick={() => { if (tRef.current >= END_GYR) { tRef.current = 0; } setPlaying(!playing); }}>{playing ? "❚❚ Pause" : "▶ Play"}</Btn>
          <Btn onClick={() => { tRef.current = 0; setT(0); }}>↺ Now</Btn>
          {[0.25, 0.5, 1, 2].map((x) => <Btn key={x} active={speed === x} onClick={() => setSpeed(x)}>{x} Gyr/s</Btn>)}
        </div>
        <div style={st.muted}>
          Illustrative model: two softened halos with 3,000 test stars and simple dynamical friction, tuned to published timings (first pass ≈ 4 Gyr, merger ≈ 6 Gyr). Real disc tilts differ and the future is uncertain: a 2025 study put the odds of a merger within 10 Gyr near 50%. Stars almost never collide.
        </div>
      </div>
    </>
  );
}

// ---------- exotic zoo ----------
function playChirp(): () => void {
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AC = w.AudioContext ?? w.webkitAudioContext;
  if (!AC) return () => {};
  let ctx: AudioContext;
  try { ctx = new AC(); } catch { return () => {}; }
  void ctx.resume().catch(() => {});
  const ch = makeChirp();
  const dur = ch.t[ch.t.length - 1];
  const t0 = ctx.currentTime + 0.05;
  for (const [mul, vol] of [[1, 0.35], [2, 0.18]] as [number, number][]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueCurveAtTime(ch.f.map((x) => x * mul), t0, dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol * 0.3, t0 + dur * 0.1);
    g.gain.linearRampToValueAtTime(vol, t0 + (ch.t[ch.mergeIndex] ?? dur * 0.8));
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  const close = () => { if (ctx.state !== "closed") void ctx.close().catch(() => {}); };
  const timer = window.setTimeout(close, (dur + 0.5) * 1000);
  completeMission("cosmos:m-chirp");
  return () => { clearTimeout(timer); close(); };
}

function ZooView(p: { id: string; setId: (id: string) => void }) {
  const stopSound = useRef<(() => void) | null>(null);
  useEffect(() => {
    const stop = () => { stopSound.current?.(); stopSound.current = null; };
    const visibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", visibility);
    return () => { stop(); document.removeEventListener("visibilitychange", visibility); };
  }, [p.id]);
  const reduced = useReducedMotion();
  const [vr, setVr] = useState(0);
  const vrRef = useRef(0);
  vrRef.current = vr;
  const [anim, setAnim] = useState(!reduced);
  const animRef = useRef(true);
  animRef.current = anim;
  const tAnim = useRef(1.2);
  const idRef = useRef(p.id);
  idRef.current = p.id;
  useEffect(() => { setAnim(!reduced); }, [reduced]);
  useEffect(() => { setVr(0); countMission("cosmos:m-zoo", p.id, EXOTICS.length); }, [p.id]);
  const ex = EXOTICS.find((e) => e.id === p.id) ?? EXOTICS[0];
  const draw: DrawFn = (c, w, h, dt) => {
    if (animRef.current) tAnim.current += dt;
    drawExotic(idRef.current, c, w, h, tAnim.current, vrRef.current);
  };
  const ref = useCanvasLoop(draw);
  const variants = VARIANTS[ex.id];
  return (
    <>
      <canvas ref={ref} style={{ position: "absolute", left: 0, right: 0, top: 128, height: "calc(50% - 128px)", width: "100%", display: "block" }} aria-label={`Illustration: ${ex.name}`} />
      <div style={{ ...st.bar, top: 92, background: "none" }}>
        <div style={{ ...st.row, ...st.scrollX, pointerEvents: "auto" }}>
          {EXOTICS.map((e) => <Btn key={e.id} active={e.id === ex.id} onClick={() => p.setId(e.id)}>{e.name}</Btn>)}
        </div>
      </div>
      <div style={st.sheet}>
        <div style={st.card}>
          <strong>{ex.name}</strong> <span style={st.muted}>· {ex.subtitle}</span>
          <div style={{ marginTop: 4 }}>{ex.blurb}</div>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16, ...st.muted }}>{ex.facts.map((f) => <li key={f}>{f}</li>)}</ul>
          <CodexBlock key={ex.id} id={ex.codex} />
        </div>
        <div style={st.scrollX}>
          {variants?.map((n, i) => <Btn key={n} active={vr === i} onClick={() => setVr(i)}>{n}</Btn>)}
          {ex.id === "merger" ? <Btn onClick={() => { stopSound.current?.(); stopSound.current = playChirp(); }} title="Play the GW150914 chirp">🔊 Hear the chirp</Btn> : null}
          <Btn onClick={() => setAnim(!anim)} active={anim}>{anim ? "❚❚ Pause" : "▶ Animate"}</Btn>
        </div>
        <div style={st.muted}>{CAPTIONS[ex.id]?.(vr)}{ex.id === "merger" ? " Sound plays the real 35–250 Hz sweep over 0.45 s (plus a 2nd harmonic for phone speakers); headphones recommended." : ""}</div>
      </div>
    </>
  );
}

// ---------- scene shell ----------
export function CosmosScene({ onExit }: { onExit: () => void }) {
  const [mode, setMode] = useState<Mode>("zoom");
  const [zooId, setZooId] = useState("quasar");
  const [ladder, setLadder] = useState(false);
  const [missions, setMissions] = useState(false);
  const [viewExp, setViewExp] = useState<number | null>(null);
  const [cmd, setCmd] = useState<{ exp: number; n: number } | null>(null);
  useMissionVersion();
  const tabs: [Mode, string][] = [["zoom", "Zoom out"], ["collide", "Collision"], ["zoo", "Exotic Zoo"]];
  return (
    <div style={st.root}>
      {mode === "zoom" ? <ZoomView onZoo={(id) => { setZooId(id); setMode("zoo"); }} onView={setViewExp} cmd={cmd} /> : null}
      {mode === "collide" ? <CollideView onView={setViewExp} /> : null}
      {mode === "zoo" ? <ZooView id={zooId} setId={setZooId} /> : null}
      <div style={st.bar}>
        <div style={st.row}>
          <Btn onClick={onExit} title="Back to the zoom">✕ Exit</Btn>
          <strong style={{ fontFamily: "var(--font-display)", fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>Universe Atlas</strong>
          <Btn active={ladder} onClick={() => { setLadder(!ladder); setMissions(false); }} title="Powers of Ten scale ladder">10ⁿ</Btn>
          <Btn active={missions} onClick={() => { setMissions(!missions); setLadder(false); }} title="Missions">★ {missionCount()}/9</Btn>
        </div>
        <div style={st.row}>
          {tabs.map(([m, label]) => <Btn key={m} active={mode === m} onClick={() => setMode(m)}>{label}</Btn>)}
        </div>
      </div>
      {ladder ? (
        <LadderPanel
          valueExp={mode === "zoo" ? null : viewExp}
          caption={mode === "zoo" ? "Rungs from 1 m to the cosmic web" : "Half-width of the current view"}
          onClose={() => setLadder(false)}
          onPick={(exp) => { if (mode === "zoom" && exp >= 20) setCmd({ exp, n: Date.now() }); }}
        />
      ) : null}
      {missions ? <MissionsPanel onClose={() => setMissions(false)} /> : null}
    </div>
  );
}
export default CosmosScene;
