import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Camera3D } from "@/modules/relativity/camera";
import { EXTENT, GMU, isMassive, MAXB, TRAIL, type Body, type Kind } from "@/modules/relativity/sim";
import type { DropKind, FabricTool, Lab } from "@/modules/relativity/lab";
import * as P from "@/modules/relativity/physics";
import { Chip, Row, Sheet, Slider, btn, reducedMotion, useCanvasLoop } from "./ui";

const G = 60, V = G + 1, STEP = (2 * EXTENT) / G;
const BAND_COL = ["rgba(90,150,165,0.38)", "rgba(120,200,200,0.55)", "rgba(235,185,95,0.65)", "rgba(255,120,70,0.8)"];
const BAND_LIM = [1.2, 3.6, 8];
const MAX_SEG = (G / 2 + 1) * G * 2 + 8;

const sprites = new Map<string, HTMLCanvasElement>();
function glow(color: string): HTMLCanvasElement {
  let c = sprites.get(color);
  if (c) return c;
  c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color); gr.addColorStop(0.35, color + "aa"); gr.addColorStop(1, color + "00");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}
const toHex = (c: string) => (c.length === 4 ? "#" + c[1] + c[1] + c[2] + c[2] + c[3] + c[3] : c);

type Drag = { active: boolean; x0: number; z0: number; y0: number; x1: number; z1: number; sx: number; sy: number };
const DROPS: { id: DropKind; label: string; massive: boolean }[] = [
  { id: "planet", label: "Planet", massive: false },
  { id: "probe", label: "Probe", massive: false },
  { id: "cloud", label: "Debris cloud", massive: false },
  { id: "star", label: "Star", massive: true },
  { id: "neutron", label: "Neutron star", massive: true },
  { id: "hole", label: "Black hole", massive: true },
];
const MASS_RANGE: Record<string, [number, number, number]> = { star: [0.3, 3, 1], neutron: [1.2, 2.2, 1.4], hole: [3, 12, 6] };

const REAL_CLOCKS = (() => {
  const GME = 3.986004418e14, RE = 6.371e6;
  const rsNS = P.schwarzschildRadius(1.4 * P.M_SUN), rsBH = P.schwarzschildRadius(10 * P.M_SUN);
  return [
    { k: "Earth's surface", v: `${(((GME / (RE * P.C * P.C)) * P.YEAR) * 1000).toFixed(1)} ms / year slower than far away` },
    { k: "GPS satellite (gravity + speed)", v: "+38 µs / day faster than on the ground" },
    { k: "Sun's surface", v: `${(P.weakFieldShift(P.GM_SUN, P.R_SUN) * P.YEAR).toFixed(0)} s / year slower` },
    { k: "White dwarf (Sirius B, 1.0 M☉, 5800 km)", v: `${(P.weakFieldShift(1.02 * P.GM_SUN, 5.8e6) * 1e4).toFixed(1)} s per 10⁴ s slower` },
    { k: "Neutron star surface (1.4 M☉, 12 km)", v: `ticks at ${(P.staticClockRate(rsNS, 12e3) * 100).toFixed(0)}% rate` },
    { k: "Static clock at 3 r_s of a black hole", v: `ticks at ${(P.staticClockRate(rsBH, 3 * rsBH) * 100).toFixed(0)}% rate` },
    { k: "Static clock at 1.01 r_s", v: `ticks at ${(P.staticClockRate(rsBH, 1.01 * rsBH) * 100).toFixed(0)}% rate (0% at the horizon)` },
  ];
})();

export function FabricView({ lab, onLearn }: { lab: Lab; onLearn: () => void }) {
  const sim = lab.sim;
  const cvRef = useRef<HTMLCanvasElement>(null);
  const cam = useMemo(() => new Camera3D(), []);
  const rm = useMemo(() => reducedMotion(), []);
  const [tool, setTool] = useState<FabricTool>("drop");
  const [kind, setKind] = useState<DropKind>("planet");
  const [tapOrbit, setTapOrbit] = useState(true);
  const [mass, setMass] = useState<Record<string, number>>({ star: 1, neutron: 1.4, hole: 6 });
  const [tab, setTab] = useState("Drop");
  const [speed, setSpeed] = useState(rm ? 0.4 : 1);
  const [paused, setPaused] = useState(false);
  const [trails, setTrails] = useState(true);
  const [rings, setRings] = useState(true);
  const [rs1, setRs1] = useState(sim.rs1);
  const [dent, setDent] = useState(sim.dentExag);
  const [gwVis, setGwVis] = useState(sim.gwVisual);
  const [spin, setSpin] = useState(sim.spin);
  const [selId, setSelId] = useState<number | null>(null);
  const [info, setInfo] = useState<{ stats: string[]; sel: string[]; merger: string; mercury: string }>({ stats: [], sel: [], merger: "", mercury: "" });
  const st = useRef({ tool, kind, tapOrbit, mass, speed, paused, trails, rings, selId, spin });
  st.current = { tool, kind, tapOrbit, mass, speed, paused, trails, rings, selId, spin };

  // per-frame buffers (allocated once)
  const buf = useMemo(() => ({
    sx: new Float32Array(V * V), sy: new Float32Array(V * V), ok: new Uint8Array(V * V), H: new Float32Array(V * V),
    seg: [0, 1, 2, 3].map(() => new Float32Array(MAX_SEG * 4)), segN: [0, 0, 0, 0],
    bsx: new Float32Array(MAXB), bsy: new Float32Array(MAXB), ord: new Int32Array(MAXB), dep: new Float32Array(MAXB),
    zamo: new Float32Array(48), info: 0, stars: Float32Array.from({ length: 160 }, (_, i) => ((Math.sin(i * 91.7) * 43758.5453) % 1 + 1) % 1),
  }), []);
  const drag = useRef<Drag>({ active: false, x0: 0, z0: 0, y0: 0, x1: 0, z1: 0, sx: 0, sy: 0 });
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ mode: "none" | "orbit" | "drop" | "pinch"; d0: number; dist0: number }>({ mode: "none", d0: 0, dist0: 0 });
  const tmp = useRef([0, 0, 0]);

  const applySetup = useCallback((setup: string | null) => {
    setPaused(false);
    lab.best = { earthRevs: 0, mercuryShift: 0, holeRevs: 0, holeRmin: Infinity };
    sim.dentExag = 1.5;
    if (setup === "sun") sim.reset("sun");
    else if (setup === "mercury") { sim.reset("sun"); sim.spawnMercury(); }
    else if (setup === "bh") sim.reset("bh");
    else if (setup === "merger") { sim.dentExag = 0.7; sim.startMerger(); setDent(0.7); setTab("Effects"); }
    setSelId(null);
    setDent(sim.dentExag);
    cam.dist = setup === "merger" ? 70 : 64;
  }, [lab, sim, cam]);

  const nonce = lab.pending?.nonce;
  useEffect(() => {
    if (lab.pending && lab.pending.view === "fabric") { const s = lab.pending.setup; lab.pending = null; applySetup(s); }
  }, [nonce, lab, applySetup]);

  const worldPick = (e: { clientX: number; clientY: number }, out: number[]) => {
    const cv = cvRef.current!, r = cv.getBoundingClientRect();
    cam.update();
    return cam.pick((e.clientX - r.left) * cv.clientWidth / Math.max(1, r.width), (e.clientY - r.top) * cv.clientHeight / Math.max(1, r.height), (x, z) => sim.surfaceY(x, z), out);
  };

  const spawnAt = (x0: number, z0: number, vx: number, vz: number, tap: boolean) => {
    const s = st.current;
    const m = isMassive(s.kind as Kind) ? s.mass[s.kind] : undefined;
    let vel: [number, number] = [vx, vz];
    if (tap) { const cv = s.tapOrbit ? sim.circularVel(x0, z0) : null; vel = cv ?? [0, 0]; }
    const sp = Math.hypot(vel[0], vel[1]), cap = sim.c * 0.97;
    if (sp > cap) { vel = [(vel[0] / sp) * cap, (vel[1] / sp) * cap]; }
    let b: Body | null = null;
    if (s.kind === "cloud") sim.spawnCloud(x0, z0, vel[0], vel[1]);
    else b = sim.spawn(s.kind, x0, z0, vel[0], vel[1], m);
    if (b) setSelId(b.id);
  };

  const onDown = (e: React.PointerEvent) => {
    const cv = cvRef.current!;
    cv.setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (ptrs.current.size === 2) {
      const [a, b] = [...ptrs.current.values()];
      g.mode = "pinch"; g.d0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; g.dist0 = cam.dist; drag.current.active = false;
      return;
    }
    const wantOrbit = st.current.tool === "orbit" || e.button === 2 || e.shiftKey;
    if (wantOrbit) { g.mode = "orbit"; return; }
    g.mode = "drop";
    const o = tmp.current;
    if (worldPick(e, o)) {
      const r = cv.getBoundingClientRect();
      drag.current = { active: true, x0: o[0], z0: o[2], y0: o[1], x1: o[0], z1: o[2], sx: (e.clientX - r.left) * cv.clientWidth / Math.max(1, r.width), sy: (e.clientY - r.top) * cv.clientHeight / Math.max(1, r.height) };
    } else g.mode = "orbit";
  };
  const onMove = (e: React.PointerEvent) => {
    const p = ptrs.current.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    const g = gesture.current;
    if (g.mode === "pinch" && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()];
      cam.dist = Math.max(14, Math.min(160, (g.dist0 * g.d0) / (Math.hypot(a.x - b.x, a.y - b.y) || 1)));
    } else if (g.mode === "orbit") cam.orbit(-dx * 0.007, dy * 0.006);
    else if (g.mode === "drop" && drag.current.active) {
      const o = tmp.current;
      if (worldPick(e, o)) { drag.current.x1 = o[0]; drag.current.z1 = o[2]; }
    }
  };
  const onUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    ptrs.current.delete(e.pointerId);
    if (g.mode === "pinch") { if (ptrs.current.size < 2) g.mode = "none"; return; }
    if (g.mode === "drop" && drag.current.active) {
      const d = drag.current; d.active = false;
      const cv = cvRef.current!, r = cv.getBoundingClientRect();
      const px = (e.clientX - r.left) * cv.clientWidth / Math.max(1, r.width), py = (e.clientY - r.top) * cv.clientHeight / Math.max(1, r.height);
      if (Math.hypot(px - d.sx, py - d.sy) < 10) {
        // tap: select a nearby body, otherwise drop one
        let best = -1, bd = 24;
        for (let i = 0; i < sim.bodies.length; i++) {
          const b = sim.bodies[i];
          if (!b.alive || b.kind === "gas" || b.kind === "cloud") continue;
          const dd = Math.hypot(buf.bsx[i] - px, buf.bsy[i] - py);
          if (dd < bd) { bd = dd; best = i; }
        }
        if (best >= 0) setSelId(sim.bodies[best].id);
        else spawnAt(d.x0, d.z0, 0, 0, true);
      } else spawnAt(d.x0, d.z0, (d.x1 - d.x0) * 0.9, (d.z1 - d.z0) * 0.9, false);
    }
    g.mode = "none";
  };
  const onCancel = (e: React.PointerEvent) => {
    ptrs.current.delete(e.pointerId);
    drag.current.active = false;
    gesture.current.mode = "none";
  };
  const onWheel = (e: React.WheelEvent) => cam.zoom(Math.exp(e.deltaY * 0.001));

  // ------------------------------------------------------------------ draw
  useCanvasLoop(cvRef, (ctx, w, h, dt) => {
    const s = st.current;
    cam.resize(w, h > w ? h * 0.58 : h); cam.update();
    if (!s.paused) sim.step(dt * s.speed);
    // keep sim params in sync with sliders (cheap)
    ctx.fillStyle = "#04060a"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(220,225,235,0.55)";
    for (let i = 0; i < 80; i++) ctx.fillRect(buf.stars[i * 2] * w, buf.stars[i * 2 + 1] * h * 0.6, 1, 1);

    // fabric vertices
    for (let j = 0; j < V; j++) {
      const z = -EXTENT + j * STEP;
      for (let i = 0; i < V; i++) {
        const k = j * V + i, x = -EXTENT + i * STEP;
        const y = sim.surfaceY(x, z);
        buf.H[k] = y;
        if (cam.project(x, y, z)) { buf.sx[k] = cam.sx; buf.sy[k] = cam.sy; buf.ok[k] = 1; } else buf.ok[k] = 0;
      }
    }
    buf.segN[0] = buf.segN[1] = buf.segN[2] = buf.segN[3] = 0;
    const addSeg = (a: number, b: number) => {
      if (!buf.ok[a] || !buf.ok[b]) return;
      const d = -(buf.H[a] + buf.H[b]) * 0.5;
      const bd = d < BAND_LIM[0] ? 0 : d < BAND_LIM[1] ? 1 : d < BAND_LIM[2] ? 2 : 3;
      const arr = buf.seg[bd], n = buf.segN[bd]; if (n >= MAX_SEG) return;
      arr[n * 4] = buf.sx[a]; arr[n * 4 + 1] = buf.sy[a]; arr[n * 4 + 2] = buf.sx[b]; arr[n * 4 + 3] = buf.sy[b];
      buf.segN[bd] = n + 1;
    };
    for (let j = 0; j < V; j += 2) for (let i = 0; i < G; i++) addSeg(j * V + i, j * V + i + 1);
    for (let i = 0; i < V; i += 2) for (let j = 0; j < G; j++) addSeg(j * V + i, (j + 1) * V + i);
    ctx.lineWidth = 1;
    for (let bnd = 0; bnd < 4; bnd++) {
      const arr = buf.seg[bnd], n = buf.segN[bnd];
      if (!n) continue;
      ctx.strokeStyle = BAND_COL[bnd]; ctx.beginPath();
      for (let q = 0; q < n; q++) { ctx.moveTo(arr[q * 4], arr[q * 4 + 1]); ctx.lineTo(arr[q * 4 + 2], arr[q * 4 + 3]); }
      ctx.stroke();
    }

    const ring = (cx: number, cz: number, R: number, col: string, dash: boolean, label?: string) => {
      if (R <= 0.02) return;
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.setLineDash(dash ? [4, 4] : []); ctx.beginPath();
      let lx = 0, ly = 0, started = false;
      for (let q = 0; q <= 64; q++) {
        const a = (q / 64) * Math.PI * 2, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
        if (cam.project(x, sim.surfaceY(x, z), z)) { if (!started) { ctx.moveTo(cam.sx, cam.sy); started = true; } else ctx.lineTo(cam.sx, cam.sy); if (q === 8) { lx = cam.sx; ly = cam.sy; } }
      }
      ctx.stroke(); ctx.setLineDash([]);
      if (label && lx) { ctx.fillStyle = col; ctx.font = "10px ui-sans-serif,system-ui"; ctx.fillText(label, lx + 3, ly - 3); }
    };

    // photon sphere / ISCO / horizon rings + Kerr extras
    if (s.rings) {
      for (const b of sim.bodies) {
        if (!b.alive || b.kind !== "hole") continue;
        const rs = sim.rsOf(b);
        ring(b.x, b.z, rs, "#ffffff", false, "r_s");
        ring(b.x, b.z, 1.5 * rs, "#ffd27a", true, "photon sphere");
        ring(b.x, b.z, 3 * rs, "#ff8a4a", true, "ISCO");
        if (s.spin > 0 && !b.scripted) ring(b.x, b.z, (rs / 2) * P.kerrHorizon(s.spin), "#9ad0ff", false, "r₊ (Kerr)");
      }
      for (const b of sim.bodies) if (b.alive && b.kind === "neutron") ring(b.x, b.z, sim.rsOf(b), "#9ad0ff", true, "r_s (inside the star)");
    }
    // frame-dragging tracers (zero-angular-momentum observers) around the first live hole
    if (s.spin > 0) {
      const hb = sim.bodies.find((b) => b.alive && b.kind === "hole" && !b.scripted);
      if (hb) {
        const rs = sim.rsOf(hb), rg = rs / 2;
        ctx.fillStyle = "#9ad0ff";
        for (let rI = 0; rI < 3; rI++) {
          const r = rg * [2.6, 4.2, 7][rI];
          const om = P.zamoOmega(s.spin, r / rg) * (sim.c / rg);
          for (let q = 0; q < 12; q++) {
            const idx = rI * 12 + q;
            if (!s.paused) buf.zamo[idx] += om * dt * s.speed * (rm ? 0.3 : 1);
            const a = (q / 12) * Math.PI * 2 + buf.zamo[idx], x = hb.x + Math.cos(a) * r, z = hb.z + Math.sin(a) * r;
            if (cam.project(x, sim.surfaceY(x, z), z)) ctx.fillRect(cam.sx - 1.5, cam.sy - 1.5, 3, 3);
          }
        }
        ring(hb.x, hb.z, rs, "#9ad0ff", true, "ergosphere (equator)");
      }
    }

    // test particles (gas / debris) in one batch each
    for (const pass of ["gas", "cloud"] as const) {
      ctx.fillStyle = pass === "gas" ? "rgba(255,150,60,0.9)" : "rgba(255,190,110,0.95)";
      const sz = pass === "gas" ? 2 : 3;
      for (let i = 0; i < sim.bodies.length; i++) {
        const b = sim.bodies[i];
        if (!b.alive || b.kind !== pass) continue;
        if (cam.project(b.x, sim.surfaceY(b.x, b.z) + 0.15, b.z)) ctx.fillRect(cam.sx - sz / 2, cam.sy - sz / 2, sz, sz);
      }
    }

    // trails
    if (s.trails) {
      ctx.lineWidth = 1.5;
      for (const b of sim.bodies) {
        if (!b.alive || b.tCount < 2 || !b.trail.length) continue;
        ctx.strokeStyle = b.color + "bb"; ctx.beginPath();
        let first = true;
        const n = b.tCount, start = (b.tHead - n + TRAIL * 2) % TRAIL;
        for (let q = 0; q < n; q++) {
          const idx = (start + q) % TRAIL, x = b.trail[idx * 2], z = b.trail[idx * 2 + 1];
          if (!cam.project(x, sim.surfaceY(x, z) + 0.12, z)) { first = true; continue; }
          if (first) { ctx.moveTo(cam.sx, cam.sy); first = false; } else ctx.lineTo(cam.sx, cam.sy);
        }
        if (cam.project(b.x, sim.surfaceY(b.x, b.z) + 0.12, b.z)) ctx.lineTo(cam.sx, cam.sy);
        ctx.stroke();
        // periapsis marks
        ctx.fillStyle = "#fff";
        for (let q = 0; q < Math.min(b.periN, 10); q++) {
          const x = b.peri[q * 2], z = b.peri[q * 2 + 1];
          if (cam.project(x, sim.surfaceY(x, z) + 0.12, z)) ctx.fillRect(cam.sx - 1.5, cam.sy - 1.5, 3, 3);
        }
      }
    }

    // bodies sorted far -> near
    let n = 0;
    for (let i = 0; i < sim.bodies.length; i++) {
      const b = sim.bodies[i];
      buf.bsx[i] = -999; buf.bsy[i] = -999;
      if (!b.alive || b.kind === "gas" || b.kind === "cloud") continue;
      const y = sim.surfaceY(b.x, b.z);
      const lift = isMassive(b.kind) ? sim.radiusOf(b) * 0.7 : 0.25;
      if (!cam.project(b.x, y + lift, b.z)) continue;
      buf.bsx[i] = cam.sx; buf.bsy[i] = cam.sy; buf.dep[n] = cam.sz; buf.ord[n++] = i;
    }
    for (let a = 1; a < n; a++) { const v = buf.ord[a], d = buf.dep[a]; let q = a - 1; while (q >= 0 && buf.dep[q] < d) { buf.dep[q + 1] = buf.dep[q]; buf.ord[q + 1] = buf.ord[q]; q--; } buf.dep[q + 1] = d; buf.ord[q + 1] = v; }
    for (let q = 0; q < n; q++) {
      const i = buf.ord[q], b = sim.bodies[i], sx = buf.bsx[i], sy = buf.bsy[i];
      const pxPer = cam.scaleAt(buf.dep[q]);
      const R = Math.max(2.5, sim.radiusOf(b) * pxPer);
      if (b.kind === "hole") {
        ctx.drawImage(glow("#ff9a3c"), sx - R * 3, sy - R * 3, R * 6, R * 6);
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill();
        ctx.strokeStyle = "rgba(255,210,140,0.9)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, R * 1.04, 0, 7); ctx.stroke();
      } else if (b.kind === "star") {
        ctx.drawImage(glow(toHex(b.color)), sx - R * 2.6, sy - R * 2.6, R * 5.2, R * 5.2);
        ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, R, 0, 7); ctx.fill();
      } else if (b.kind === "neutron") {
        ctx.drawImage(glow("#8fc8ff"), sx - R * 4, sy - R * 4, R * 8, R * 8);
        ctx.fillStyle = "#e8f4ff"; ctx.beginPath(); ctx.arc(sx, sy, Math.max(R, 3.5), 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = b.color; ctx.beginPath(); ctx.arc(sx, sy, Math.max(R, b.kind === "planet" ? 4 : 3), 0, 7); ctx.fill();
      }
      if (b.id === s.selId) { ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx, sy, Math.max(R, 4) + 5, 0, 7); ctx.stroke(); }
    }

    // flick arrow
    const d = drag.current;
    if (d.active && cam.project(d.x0, d.y0, d.z0)) {
      const ax = cam.sx, ay = cam.sy;
      if (cam.project(d.x1, sim.surfaceY(d.x1, d.z1), d.z1)) {
        ctx.strokeStyle = "#e3a445"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(cam.sx, cam.sy); ctx.stroke();
        const v = Math.hypot(d.x1 - d.x0, d.z1 - d.z0) * 0.9;
        ctx.fillStyle = "#e3a445"; ctx.font = "11px ui-sans-serif,system-ui";
        ctx.fillText(`v = ${(v / sim.c).toFixed(3)} c`, cam.sx + 8, cam.sy - 6);
      }
      ctx.beginPath(); ctx.arc(ax, ay, 4, 0, 7); ctx.fill();
    }

    // DOM readouts at ~6 Hz
    buf.info += dt;
    if (buf.info > 0.16) { buf.info = 0; refreshInfo(); }
  });

  const refreshInfo = () => {
    const stats: string[] = [];
    stats.push(`GR exaggerated ≈ ×${P.fmtSci(sim.exaggeration, 2)} (real Sun r_s/R = 4.2×10⁻⁶)`);
    if (sim.stats.slowed) stats.push("sim is slowing down to stay stable");
    const sel = sim.bodies.find((b) => b.id === st.current.selId && b.alive);
    const lines: string[] = [];
    if (sel) {
      const prim = sim.bodies.find((b) => b.id === sel.prim);
      const v = Math.hypot(sel.vx, sel.vz);
      lines.push(`${sel.label} · speed ${(v / sim.c).toFixed(3)} c`);
      lines.push(`clock rate ${sel.rate.toFixed(4)} × far clock · its clock ${sel.tau.toFixed(2)} vs ${sim.time.toFixed(2)} TU`);
      if (prim) {
        const r = Math.hypot(sel.x - prim.x, sel.z - prim.z), rs = sim.rsOf(prim);
        lines.push(`distance ${r.toFixed(1)} LU = ${(r / rs).toFixed(1)} r_s of ${prim.label}`);
        lines.push(`orbits ${sel.revs.toFixed(2)} · ${sel.bound ? "bound" : "unbound"} · closest ${(sel.rMin / rs).toFixed(1)} r_s`);
      }
    }
    let merger = "";
    const mg = sim.merger;
    if (mg) {
      const M = mg.m1 + mg.m2;
      const fgw = mg.merged ? (mg.omegaRd / (2 * Math.PI)) : (2 * mg.omega0 * Math.pow(Math.max(1e-6, 1 - mg.t / mg.tau), -3 / 8)) / (2 * Math.PI);
      merger = mg.merged
        ? `Merged! remnant ${(M * (1 - 0.048)).toFixed(1)} M☉ (≈ 4.8% of the mass left as gravitational waves). Ringdown now.`
        : `separation ${mg.a.toFixed(1)} LU · orbital period ${(2 * Math.PI / (mg.omega0 * Math.pow(Math.max(1e-6, 1 - mg.t / mg.tau), -3 / 8))).toFixed(1)} TU · GW frequency ${fgw.toFixed(2)} cycles/TU (rising: the chirp)`;
    }
    let mercury = "";
    const m = sim.bodies.find((b) => b.alive && b.label === "Mercury-like");
    if (m) {
      const a = 14, e = 0.2056, hero = sim.bodies.find((b) => b.id === m.prim);
      const pred = hero ? (6 * Math.PI * GMU * hero.m) / (sim.c2 * a * (1 - e * e)) : NaN;
      mercury = m.precN ? `measured ${((m.precSum / m.precN) * 180 / Math.PI).toFixed(2)}°/orbit over ${m.precN} orbits · formula 6πGM/(c²a(1−e²)) = ${((pred * 180) / Math.PI).toFixed(2)}°/orbit` : "waiting for the first two periapsis passages…";
    }
    setInfo({ stats, sel: lines, merger, mercury });
  };

  const clearBodies = () => { sim.bodies.forEach((b) => { if (!isMassive(b.kind) || b.m < 0.001) b.alive = false; }); sim.compact(); setSelId(null); };
  const reset = (p: "sun" | "ns" | "bh" | "empty") => { sim.reset(p); lab.best = { earthRevs: 0, mercuryShift: 0, holeRevs: 0, holeRmin: Infinity }; setSelId(null); };
  const mr = MASS_RANGE[kind];

  return (
    <div className="absolute inset-0">
      <canvas ref={cvRef} role="img" aria-label="3D spacetime fabric deformed by masses. Drag to drop or flick bodies." className="absolute inset-0 h-full w-full touch-none" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onContextMenu={(e) => e.preventDefault()} onWheel={onWheel} />
      <div className="pointer-events-none absolute left-2 top-2 max-w-[52%] sm:max-w-[70%] text-[11px] leading-tight text-muted">
        {info.stats.map((l) => <div key={l}>{l}</div>)}
        <button type="button" className="min-h-11 min-w-11 pointer-events-auto mt-1 rounded-md border border-border bg-surface/80 px-2 py-1 text-[11px] text-primary" onClick={onLearn}>ⓘ Analogy, not literal curvature — Learn</button>
      </div>
      <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-end gap-1">
        <div className="pointer-events-auto flex gap-1">
          <Chip on={tool === "drop"} onClick={() => setTool("drop")}>Drop</Chip>
          <Chip on={tool === "orbit"} onClick={() => setTool("orbit")}>Orbit view</Chip>
        </div>
        <div className="pointer-events-auto flex gap-1">
          <button type="button" className={btn} onClick={() => setPaused(!paused)} aria-label={paused ? "Resume simulation" : "Pause simulation"} aria-pressed={paused}>{paused ? "▶" : "⏸"}</button>
          <button type="button" className={btn} onClick={() => { cam.yaw = 0.55; cam.pitch = 0.52; cam.dist = 64; }} title="Reset camera">⟲</button>
          <button type="button" className={btn} onClick={() => { cam.pitch = 1.45; }} title="Top-down view">⤒</button>
          <button type="button" className={btn} onClick={() => { cam.pitch = 0.0; }} title="Side view">⇥</button>
        </div>
      </div>
      <Sheet tabs={["Drop", "World", "Effects"]} tab={tab} onTab={setTab}>
        {tab === "Drop" ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              {DROPS.map((d) => <Chip key={d.id} on={kind === d.id} onClick={() => { setKind(d.id); setTool("drop"); }}>{d.label}</Chip>)}
            </div>
            {mr ? <Slider label={`${kind === "hole" ? "Black hole" : kind === "star" ? "Star" : "Neutron star"} mass (M☉)`} value={mass[kind]} min={mr[0]} max={mr[1]} step={0.1} fmt={(v) => v.toFixed(1)} onChange={(v) => setMass({ ...mass, [kind]: v })} hint={kind === "hole" ? `r_s = ${(sim.rs1 * mass[kind]).toFixed(2)} LU (drawn scale)` : undefined} /> : null}
            <div className="flex flex-wrap items-center gap-1 text-xs text-muted">
              <span>Tap makes:</span>
              <Chip on={tapOrbit} onClick={() => setTapOrbit(true)}>circular orbit</Chip>
              <Chip on={!tapOrbit} onClick={() => setTapOrbit(false)}>drop from rest</Chip>
              <span className="w-full">Drag to flick: the arrow is the launch velocity. Drag in “Orbit view” (or with two fingers to zoom) to look around.</span>
            </div>
            <div className="flex flex-wrap gap-1">
              <button className={btn} onClick={clearBodies}>Clear probes</button>
              <button className={btn} onClick={() => reset("sun")}>Reset: Sun</button>
              <button className={btn} onClick={() => reset("ns")}>Neutron star</button>
              <button className={btn} onClick={() => reset("bh")}>Black hole</button>
              <button className={btn} onClick={() => reset("empty")}>Empty</button>
            </div>
          </div>
        ) : null}
        {tab === "World" ? (
          <div className="space-y-1.5">
            <Slider label="GR strength (r_s of 1 M☉, LU)" value={rs1} min={0.02} max={1} step={0.01} onChange={(v) => { setRs1(v); sim.rs1 = v; }} hint="Exaggerates relativity so effects show up in seconds. Real GR is ~10⁴–10⁵× weaker at these distances." />
            <Slider label="Dent exaggeration (drawing only)" value={dent} min={0.3} max={3} step={0.1} onChange={(v) => { setDent(v); sim.dentExag = v; }} />
            <Slider label="Gravitational-wave ripple height (drawing only)" value={gwVis} min={0.5} max={6} step={0.1} onChange={(v) => { setGwVis(v); sim.gwVisual = v; }} />
            <Slider label="Speed" value={speed} min={0.1} max={4} step={0.1} fmt={(v) => `${v.toFixed(1)}×`} onChange={setSpeed} />
            <Slider label="Spin a* of black holes (frame-dragging tracers)" value={spin} min={0} max={0.99} step={0.01} onChange={(v) => { setSpin(v); sim.spin = v; }} hint="Blue dots = zero-angular-momentum observers dragged around by the hole (Kerr). Orbits themselves ignore spin." />
            <div className="flex flex-wrap gap-1">
              <Chip on={trails} onClick={() => setTrails(!trails)}>Trails</Chip>
              <Chip on={rings} onClick={() => setRings(!rings)}>Horizon · photon sphere · ISCO</Chip>
            </div>
          </div>
        ) : null}
        {tab === "Effects" ? (
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1">
              <button className={btn} onClick={() => { if (!sim.bodies.some((b) => b.alive && isMassive(b.kind))) sim.reset("sun"); sim.spawnMercury(); setTrails(true); }}>Mercury-like orbit</button>
              <button className={btn} onClick={() => { if (!sim.bodies.some((b) => b.alive && b.kind === "hole")) sim.reset("bh"); sim.spawnDisc(); }}>Accretion disc</button>
              <button className={btn} onClick={() => { if (!sim.bodies.some((b) => b.alive && b.kind === "hole")) sim.reset("bh"); const hb = sim.bodies.find((b) => b.alive && b.kind === "hole")!; const x = hb.x + sim.rsOf(hb) * 11; sim.spawnCloud(x, hb.z, 0, 1.2); }}>Spaghettify a cloud</button>
              <button className={btn} onClick={() => { sim.dentExag = 0.7; setDent(0.7); sim.startMerger(); }}>Merge two holes</button>
            </div>
            {info.mercury ? <Row k="Perihelion shift" v={info.mercury} /> : null}
            <div className="text-[11px] text-muted">Real Mercury: {(P.perihelionShiftPerOrbit(P.GM_SUN, P.MERCURY.a, P.MERCURY.e) / P.ARCSEC).toFixed(4)}″ per orbit = {P.perihelionPerCentury(P.GM_SUN, P.MERCURY.a, P.MERCURY.e).toFixed(1)}″ per century.</div>
            {info.merger ? <Row k="Merger" v={info.merger} /> : null}
            {sim.merger ? <div className="text-[11px] text-muted">Real GW150914: 36 + 29 M☉, ≈ 3 M☉c² radiated in &lt;1 s, peak ≈ 150 Hz, strain ≈ 10⁻²¹ at 410 Mpc. Here the inspiral is sped up and the ripple amplitude is exaggerated (visual only); the separation follows Peters’ (1964) law a ∝ (1 − t/T)^¼.</div> : null}
            {info.sel.length ? <div className="rounded-lg border border-border p-2">{info.sel.map((l) => <div key={l} className="text-xs">{l}</div>)}</div> : <div className="text-xs text-muted">Tap a body to read its clock and orbit.</div>}
            <div>
              <div className="mb-0.5 text-xs font-medium text-primary">Real clocks (as of 2026, standard values)</div>
              {REAL_CLOCKS.map((r) => <Row key={r.k} k={r.k} v={r.v} />)}
            </div>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
