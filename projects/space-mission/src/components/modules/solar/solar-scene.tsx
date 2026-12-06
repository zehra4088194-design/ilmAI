import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Engine, renderPosition, type Body } from "@/lib/sim/engine";
import { flingVelocity, circularSpeed, G, SOFT, TRAIL_CAP } from "@/lib/sim/constants";
import { BODIES, BODY_BY_ID, BELT_LAYOUT, SCALE_NOTE, type SimBody } from "@/modules/solar/data";
import { spawnRealSolarSystem, spawnCatalog } from "@/modules/solar/sim";
import { MISSIONS, MISSION_BY_ID, dominantBody, registerProbe, type MissionDef, type ProbeKind, type Runtime } from "@/modules/solar/missions";
import { bodyEntry } from "@/modules/solar/codex";
import { observeSceneActivity } from "../scene-activity";
import {
  drawField, drawGlow, drawRings, drawSphere, drawStars, makeField, makeOortDots, smoothstep, warmTextures, type Field,
} from "@/modules/solar/render";

type Tool = "fling" | ProbeKind;
type Tab = "bodies" | "missions" | "view";
type Hud = { speed: number; paused: boolean; bodies: number; t: number; toast: string; mission: null | { id: string; progress: number; status: Runtime["status"]; message: string } };

const SPEEDS = [0.5, 1, 2, 4] as const;
const TAU = Math.PI * 2;
const GROUPS: ReadonlyArray<[string, (b: SimBody) => boolean]> = [
  ["Planets", (b) => b.cls === "planet"],
  ["Moons", (b) => b.cls === "moon"],
  ["Dwarf planets", (b) => b.cls === "dwarf"],
  ["Small bodies and comets", (b) => b.cls === "small" || b.cls === "comet"],
];

export default function SolarScene({ onExit }: { onExit: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const S = useRef(useMemo(() => ({
    engine: new Engine(),
    live: new Map<string, Body>(),
    defOf: new Map<Body, SimBody>(),
    thrown: new Map<Body, ProbeKind>(),
    rt: null as Runtime | null,
    cam: { x: 0, y: 0, zoom: 0.12 },
    speed: 1, paused: false, simT: 0,
    labels: true, trails: true, orbits: true, hz: false, belts: false, follow: false,
    selected: null as Body | null,
    tool: "fling" as Tool,
    ptr: new Map<number, { x: number; y: number }>(),
    mode: "none" as "none" | "pan" | "hold" | "throw" | "pinch",
    hold: null as Body | null, start: { x: 0, y: 0 }, cur: { x: 0, y: 0 }, startWorld: { x: 0, y: 0 },
    pinch: { d: 0, z: 1 }, moved: 0,
    fields: [] as Field[], oort: makeOortDots(420, BELT_LAYOUT.oort.radius), toast: "", toastT: 0,
    reduced: false, size: { w: 800, h: 600 },
  }), []));
  const [tab, setTab] = useState<Tab>("bodies");
  const [sheet, setSheet] = useState(false);
  const [hud, setHud] = useState<Hud>({ speed: 1, paused: false, bodies: 0, t: 0, toast: "", mission: null });
  const [sel, setSel] = useState<SimBody | null>(null);
  const [tool, setToolState] = useState<Tool>("fling");
  const [flags, setFlags] = useState({ labels: true, trails: true, orbits: true, hz: false, follow: false });
  const [infoOpen, setInfoOpen] = useState(false);
  const [hint, setHint] = useState(false);

  const syncDefs = useCallback(() => {
    const s = S.current;
    const current = new Set(s.engine.bodies);
    for (const body of s.thrown.keys()) if (!current.has(body)) s.thrown.delete(body);
    if (s.selected && !current.has(s.selected)) {
      s.selected = null; s.follow = false; setSel(null); setFlags((f) => ({ ...f, follow: false }));
    }
    for (const [id, body] of [...s.live]) {
      if (!current.has(body)) { s.live.delete(id); s.defOf.delete(body); continue; }
      const def = BODY_BY_ID.get(id.startsWith("sl9-") ? "sl9" : id);
      if (def) s.defOf.set(body, def);
    }
  }, []);

  const fit = useCallback(() => {
    const s = S.current;
    s.cam.zoom = (Math.min(s.size.w, s.size.h) * 0.44) / 1550;
    s.cam.x = 0; s.cam.y = 0; s.follow = false;
    setFlags((f) => ({ ...f, follow: false }));
  }, []);

  const resetWorld = useCallback(() => {
    const s = S.current;
    s.engine.clear(); s.live.clear(); s.defOf.clear(); s.thrown.clear();
    s.rt = null; s.selected = null; s.simT = 0; s.belts = false; s.hz = false;
    s.follow = false; s.mode = "none"; s.hold = null; s.ptr.clear(); s.fields = [];
    s.tool = "fling"; s.toast = ""; s.toastT = 0;
    setToolState("fling"); setFlags((f) => ({ ...f, hz: false, follow: false }));
    setSel(null); setHint(false);
  }, []);

  const loadFields = useCallback(() => {
    const s = S.current;
    const sun = s.live.get("sun");
    const mu = sun ? G * sun.mass : 3.168e6;
    s.fields = [
      makeField(BELT_LAYOUT.asteroid.count, BELT_LAYOUT.asteroid.inner, BELT_LAYOUT.asteroid.outer, mu, "rgba(190,176,156,0.8)", 7),
      makeField(BELT_LAYOUT.kuiper.count, BELT_LAYOUT.kuiper.inner, BELT_LAYOUT.kuiper.outer, mu, "rgba(150,170,205,0.55)", 13),
    ];
  }, []);

  const spawnAll = useCallback(() => {
    const s = S.current;
    resetWorld();
    const h = spawnRealSolarSystem(s.engine, { belts: false });
    for (const [k, b] of h.byId) s.live.set(k, b);
    syncDefs(); loadFields(); s.belts = true; fit();
  }, [fit, loadFields, resetWorld, syncDefs]);

  const startMission = useCallback((m: MissionDef) => {
    const s = S.current;
    resetWorld();
    const rt = m.setup(s.engine);
    s.rt = rt;
    s.paused = false;
    for (const [k, b] of rt.handle.byId) s.live.set(k, b);
    syncDefs();
    loadFields();
    s.belts = m.id === "solar:stable-60";
    s.hz = !!rt.band;
    s.tool = m.tools[0] ?? "fling"; setToolState(s.tool);
    setFlags((f) => ({ ...f, hz: s.hz }));
    fit();
    if (m.id === "solar:moon-orbit" || m.id === "solar:habitable-safe") {
      const earth = rt.handle.byId.get("earth")!;
      const moonMission = m.id === "solar:moon-orbit";
      s.cam.zoom = moonMission ? 4 : (Math.min(s.size.w, s.size.h) * 0.46) / 420; s.cam.x = moonMission ? earth.x : 0; s.cam.y = moonMission ? earth.y : 0;
      if (moonMission) { s.selected = earth; s.follow = true; setFlags((f) => ({ ...f, follow: true })); }
    }
    if (m.id === "solar:jupiter-slingshot" || m.id === "solar:capture-comet") s.cam.zoom = (Math.min(s.size.w, s.size.h) * 0.44) / 900;
    setSheet(false); setHint(false);
  }, [fit, loadFields, resetWorld, syncDefs]);

  const select = useCallback((b: Body | null) => {
    const s = S.current;
    s.selected = b;
    if (!b) { s.follow = false; setFlags((f) => ({ ...f, follow: false })); }
    setSel(b ? s.defOf.get(b) ?? null : null);
    setInfoOpen(false);
  }, []);

  const spawnOne = useCallback((id: string) => {
    const s = S.current;
    syncDefs();
    const have = s.live.get(id);
    if (have) { select(have); s.cam.x = have.x; s.cam.y = have.y; return; }
    if (!s.live.get("sun")) { s.belts = false; }
    spawnCatalog(s.engine, id, s.live);
    syncDefs();
    const b = s.live.get(id) ?? s.live.get(`${id}-A`) ?? null;
    if (!s.fields.length) loadFields();
    if (b) { select(b); if (s.engine.bodies.length <= 3) { s.cam.zoom = (Math.min(s.size.w, s.size.h) * 0.44) / (BODY_BY_ID.get(id)?.a ?? 600) / 1.4; } }
  }, [loadFields, select, syncDefs]);

  const setTool = (t: Tool) => { S.current.tool = t; setToolState(t); };

  // ---------- main loop ----------
  useEffect(() => {
    const s = S.current;
    setSheet(window.innerWidth >= 700);
    s.reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (s.reduced) s.speed = 0.5;
    warmTextures(BODIES.map((b) => b.look));
    const cv = canvas.current!, host = wrap.current!;
    const ctx = cv.getContext("2d")!;
    // The continuous map holds its astronomical snapshot still while you aim.
    // Full simulation controls can resume time, and the standalone scene keeps its usual clock.
    if (cv.closest("[data-apsis-world]")) s.paused = true;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      // layout size, not getBoundingClientRect: the zoom world scales layers with CSS transforms
      s.size = { w: Math.max(200, host.clientWidth), h: Math.max(200, host.clientHeight) };
      cv.width = Math.round(s.size.w * dpr); cv.height = Math.round(s.size.h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(host);
    spawnAll();
    setHud((h) => ({ ...h, speed: s.speed }));

    let raf = 0, last = performance.now(), hudT = 0;
    const toScreen = (x: number, y: number) => ({ x: (x - s.cam.x) * s.cam.zoom + s.size.w / 2, y: (y - s.cam.y) * s.cam.zoom + s.size.h / 2 });
    const debugWindow = window as unknown as { __apsisSolar?: unknown };
    const debug = {
      get zoom() { return s.cam.zoom; }, get x() { return s.cam.x; }, get y() { return s.cam.y; },
      get width() { return s.size.w; }, get height() { return s.size.h; }, toScreen,
      snapshot: () => ({ time: s.simT, paused: s.paused, bodies: s.engine.bodies.length, ids: [...s.live.keys()],
        selected: s.selected ? s.defOf.get(s.selected)?.id ?? null : null,
        follow: s.follow, hz: s.hz, tool: s.tool, mission: s.rt?.id ?? null }),
    };
    debugWindow.__apsisSolar = debug;
    const labelRects: number[] = [];

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const realDt = Math.min(0.05, (now - last) / 1000); last = now;
      const eng = s.engine;
      const ts = s.paused ? 0 : s.speed;
      if (ts > 0) {
        const events = eng.frame(realDt, ts, 0);
        const dtSim = Math.min(0.28, Math.min(0.05, realDt) * ts);
        s.simT += dtSim;
        for (const ev of events) if (ev.type === "merge") { s.toast = "Collision: two bodies merged"; s.toastT = 2.5; }
        if (s.rt && s.rt.status === "running") MISSION_BY_ID.get(s.rt.id)?.step(s.rt, eng, dtSim);
        
      }
      draw(ts);
      s.toastT = Math.max(0, s.toastT - realDt);
      hudT += realDt;
      if (hudT > 0.2) {
        hudT = 0;
        setHud({ speed: s.speed, paused: s.paused, bodies: eng.bodies.length, t: s.simT, toast: s.toastT > 0 ? s.toast : "",
          mission: s.rt ? { id: s.rt.id, progress: s.rt.progress, status: s.rt.status, message: s.rt.message } : null });
      }
    };

    function draw(ts: number) {
      const { w, h } = s.size;
      const eng = s.engine;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (s.follow && s.selected && eng.bodies.includes(s.selected)) { s.cam.x += (s.selected.x - s.cam.x) * 0.18; s.cam.y += (s.selected.y - s.cam.y) * 0.18; }
      const z = s.cam.zoom;
      drawStars(ctx, w, h, s.cam.x * z, s.cam.y * z);
      syncDefsLite();
      let star: Body | null = null;
      for (const b of eng.bodies) if (b.kind === "star" && (!star || b.mass > star.mass)) star = b;
      const sunPos = star ? renderPosition(star, eng.alpha) : { x: 0, y: 0 };
      const sunS = toScreen(sunPos.x, sunPos.y);

      // Oort hint
      if (star) {
        ctx.fillStyle = "rgba(170,190,230,0.35)";
        const n = s.oort.length / 2;
        for (let i = 0; i < n; i++) {
          const p = toScreen(sunPos.x + s.oort[i * 2]!, sunPos.y + s.oort[i * 2 + 1]!);
          if (p.x > -2 && p.y > -2 && p.x < w + 2 && p.y < h + 2) ctx.fillRect(p.x, p.y, 1.4, 1.4);
        }
      }
      // habitable zone band
      if (s.hz && star && s.rt?.band) {
        const { inner, outer } = s.rt.band;
        ctx.beginPath(); ctx.arc(sunS.x, sunS.y, outer * z, 0, TAU); ctx.arc(sunS.x, sunS.y, inner * z, 0, TAU, true);
        ctx.fillStyle = "rgba(70,200,120,0.10)"; ctx.fill("evenodd");
        ctx.strokeStyle = "rgba(90,220,140,0.35)"; ctx.lineWidth = 1; ctx.stroke();
      } else if (s.hz && star) {
        const inner = 224.6, outer = 375.6;
        ctx.beginPath(); ctx.arc(sunS.x, sunS.y, outer * z, 0, TAU); ctx.arc(sunS.x, sunS.y, inner * z, 0, TAU, true);
        ctx.fillStyle = "rgba(70,200,120,0.10)"; ctx.fill("evenodd");
      }
      // belts
      if (s.belts && star) for (const f of s.fields) drawField(ctx, f, sunPos.x, sunPos.y, z, s.cam.x, s.cam.y, w, h, s.simT);

      // orbit guides
      if (s.orbits) {
        ctx.lineWidth = 1;
        for (const b of eng.bodies) {
          const def = s.defOf.get(b);
          if (!def || !def.parent) continue;
          const par = s.live.get(def.parent);
          if (!par) continue;
          const d = Math.hypot(b.x - par.x, b.y - par.y) * z;
          if (d < (def.cls === "moon" ? 14 : 8) || d > 6000) continue;
          const ps = toScreen(par.x, par.y);
          ctx.strokeStyle = def.cls === "moon" ? "rgba(160,190,230,0.14)" : "rgba(160,190,230,0.1)";
          ctx.beginPath(); ctx.arc(ps.x, ps.y, d, 0, TAU); ctx.stroke();
        }
      }
      // trails
      if (s.trails) {
        for (const b of eng.bodies) {
          const def = s.defOf.get(b);
          const isThrown = s.thrown.has(b);
          if (!isThrown && def && (def.cls === "moon" || def.cls === "star") && b !== s.selected) continue;
          if (b.trailLen < 2) continue;
          ctx.strokeStyle = isThrown ? "rgba(255,255,255,0.7)" : (def?.color ?? b.color); ctx.globalAlpha = isThrown ? 0.7 : 0.4; ctx.lineWidth = 1;
          ctx.beginPath();
          const start = (b.trailHead - b.trailLen + TRAIL_CAP) % TRAIL_CAP;
          for (let k = 0; k < b.trailLen; k++) {
            const i = (start + k) % TRAIL_CAP;
            const p = toScreen(b.trail[i * 2]!, b.trail[i * 2 + 1]!);
            if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          }
          ctx.stroke(); ctx.globalAlpha = 1;
        }
      }
      // bodies
      labelRects.length = 0;
      const items: Array<{ rank: number; text: string; x: number; y: number; r: number; a: number }> = [];
      for (const b of eng.bodies) {
        const def = s.defOf.get(b);
        const p = renderPosition(b, eng.alpha);
        const sp = toScreen(p.x, p.y);
        if (sp.x < -120 || sp.y < -120 || sp.x > w + 120 || sp.y > h + 120) continue;
        const intruder = s.rt?.intruder === b;
        const kind = s.thrown.get(b);
        const vr = def ? def.vr : intruder ? 6 : kind ? 1.3 : Math.max(1.2, b.radius * 1.6);
        const sr = Math.max(vr * Math.min(z, 6), def ? 1.2 : 1.5);
        let lx = 1, ly = 0;
        if (star && b !== star) { const dx = sunPos.x - p.x, dy = sunPos.y - p.y, d = Math.hypot(dx, dy) || 1; lx = dx / d; ly = dy / d; }
        const look = def?.look ?? (intruder ? "jupiter" : "fragment");
        const spinRate = def ? Math.sign(def.real.rotHours || 1) * (TAU / Math.min(40, Math.max(1.2, Math.abs(def.real.rotHours) / 24 * 2))) : 0;
        const spin = s.reduced ? 0 : s.simT * spinRate;
        const isStar = b.kind === "star";
        if (isStar) drawGlow(ctx, sp.x, sp.y, sr, "255,190,80", 1);
        const ring = def?.id === "saturn" ? "saturn" : def?.id === "uranus" ? "uranus" : null;
        if (ring) drawRings(ctx, sp.x, sp.y, sr, ring, false);
        const isComet = def?.cls === "comet" || kind === "comet";
        if (isComet && star) {
          const dx = sp.x - sunS.x, dy = sp.y - sunS.y, d = Math.hypot(dx, dy) || 1;
          const tail = Math.min(70, 9000 / Math.max(80, d / z)) * Math.min(z * 5, 1.4) + 6;
          const g = ctx.createLinearGradient(sp.x, sp.y, sp.x + (dx / d) * tail, sp.y + (dy / d) * tail);
          g.addColorStop(0, "rgba(190,225,255,0.55)"); g.addColorStop(1, "rgba(190,225,255,0)");
          ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.5, sr * 0.9); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(sp.x, sp.y); ctx.lineTo(sp.x + (dx / d) * tail, sp.y + (dy / d) * tail); ctx.stroke(); ctx.lineCap = "butt";
        }
        if (kind === "probe") {
          ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.2, 0, TAU); ctx.fill();
          ctx.strokeStyle = "rgba(255,255,255,0.4)"; ctx.beginPath(); ctx.arc(sp.x, sp.y, 5, 0, TAU); ctx.stroke();
        } else {
          drawSphere(ctx, sp.x, sp.y, sr, { look, color: def?.color ?? b.color, lx, ly, spin, emissive: isStar });
        }
        if (ring) drawRings(ctx, sp.x, sp.y, sr, ring, true);
        if (b === s.selected) {
          ctx.strokeStyle = "rgba(227,164,69,0.95)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.arc(sp.x, sp.y, Math.max(sr + 5, 9), 0, TAU); ctx.stroke(); ctx.setLineDash([]);
        }
        // label fade by zoom
        if (s.labels || b === s.selected) {
          let a = 1; let text = def?.name ?? (intruder ? (s.rt?.id === "solar:habitable-safe" ? "Migrating giant" : "Rogue planet") : kind === "comet" ? "Comet" : kind ? "Probe" : "");
          if (def?.id === "sl9") text = "Shoemaker-Levy 9";
          if (def && def.parent && def.cls !== "star") {
            const par = s.live.get(def.parent);
            if (par) {
              const pp = toScreen(par.x, par.y);
              const d = Math.hypot(sp.x - pp.x, sp.y - pp.y);
              a = def.cls === "moon" ? smoothstep(13, 32, d) : def.cls === "comet" || def.cls === "small" ? smoothstep(26, 70, d) : smoothstep(22, 58, d);
            }
          }
          if (b === s.selected || intruder || kind) a = 1;
          if (text && a > 0.03) items.push({ rank: b === s.selected ? 999 : intruder || kind ? 500 : def?.rank ?? 10, text, x: sp.x, y: sp.y, r: sr, a });
        }
      }
      // labels, highest rank first, skipping overlaps
      if (items.length) {
        items.sort((p, q) => q.rank - p.rank);
        ctx.font = "11px system-ui, sans-serif"; ctx.textBaseline = "middle";
        for (const it of items) {
          const tw = ctx.measureText(it.text).width;
          const x0 = it.x + it.r + 5, y0 = it.y - it.r - 4;
          let hit = false;
          for (let i = 0; i < labelRects.length; i += 4) {
            if (x0 < labelRects[i + 2]! && x0 + tw > labelRects[i]! && y0 - 7 < labelRects[i + 3]! && y0 + 7 > labelRects[i + 1]!) { hit = true; break; }
          }
          if (hit && it.rank < 999) continue;
          labelRects.push(x0, y0 - 7, x0 + tw, y0 + 7);
          ctx.fillStyle = `rgba(8,10,16,${0.55 * it.a})`; ctx.fillRect(x0 - 3, y0 - 7, tw + 6, 14);
          ctx.fillStyle = `rgba(232,236,250,${it.a})`; ctx.fillText(it.text, x0, y0);
        }
      }
      if (star && s.labels) {
        const a1 = smoothstep(0.04, 0.1, z) * 0.9;
        if (a1 > 0.03 && s.belts) {
          ctx.font = "10px system-ui, sans-serif"; ctx.fillStyle = `rgba(190,176,156,${a1})`; ctx.textAlign = "center";
          const ab = toScreen(sunPos.x, sunPos.y - BELT_LAYOUT.asteroid.outer - 20); ctx.fillText("Asteroid belt", ab.x, ab.y);
          ctx.fillStyle = `rgba(150,170,205,${a1})`;
          const kb = toScreen(sunPos.x, sunPos.y - BELT_LAYOUT.kuiper.outer - 20); ctx.fillText("Kuiper belt", kb.x, kb.y);
          ctx.fillStyle = `rgba(170,190,230,${Math.min(0.9, a1)})`;
          const oo = toScreen(sunPos.x, sunPos.y - BELT_LAYOUT.oort.radius * 1.06); ctx.fillText("Oort cloud (just a hint, to scale it is far farther)", oo.x, oo.y);
          ctx.textAlign = "start";
        }
      }
      // throw / fling arrow
      if ((s.mode === "throw" || s.mode === "hold") && (s.cur.x !== s.start.x || s.cur.y !== s.start.y)) {
        const o = s.mode === "throw" ? toScreen(s.startWorld.x, s.startWorld.y) : (s.hold ? toScreen(s.hold.x, s.hold.y) : s.start);
        ctx.strokeStyle = "#e3a445"; ctx.fillStyle = "#e3a445"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + s.cur.x - s.start.x, o.y + s.cur.y - s.start.y); ctx.stroke();
        if (s.mode === "throw") {
          const dxw = (s.cur.x - s.start.x) / z, dyw = (s.cur.y - s.start.y) / z;
          const v = flingVelocity(dxw, dyw, z);
          const ref = dominantBody(eng.bodies, s.startWorld.x, s.startWorld.y);
          let label = "";
          if (ref) {
            const d = Math.hypot(s.startWorld.x - ref.x, s.startWorld.y - ref.y);
            const e = 0.5 * v.speed * v.speed - (G * ref.mass) / Math.sqrt(d * d + SOFT * SOFT);
            const ratio = v.speed / Math.max(1e-6, circularSpeed(ref.mass, d));
            label = `${e >= 0 ? "Escape" : ratio < 0.55 ? "Fall" : ratio > 0.85 && ratio < 1.2 ? "Orbit" : "Ellipse"} vs ${s.defOf.get(ref)?.name ?? "Sun"} · ${v.speed.toFixed(0)}`;
          }
          ctx.font = "12px system-ui, sans-serif"; ctx.fillText(label, o.x + 10, o.y - 12);
        }
      }
      void ts;
    }
    function syncDefsLite() { /* defOf is refreshed on spawn and by the HUD tick */ }

    // keep defs in sync for bodies that vanished (merges)
    let active = true;
    const gc = window.setInterval(() => { if (active) syncDefs(); }, 500);
    const stopActivity = observeSceneActivity(cv, (running) => {
      active = running;
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = running ? requestAnimationFrame(frame) : 0;
    });
    return () => {
      stopActivity(); cancelAnimationFrame(raf); ro.disconnect(); clearInterval(gc);
      if (debugWindow.__apsisSolar === debug) delete debugWindow.__apsisSolar;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------- pointer input ----------
  const world = (px: number, py: number) => { const s = S.current; return { x: (px - s.size.w / 2) / s.cam.zoom + s.cam.x, y: (py - s.size.h / 2) / s.cam.zoom + s.cam.y }; };
  const local = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const zoomAt = (px: number, py: number, factor: number) => {
    const s = S.current; const before = world(px, py);
    s.cam.zoom = Math.min(64, Math.max(0.03, s.cam.zoom * factor));
    const after = world(px, py); s.cam.x += before.x - after.x; s.cam.y += before.y - after.y;
  };
  // [merge:zoom-world] scroll zooms toward the cursor; at the far limits the zoom world moves to the next scale
  const zoomRef = useRef(zoomAt);
  zoomRef.current = zoomAt;
  useEffect(() => {
    const w = window as unknown as { __apsisScroll?: Record<string, (d: number, x: number, y: number) => boolean>; __apsisEntry?: { id: string; direction: string } };
    const MIN_Z = 0.05, EARTH_HANDOFF_Z = 8, MAX_Z = 64;
    if (w.__apsisEntry?.id === "solar:scene") {
      if (w.__apsisEntry.direction === "in") S.current.cam.zoom = MIN_Z;
      else if (w.__apsisEntry.direction === "out") {
        const earth = S.current.live.get("earth");
        if (earth) { S.current.cam.x = earth.x; S.current.cam.y = earth.y; }
        S.current.cam.zoom = MAX_Z;
      }
    }
    const scroll = (d: number, fx: number, fy: number) => {
      const state = S.current;
      const z0 = state.cam.zoom, f = Math.exp(-d * 1.09);
      if (f < 1 && z0 <= MIN_Z * 1.001) return false;
      // Earth is the *only* Solar System body that leads into the Earth scene.
      // Zooming into Mercury, Mars or empty space must never teleport to Earth.
      const earth = state.live.get("earth");
      const ex = earth ? (earth.x - state.cam.x) * z0 + state.size.w / 2 : Infinity;
      const ey = earth ? (earth.y - state.cam.y) * z0 + state.size.h / 2 : Infinity;
      const onEarth = Math.hypot(fx - ex, fy - ey) <= Math.max(38, Math.min(100, (state.defOf.get(earth!)?.vr ?? 3) * z0));
      if (f > 1 && z0 >= EARTH_HANDOFF_Z * 0.999 && onEarth) return false;
      // Other planets can be enlarged beyond the Earth-scene handoff level.
      if (f > 1 && z0 >= MAX_Z * 0.999) return true;
      zoomRef.current(fx, fy, Math.min(MAX_Z, Math.max(MIN_Z, z0 * f)) / z0);
      return true;
    };
    (w.__apsisScroll ??= {})["solar:scene"] = scroll;
    return () => { if (w.__apsisScroll?.["solar:scene"] === scroll) delete w.__apsisScroll["solar:scene"]; };
  }, []);
  const onDown = (e: React.PointerEvent) => {
    const s = S.current; const p = local(e);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    s.ptr.set(e.pointerId, p);
    if (s.ptr.size === 2) {
      if (s.mode === "hold" && s.hold) { s.engine.endHold(false, 0, 0); s.hold = null; }
      const [a, b] = [...s.ptr.values()]; s.mode = "pinch"; s.pinch = { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), z: s.cam.zoom }; return;
    }
    s.start = p; s.cur = p; s.moved = 0; s.startWorld = world(p.x, p.y);
    const hit = s.engine.pick(s.startWorld.x, s.startWorld.y, s.cam.zoom);
    const noHold = hit && s.defOf.get(hit)?.cls === "star" && s.tool !== "fling";
    if (s.tool !== "fling" && (!hit || noHold)) { s.mode = "throw"; return; }
    if (hit) { s.mode = "hold"; s.hold = hit; s.engine.beginHold(hit.id); return; }
    s.mode = "pan";
  };
  const onMove = (e: React.PointerEvent) => {
    const s = S.current; const p = local(e);
    if (!s.ptr.has(e.pointerId)) return;
    const prev = s.ptr.get(e.pointerId)!; s.ptr.set(e.pointerId, p);
    if (s.mode === "pinch" && s.ptr.size >= 2) {
      const [a, b] = [...s.ptr.values()]; const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const cx = (a!.x + b!.x) / 2, cy = (a!.y + b!.y) / 2;
      const target = s.pinch.z * (d / Math.max(1, s.pinch.d)); zoomAt(cx, cy, target / s.cam.zoom); return;
    }
    s.cur = p; s.moved = Math.max(s.moved, Math.hypot(p.x - s.start.x, p.y - s.start.y));
    if (s.mode === "pan") { s.cam.x -= (p.x - prev.x) / s.cam.zoom; s.cam.y -= (p.y - prev.y) / s.cam.zoom; if (s.follow) setFlags((f) => ({ ...f, follow: false })); s.follow = false; }
  };
  const onUp = (e: React.PointerEvent) => {
    const s = S.current; const wasPinch = s.mode === "pinch";
    s.ptr.delete(e.pointerId);
    if (e.type === "pointercancel") {
      if (s.hold) s.engine.endHold(false, 0, 0);
      s.hold = null;
      s.mode = "none";
      return;
    }
    if (wasPinch) { if (s.ptr.size < 2) s.mode = "none"; return; }
    const dx = (s.cur.x - s.start.x) / s.cam.zoom, dy = (s.cur.y - s.start.y) / s.cam.zoom;
    if (s.mode === "hold" && s.hold) {
      const body = s.hold;
      if (s.moved < 8) { s.engine.endHold(false, 0, 0); select(body); }
      else { const v = flingVelocity(dx, dy, s.cam.zoom); s.engine.endHold(true, v.vx, v.vy); }
      s.hold = null;
    } else if (s.mode === "throw" && s.moved >= 4) {
      const kind = s.tool as ProbeKind;
      const ref = dominantBody(s.engine.bodies, s.startWorld.x, s.startWorld.y);
      const v = flingVelocity(dx, dy, s.cam.zoom);
      const b = s.engine.spawn({
        x: s.startWorld.x, y: s.startWorld.y, vx: (ref?.vx ?? 0) + v.vx, vy: (ref?.vy ?? 0) + v.vy,
        mass: kind === "comet" ? 0.05 : 0.01, color: kind === "comet" ? "#cfe8ff" : "#ffffff", kind: "rock", form: "rock", planet: kind === "comet" ? "comet" : "debris",
      });
      if (b) { b.radius = 0.5; s.thrown.set(b, kind); if (s.rt) registerProbe(s.rt, b, kind); }
    } else if (s.mode === "pan" && s.moved < 6) select(null);
    s.mode = "none";
  };
  const onWheel = (e: React.WheelEvent) => { const p = local(e as unknown as React.PointerEvent); const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? S.current.size.h : 1; zoomAt(p.x, p.y, Math.exp(-e.deltaY * unit * 0.0012)); };

  // ---------- UI ----------
  const btn = "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";
  const on = "border-primary/70 text-primary";
  const setSpeed = (v: number) => { S.current.speed = v; S.current.paused = false; setHud((h) => ({ ...h, speed: v, paused: false })); };
  const togglePause = () => { S.current.paused = !S.current.paused; setHud((h) => ({ ...h, paused: S.current.paused })); };
  const flag = (k: "labels" | "trails" | "orbits" | "hz") => { const s = S.current; s[k] = !s[k]; setFlags((f) => ({ ...f, [k]: s[k] })); };
  const mission = hud.mission ? MISSIONS.find((m) => m.id === hud.mission!.id) ?? null : null;
  const entry = sel ? bodyEntry(sel) : null;

  return (
    <div className="flex h-full w-full select-none flex-col overflow-hidden bg-black text-fg">
    <div ref={wrap} className="relative min-h-0 flex-1 overflow-hidden">
      <canvas ref={canvas} aria-label="Real Solar System simulation" className="absolute inset-0 h-full w-full touch-none"
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onWheel={onWheel} />

      <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start gap-1.5 p-2">
        <button type="button" className={`${btn} pointer-events-auto`} onClick={onExit} aria-label="Exit Solar System">← Exit</button>
        <div className="pointer-events-auto flex gap-1 rounded-lg border border-border bg-surface/90 p-1">
          <button type="button" className={`${btn} min-w-11 ${hud.paused ? on : ""}`} onClick={togglePause} aria-label={hud.paused ? "Resume" : "Pause"}>{hud.paused ? "▶" : "❚❚"}</button>
          {SPEEDS.map((v) => (<button key={v} type="button" className={`${btn} ${!hud.paused && hud.speed === v ? on : ""}`} onClick={() => setSpeed(v)}>{v}×</button>))}
        </div>
        <button type="button" className={`${btn} pointer-events-auto`} onClick={() => { const s = S.current; s.follow = false; fit(); }}>Fit all</button>
      </div>

      <div className="pointer-events-none absolute inset-x-2 bottom-2 top-28 flex flex-col gap-2 overflow-y-auto overscroll-contain sm:contents">
      {hud.mission && mission ? (
        <div className="pointer-events-auto w-full max-w-md shrink-0 rounded-xl border border-border bg-surface/95 p-3 text-sm backdrop-blur sm:absolute sm:left-auto sm:right-2 sm:top-2 sm:w-80">
          <div className="flex items-center justify-between gap-2">
            <strong className="font-medium">{mission.title}</strong>
            <span className="text-muted">{hud.mission.status === "won" ? "Complete" : hud.mission.status === "lost" ? "Failed" : "Running"}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded bg-surface-2"><div className="h-full bg-primary transition-all" style={{ width: `${Math.round(hud.mission.progress * 100)}%` }} /></div>
          <p className="mt-2 text-muted">{hud.mission.message || mission.hint}</p>
          {hud.mission.status === "running" ? <p className={`mt-1 text-xs text-muted ${sel ? "hidden sm:block" : ""}`}>{mission.brief}</p> : null}
          {hint ? <p className="mt-1 text-xs text-primary">{mission.hint}</p> : null}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button type="button" className={btn} onClick={() => startMission(mission)}>Retry</button>
            <button type="button" className={btn} onClick={() => setHint((h) => !h)}>Hint</button>
            {mission.tools.map((t) => (<button key={t} type="button" className={`${btn} ${tool === t ? on : ""}`} onClick={() => setTool(tool === t ? "fling" : t)}>Throw {t}</button>))}
            <button type="button" className={btn} onClick={() => { spawnAll(); setTab("bodies"); }}>Leave</button>
          </div>
        </div>
      ) : null}

      {entry && sel ? (
        <div className="pointer-events-auto w-[min(22rem,100%)] shrink-0 rounded-xl border border-border bg-surface/95 p-3 text-sm backdrop-blur sm:absolute sm:left-2 sm:top-14 sm:w-[min(22rem,calc(100%-1rem))]">
          <div className="flex items-center justify-between gap-2">
            <div><strong className="font-medium">{entry.title}</strong> <span className="text-muted">· {entry.category}</span></div>
            <button type="button" className={btn} onClick={() => select(null)} aria-label="Close info">✕</button>
          </div>
          <ul className="mt-1.5 space-y-0.5 text-xs text-muted">{(entry.facts ?? []).slice(0, infoOpen ? 14 : 4).map((f) => <li key={f}>{f}</li>)}</ul>
          {infoOpen ? <p className="mt-2 text-xs">{entry.body}</p> : null}
          <div className="mt-2 flex gap-1.5">
            <button type="button" className={btn} onClick={() => setInfoOpen((v) => !v)}>{infoOpen ? "Less" : "More"}</button>
            <button type="button" className={`${btn} ${flags.follow ? on : ""}`} onClick={() => { const s = S.current; s.follow = !s.follow; if (s.follow && s.selected) s.cam.zoom = Math.max(s.cam.zoom, 0.6); setFlags((f) => ({ ...f, follow: s.follow })); }}>Follow</button>
          </div>
        </div>
      ) : null}
      </div>

      {hud.toast ? <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border border-border bg-surface/95 px-3 py-1.5 text-sm">{hud.toast}</div> : null}
      {hud.mission && hud.mission.status !== "running" ? (
        <div className={`pointer-events-none absolute left-1/2 top-1/3 w-[min(24rem,90%)] -translate-x-1/2 rounded-xl border bg-surface/95 p-4 text-center text-sm ${hud.mission.status === "won" ? "border-primary" : "border-danger"}`}>
          <div className="text-base font-medium">{hud.mission.status === "won" ? "Mission complete" : "Mission failed"}</div>
          <p className="mt-1 text-muted">{hud.mission.message}</p>
        </div>
      ) : null}

    </div>
      <div className="border-t border-border bg-surface/95">
        <div className="flex items-center gap-1.5 overflow-x-auto p-2 [&>button]:shrink-0">
          {(["bodies", "missions", "view"] as Tab[]).map((t) => (<button key={t} type="button" className={`${btn} ${tab === t && sheet ? on : ""}`} onClick={() => { if (tab === t) setSheet((v) => !v); else { setTab(t); setSheet(true); } }}>{t === "bodies" ? "Bodies" : t === "missions" ? "Missions" : "View"}</button>))}
          <span className="mx-1 h-5 w-px shrink-0 bg-border" />
          <button type="button" className={`${btn} ${tool === "fling" ? on : ""}`} onClick={() => setTool("fling")} title="Drag a world to fling it">Fling</button>
          <button type="button" className={`${btn} ${tool === "probe" ? on : ""}`} onClick={() => setTool("probe")} title="Drag on empty space to throw a probe">Probe</button>
          <button type="button" className={`${btn} ${tool === "comet" ? on : ""}`} onClick={() => setTool("comet")} title="Drag on empty space to throw a comet">Comet</button>
          <span className="ml-auto shrink-0 whitespace-nowrap text-xs text-muted">{hud.bodies} bodies · t {hud.t.toFixed(0)} s</span>
        </div>
        {sheet ? (
          <div className="max-h-[36vh] overflow-y-auto border-t border-border p-2 text-sm">
            {tab === "bodies" ? (
              <div className="space-y-2">
                <button type="button" className={`${btn} w-full font-medium text-primary`} onClick={spawnAll}>Real Solar System (one click)</button>
                {GROUPS.map(([title, test]) => (
                  <div key={title}>
                    <div className="mb-1 text-xs uppercase tracking-wide text-muted">{title}</div>
                    <div className="flex flex-wrap gap-1.5">
                      {BODIES.filter(test).map((b) => (
                        <button key={b.id} type="button" className={btn} title={b.hint} onClick={() => spawnOne(b.id)}>
                          <span className="mr-1.5 inline-block size-2 rounded-full align-middle" style={{ background: b.color }} />{b.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <button type="button" className={btn} onClick={() => { resetWorld(); }}>Clear</button>
                <p className="text-xs text-muted">{SCALE_NOTE}</p>
              </div>
            ) : null}
            {tab === "missions" ? (
              <div className="space-y-1.5">
                {MISSIONS.map((m) => (
                  <button key={m.id} type="button" className={`${btn} block w-full text-left`} onClick={() => startMission(m)}>
                    <span className="font-medium">{m.title}</span><span className="block text-xs text-muted">{m.brief}</span>
                  </button>
                ))}
              </div>
            ) : null}
            {tab === "view" ? (
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={`${btn} ${flags.labels ? on : ""}`} onClick={() => flag("labels")}>Labels</button>
                <button type="button" className={`${btn} ${flags.trails ? on : ""}`} onClick={() => flag("trails")}>Trails</button>
                <button type="button" className={`${btn} ${flags.orbits ? on : ""}`} onClick={() => flag("orbits")}>Orbit rings</button>
                <button type="button" className={`${btn} ${flags.hz ? on : ""}`} onClick={() => flag("hz")}>Habitable zone</button>
                <p className="w-full text-xs text-muted">Drag to pan, pinch or scroll to zoom. Tap a world for facts, then Follow. Planets are drawn from an oblique, stylised view so rings and tilts read. Sizes and masses are exaggerated, see Bodies.</p>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
