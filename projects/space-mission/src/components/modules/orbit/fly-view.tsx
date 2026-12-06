import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { A_MOON, DEG, MU_EARTH, OMEGA_EARTH, R_EARTH, R_MOON, TAU } from "@/modules/orbit/constants";
import { gmst, julianDate, sunDirection } from "@/modules/orbit/astro";
import {
  circularBodyAt,
  createEarthMoonWorld,
  DEFAULT_SHIP,
  newEarthMoonAttractors,
  orbitAboutEarth,
  type CircularBody,
} from "@/modules/orbit/earth-moon";
import { formatDuration, formatKm } from "@/modules/orbit/kepler";
import {
  autopilotThrottle,
  newAutopilot,
  planCircularize,
  planHohmannTo,
  planMoonTransfer,
  planRendezvous,
  type Autopilot,
  type Plan,
} from "@/modules/orbit/maneuver";
import { createMission, MISSIONS, updateMission, type MissionDef, type MissionRuntime } from "@/modules/orbit/missions";
import { createShip, applySas, predictTrajectory, rotateShip, stepShip, type Prediction } from "@/modules/orbit/ship-core";
import { createDock, DOCK, lvlhFromInertial, practiceDock, stepDock, type DockState } from "@/modules/orbit/docking";
import { circularState } from "@/modules/orbit/earth-moon";
import { drawEarth, makeView } from "./earth-draw";
import { drawDock } from "./docking-view";
import { HoldButton, newPad, usePadKeys } from "./ship-pad";
import { prefersReducedMotion, useCanvasLoop } from "./use-canvas-loop";
import { Btn, fmtInt, Panel, Stat } from "./ui";

export type FlyInit = { x: number; y: number; vx: number; vy: number } | null;

const FREE: MissionDef = {
  id: "orbit:free" as MissionDef["id"],
  title: "Free flight",
  brief: "Sandbox: 9 km/s of Δv from a 300 km orbit. Try anything: Hohmann transfers, the Moon, gravity assists.",
  hint: "",
  dvBudget: 9,
  difficulty: 1,
  setup: () => {
    const c = circularState(R_EARTH + 300, 0);
    return { phase0: 100 * DEG, ship: createShip(c.x, c.y, c.vx, c.vy, Math.PI / 2), bodies: [] };
  },
};

const WARPS = [1, 5, 20, 100, 500, 2000, 10000, 50000];
const VIEW_VIEW = makeView(-Math.PI / 2, Math.PI / 2);

export default function FlyView({ init, onSwitch }: { init: FlyInit; onSwitch: (m: "reentry", s: { x: number; y: number; vx: number; vy: number }) => void }) {
  const reduced = useRef(prefersReducedMotion()).current;
  const [menu, setMenu] = useState(!init);
  const [def, setDef] = useState<MissionDef>(FREE);
  const [warpIdx, setWarpIdx] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [planMsg, setPlanMsg] = useState("");
  const [panel, setPanel] = useState(false);
  const [hudOpen, setHudOpen] = useState(() => typeof window !== "undefined" && window.innerWidth > 700);
  const [follow, setFollow] = useState<"ship" | "earth">("earth");
  const [dockUi, setDockUi] = useState<"off" | "ready" | "on">("off");
  const [hud, setHud] = useState<Record<string, string | number | boolean>>({});
  const epoch = useMemo(() => Date.now(), []);
  const jd0 = useMemo(() => julianDate(epoch), [epoch]);
  const g0 = useMemo(() => gmst(jd0), [jd0]);

  const R = useRef({
    mission: null as MissionRuntime | null,
    ap: newAutopilot([]) as Autopilot,
    att: newEarthMoonAttractors(),
    pad: newPad(),
    pred: undefined as Prediction | undefined,
    predT: 0,
    viewKm: 16000,
    follow: "earth" as "ship" | "earth",
    warp: 1,
    effWarp: 1,
    hudT: 0,
    dock: null as DockState | null,
    dockTrail: [] as number[],
    dockStart: null as DockState | null,
    dockInput: { ix: 0, iy: 0 },
    sun: new Float64Array(3),
    tmp: { x: 0, y: 0, vx: 0, vy: 0 },
    mp: { x: 0, y: 0 },
    reentryFired: false,
    flame: 0,
  });
  R.current.warp = WARPS[warpIdx];
  R.current.follow = follow;
  sunDirection(jd0, R.current.sun);

  const start = useCallback(
    (d: MissionDef, fromState?: FlyInit) => {
      const m = createMission(d);
      if (fromState) {
        Object.assign(m.ship, { x: fromState.x, y: fromState.y, vx: fromState.vx, vy: fromState.vy });
        m.ship.heading = Math.atan2(fromState.vy, fromState.vx);
      }
      m.cfg = { ...DEFAULT_SHIP, dvBudget: d.dvBudget };
      const r = R.current;
      Object.assign(r.pad, newPad());
      r.predT = 0; r.hudT = 0; r.dockTrail = []; r.dockStart = null;
      r.mission = m;
      r.ap = newAutopilot([]);
      r.pred = undefined;
      r.dock = null;
      r.reentryFired = false;
      r.viewKm = Math.max(9000, (Math.hypot(m.ship.x, m.ship.y) - 0) * 2.1);
      if (d.id === "orbit:slingshot") r.viewKm = 260000;
      if (d.id === "orbit:cleanup") r.viewKm = 9500;
      setDef(d);
      setPlan(null);
      setPlanMsg("");
      setDockUi("off");
      setWarpIdx(0);
      setMenu(false);
    },
    [],
  );

  useEffect(() => {
    if (init) start({ ...FREE, title: "Free flight (from launch)", setup: FREE.setup }, init);
    else if (!R.current.mission) start(FREE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const padRef = useRef(R.current.pad);
  useEffect(() => {
    const w = window as unknown as { __apsisFlight?: unknown };
    const debug = {
      snapshot: () => {
        const r = R.current, ship = r.mission?.ship;
        return ship ? { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy, heading: ship.heading,
          time: ship.t, fuelUsed: ship.dvUsed, pad: { ...r.pad }, dock: r.dock ? { ...r.dock } : null } : null;
      },
    };
    w.__apsisFlight = debug;
    return () => { if (w.__apsisFlight === debug) delete w.__apsisFlight; };
  }, []);
  usePadKeys(
    padRef,
    useCallback((k: string, down: boolean) => {
      if (!down) return;
      if (k === ".") setWarpIdx((i) => Math.min(WARPS.length - 1, i + 1));
      if (k === ",") setWarpIdx((i) => Math.max(0, i - 1));
    }, []),
  );

  const doPlan = (kind: "circ-ap" | "circ-pe" | "geo" | "iss" | "moon") => {
    const m = R.current.mission;
    if (!m) return;
    setPlanMsg("");
    let p: Plan | null = null;
    if (kind === "circ-ap") p = planCircularize(m.ship, m.cfg, "apo");
    else if (kind === "circ-pe") p = planCircularize(m.ship, m.cfg, "peri");
    else if (kind === "geo") p = planHohmannTo(m.ship, m.cfg, 42164, "GEO");
    else if (kind === "iss") {
      const b = m.bodies[0];
      if (b) p = planRendezvous(m.ship, m.cfg, { r: b.r, angleNow: b.angle0 + Math.sqrt(MU_EARTH / b.r ** 3) * m.ship.t, omega: Math.sqrt(MU_EARTH / b.r ** 3) });
    } else if (kind === "moon") p = planMoonTransfer(m.ship, m.cfg, m.world);
    if (!p) setPlanMsg("No plan: needs a bound, near-circular, counter-clockwise orbit above the atmosphere.");
    setPlan(p);
  };
  const execute = () => {
    if (!plan) return;
    // fresh runtime copies of the nodes (they carry state)
    R.current.ap = newAutopilot(plan.nodes.map((n) => ({ ...n, armed: false, burning: false, done: false })));
    setPlan(null);
    setPlanMsg("Autopilot armed. It will align, burn and warp-limit itself. Raise warp to skip the coast.");
  };

  const canvasRef = useCanvasLoop(({ ctx, w, h, dt, t: wall }) => {
    const r = R.current;
    const m = r.mission;
    if (!m) return;
    const pad = r.pad;
    const ship = m.ship;

    // ----- docking mini-game -----
    if (r.dock) {
      const d = r.dock;
      const ix = (pad.up ? 1 : 0) - (pad.down ? 1 : 0);
      const iy = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
      r.dockInput.ix = ix;
      r.dockInput.iy = iy;
      const before = d.phase;
      stepDock(d, ix, iy, dt * (r.warp > 1 ? Math.min(4, r.warp) : 1));
      if (d.t % 1 < dt) {
        r.dockTrail.push(d.x, d.y);
        if (r.dockTrail.length > 600) r.dockTrail.splice(0, 2);
      }
      drawDock(ctx, w, h, d, r.dockTrail, r.dockInput);
      if (before === "approach" && d.phase === "docked" && m.def.id === "orbit:dock-iss") {
        m.dockDone = true;
        updateMission(m);
      }
      r.hudT += dt;
      if (r.hudT > 0.1) {
        r.hudT = 0;
        const dist = Math.hypot(d.x, d.y);
        const sp = Math.hypot(d.vx, d.vy);
        setHud({
          dock: true,
          dockDist: dist,
          dockSpeed: sp,
          dockRcs: DOCK.rcsBudget - d.rcsUsed,
          dockPhase: d.phase,
          dockMsg: d.message,
          dockLat: d.x,
          status: m.status,
          reason: m.reason,
          progress: m.progress,
        });
      }
      return;
    }

    // ----- flight simulation -----
    const ap = r.ap;
    // auto warp limiting
    let W = r.warp;
    const burning = ap.active && ap.timeToBurn <= 0;
    if (pad.thrust || burning) W = Math.min(W, 10);
    if (ap.active && Number.isFinite(ap.timeToBurn) && ap.timeToBurn > 0) W = Math.min(W, Math.max(1, (ap.timeToBurn - 25) / (dt * 3)));
    if (ship.atmo >= 0) W = 1;
    r.effWarp = W;
    if (m.status === "running" && ship.alive) {
      if (pad.sas) {
        ship.sas = pad.sas;
        pad.sas = null;
      }
      const turn = (pad.left ? 1 : 0) - (pad.right ? 1 : 0);
      rotateShip(ship, m.cfg, turn, dt);
      applySas(ship, m.cfg, dt);
      let rem = dt * W;
      let guard = 0;
      while (rem > 1e-9 && guard++ < 400) {
        const manual = pad.thrust ? 1 : 0;
        const chunk = ap.active && ap.timeToBurn <= 60 ? Math.min(rem, 1) : pad.thrust ? Math.min(rem, 1) : rem;
        const th = ap.active ? autopilotThrottle(ap, ship, m.cfg, chunk) : manual;
        stepShip(ship, m.cfg, ap.active ? th : manual, m.world, r.att, chunk);
        rem -= chunk;
        if (!ship.alive || ship.atmo >= 0) break;
      }
      updateMission(m);
      r.flame = ship.throttle;
      if (m.dockReady && !r.dock) setDockUi("ready");
      if (ship.alive && ship.atmo >= 0 && !r.reentryFired) {
        r.reentryFired = true;
        onSwitch("reentry", { x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy });
      }
    }

    // ----- prediction (8 Hz) -----
    r.predT += dt;
    const o = orbitAboutEarth(ship);
    if (r.predT > 0.12 && ship.alive) {
      r.predT = 0;
      const span = o.bound ? Math.min(o.period * 1.04, 10 * 86400) : 8 * 86400;
      r.pred = predictTrajectory(ship, m.cfg, m.world, r.att, { maxSpan: span, maxPoints: 1400, trackAttractors: 2 }, r.pred);
    }

    // ----- camera -----
    m.world.moonPos(ship.t, r.mp);
    const ppk = Math.min(w, h) / 2 / r.viewKm;
    const fx = r.follow === "ship" ? ship.x : 0;
    const fy = r.follow === "ship" ? ship.y : 0;
    const cx = w / 2,
      cy = h * 0.46;
    const X = (x: number) => cx + (x - fx) * ppk;
    const Y = (y: number) => cy - (y - fy) * ppk;

    ctx.fillStyle = "#04060a";
    ctx.fillRect(0, 0, w, h);
    // star dust (parallax-free)
    ctx.fillStyle = "rgba(207,216,255,0.5)";
    for (let i = 0; i < 90; i++) ctx.fillRect(((i * 997) % 1000) / 1000 * w, ((i * 619) % 1000) / 1000 * h, 1, 1);

    const earthPx = R_EARTH * ppk;
    const ecx = X(0),
      ecy = Y(0);
    if (earthPx > 3) {
      drawEarth(ctx, ecx, ecy, earthPx, VIEW_VIEW, g0 + OMEGA_EARTH * ship.t, r.sun, { land: earthPx > 18, atmosphere: true });
    } else {
      ctx.fillStyle = "#2f78b5";
      ctx.beginPath();
      ctx.arc(ecx, ecy, 3, 0, TAU);
      ctx.fill();
    }
    // atmosphere top (120 km)
    if (earthPx > 40) {
      ctx.strokeStyle = "rgba(120,190,255,0.25)";
      ctx.beginPath();
      ctx.arc(ecx, ecy, (R_EARTH + 120) * ppk, 0, TAU);
      ctx.stroke();
    }
    // Moon orbit + Moon
    ctx.strokeStyle = "rgba(142,182,198,0.25)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(ecx, ecy, A_MOON * ppk, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    const mxp = X(r.mp.x),
      myp = Y(r.mp.y);
    const mr = Math.max(4, R_MOON * ppk);
    ctx.fillStyle = "#b9bfc4";
    ctx.beginPath();
    ctx.arc(mxp, myp, mr, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.5)"; // night half (Sun roughly along +x for the flat game plane)
    ctx.beginPath();
    ctx.arc(mxp, myp, mr, Math.PI / 2, -Math.PI / 2, false);
    ctx.fill();
    ctx.fillStyle = "#8eb6c6";
    ctx.font = "11px system-ui";
    ctx.fillText("Moon", mxp + mr + 4, myp + 4);
    // lunar SOI-ish ring for orientation (not used by physics)
    if (mr > 1) {
      ctx.strokeStyle = "rgba(142,182,198,0.18)";
      ctx.beginPath();
      ctx.arc(mxp, myp, 66000 * ppk, 0, TAU);
      ctx.stroke();
    }
    // GEO ring for the GEO mission
    if (m.def.id === "orbit:geo-sat") {
      ctx.strokeStyle = "rgba(201,167,255,0.6)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(ecx, ecy, 42164 * ppk, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#c9a7ff";
      ctx.fillText("GEO target", ecx + 42164 * ppk * 0.707 + 6, ecy - 42164 * ppk * 0.707);
    }
    // bodies (ISS / debris)
    for (const b of m.bodies) {
      circularBodyAt(b, ship.t, r.tmp);
      const bx = X(r.tmp.x),
        by = Y(r.tmp.y);
      const cap = m.captured[b.id];
      ctx.strokeStyle = "rgba(255,225,77,0.2)";
      ctx.beginPath();
      ctx.arc(ecx, ecy, b.r * ppk, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = cap ? "#555" : b.id === "iss" ? "#ffe14d" : "#ff8a5c";
      ctx.beginPath();
      ctx.arc(bx, by, b.id === "iss" ? 5 : 3.5, 0, TAU);
      ctx.fill();
      if (!cap) ctx.fillText(b.name, bx + 8, by + 4);
      if (!cap && ship.alive && Math.hypot(r.tmp.x - ship.x, r.tmp.y - ship.y) * ppk < 160) {
        ctx.strokeStyle = "rgba(122,255,180,0.5)";
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(6, 30 * ppk), 0, TAU);
        ctx.stroke();
      }
    }
    // predicted path
    const pr = r.pred;
    if (pr && pr.count > 1 && ship.alive) {
      ctx.strokeStyle = "rgba(107,220,255,0.9)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (let i = 0; i < pr.count; i++) {
        const px = X(pr.path[i * 2]),
          py = Y(pr.path[i * 2 + 1]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
      const c = pr.closest[1];
      if (c && c.dist < 250000) {
        // ghost Moon where it will be at closest approach, and the ship's position then
        const gx = X(c.x),
          gy = Y(c.y);
        ctx.strokeStyle = "rgba(255,216,107,0.8)";
        ctx.beginPath();
        ctx.arc(gx, gy, Math.max(5, R_MOON * ppk), 0, TAU);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(X(c.sx), Y(c.sy));
        ctx.stroke();
        ctx.fillStyle = "#ffd86b";
        ctx.fillText(`${formatKm(c.dist - R_MOON)} above Moon · T+${formatDuration(c.t)}`, gx + 10, gy - 8);
      }
      if (pr.crash) {
        const ex = X(pr.path[(pr.count - 1) * 2]),
          ey = Y(pr.path[(pr.count - 1) * 2 + 1]);
        ctx.strokeStyle = "#e36a4a";
        ctx.beginPath();
        ctx.moveTo(ex - 5, ey - 5);
        ctx.lineTo(ex + 5, ey + 5);
        ctx.moveTo(ex + 5, ey - 5);
        ctx.lineTo(ex - 5, ey + 5);
        ctx.stroke();
      }
    }
    // Pe / Ap markers
    if (o.bound && ship.alive) {
      ctx.font = "10px system-ui";
      const pe = o.periapsis,
        ap2 = o.apoapsis;
      ctx.fillStyle = "#7affb4";
      ctx.fillRect(X(pe * Math.cos(o.argp)) - 2, Y(pe * Math.sin(o.argp)) - 2, 4, 4);
      ctx.fillText(`Pe ${fmtInt(pe - R_EARTH)} km`, X(pe * Math.cos(o.argp)) + 6, Y(pe * Math.sin(o.argp)) + 3);
      ctx.fillStyle = "#ffb347";
      ctx.fillRect(X(ap2 * Math.cos(o.argp + Math.PI)) - 2, Y(ap2 * Math.sin(o.argp + Math.PI)) - 2, 4, 4);
      ctx.fillText(`Ap ${fmtInt(ap2 - R_EARTH)} km`, X(ap2 * Math.cos(o.argp + Math.PI)) + 6, Y(ap2 * Math.sin(o.argp + Math.PI)) + 3);
    }
    // ship
    if (ship.alive) {
      const sx = X(ship.x),
        sy = Y(ship.y);
      ctx.strokeStyle = "rgba(231,226,214,0.6)";
      ctx.beginPath();
      ctx.arc(sx, sy, 11, 0, TAU);
      ctx.stroke();
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-ship.heading);
      if (r.flame > 0) {
        const fl = reduced ? 16 : 12 + Math.sin(wall * 60) * 4;
        const gr = ctx.createLinearGradient(-6, 0, -6 - fl, 0);
        gr.addColorStop(0, "rgba(255,230,160,0.95)");
        gr.addColorStop(1, "rgba(255,90,30,0)");
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.moveTo(-5, -4);
        ctx.lineTo(-6 - fl, 0);
        ctx.lineTo(-5, 4);
        ctx.fill();
      }
      ctx.fillStyle = "#e7e2d6";
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, 6);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-6, -6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = "#e36a4a";
      ctx.font = "bold 14px system-ui";
      ctx.fillText("Ship lost", X(ship.x) + 10, Y(ship.y));
    }

    // ----- HUD (5 Hz) -----
    r.hudT += dt;
    if (r.hudT > 0.2) {
      r.hudT = 0;
      const dMoon = Math.hypot(ship.x - r.mp.x, ship.y - r.mp.y);
      setHud({
        dock: false,
        alt: Math.hypot(ship.x, ship.y) - R_EARTH,
        speed: Math.hypot(ship.vx, ship.vy),
        pe: o.bound ? o.periapsis - R_EARTH : o.periapsis - R_EARTH,
        ap: o.bound ? o.apoapsis - R_EARTH : Infinity,
        period: o.period,
        ecc: o.e,
        dv: m.cfg.dvBudget - ship.dvUsed,
        dvTotal: m.cfg.dvBudget,
        moon: dMoon,
        t: ship.t,
        warp: r.effWarp,
        status: m.status,
        reason: m.reason,
        progress: m.progress,
        apStatus: ap.active ? ap.status : "",
        sas: ship.sas,
        alive: ship.alive,
        throttle: ship.throttle,
        tBurn: ap.active ? ap.timeToBurn : Infinity,
      });
    }
  }, []);

  // zoom + drag-pan-less camera: wheel / pinch zoom
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const pts = new Map<number, { x: number; y: number }>();
    let pinch = 0;
    const clamp = (k: number) => Math.max(1.5, Math.min(700000, k));
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      R.current.viewKm = clamp(R.current.viewKm * Math.exp(e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? c.clientHeight : 1) * 0.001));
    };
    const down = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0 && d > 0) R.current.viewKm = clamp(R.current.viewKm * (pinch / d));
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      pinch = 0;
    };
    c.addEventListener("wheel", wheel, { passive: false });
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    return () => {
      c.removeEventListener("wheel", wheel);
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
    };
  }, [canvasRef]);

  const zoom = (f: number) => (R.current.viewKm = Math.max(1.5, Math.min(700000, R.current.viewKm * f)));
  const m = R.current.mission;
  const startDock = (practice: boolean) => {
    const r = R.current;
    const mm = r.mission;
    if (!mm) return;
    if (practice || !mm.bodies[0]) r.dock = practiceDock();
    else {
      circularBodyAt(mm.bodies[0], mm.ship.t, r.tmp);
      const rel = lvlhFromInertial(mm.ship, r.tmp);
      r.dock = createDock(rel.x, rel.y, rel.vx, rel.vy);
    }
    r.dockStart = { ...r.dock };
    r.dockTrail = [];
    setDockUi("on");
    setWarpIdx(0);
  };
  const retryDock = () => {
    const r = R.current;
    if (r.dockStart) {
      r.dock = { ...r.dockStart };
      r.dockTrail = [];
    }
  };
  const num = (k: string) => (hud[k] as number) ?? 0;
  const fuelPct = Math.max(0, Math.min(1, num("dv") / (num("dvTotal") || 1)));
  const status = hud.status as string;

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="Spaceship flight view, top-down over the equatorial plane" />

      {/* mission HUD */}
      <div className="pointer-events-none absolute left-3 top-14 w-60 max-w-[62vw] text-xs">
        <Panel className="pointer-events-auto">
          <div className="flex items-center justify-between gap-2">
            <b className="text-primary">{def.title}</b>
            <div className="flex gap-1"><Btn onClick={() => setHudOpen((o) => !o)} title="Show or hide readouts">{hudOpen ? "−" : "+"}</Btn><Btn onClick={() => setMenu(true)}>Missions</Btn></div>
          </div>
          {hud.dock ? (
            <div className="mt-2 space-y-0.5">
              <Stat label="Range" value={`${num("dockDist").toFixed(1)} m`} />
              <Stat label="Closing speed" value={`${(num("dockSpeed") * 100).toFixed(0)} cm/s`} warn={num("dockSpeed") > DOCK.maxSpeed} />
              <Stat label="Lateral offset" value={`${num("dockLat").toFixed(1)} m`} />
              <Stat label="RCS left" value={`${num("dockRcs").toFixed(1)} m/s`} />
              <div className="mt-1 text-[11px] text-muted">
                Capture needs &lt; {DOCK.maxDist} m, &lt; {(DOCK.maxSpeed * 100).toFixed(0)} cm/s, lined up with the port (left side).
                Thrusting forward lifts your orbit, so you drift UP and BACK.
              </div>
              {String(hud.dockMsg) && <div className={`mt-1 font-semibold ${hud.dockPhase === "docked" ? "text-primary" : "text-danger"}`}>{String(hud.dockMsg)}</div>}
              <div className="mt-2 flex gap-2">
                {hud.dockPhase !== "approach" && <Btn onClick={retryDock}>Retry</Btn>}
                <Btn onClick={() => { R.current.dock = null; setDockUi(m?.dockReady ? "ready" : "off"); }}>Leave</Btn>
              </div>
            </div>
          ) : !hudOpen ? (
            <div className="mt-1 font-mono text-[11px] text-fg">Δv {(num("dv") * 1000).toFixed(0)} m/s · alt {formatKm(num("alt"))}</div>
          ) : (
            <div className="mt-2 space-y-0.5">
              <div>
                <div className="flex justify-between text-muted"><span>Δv budget</span><span className="font-mono text-fg">{(num("dv") * 1000).toFixed(0)} m/s</span></div>
                <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-surface-2"><div className={`h-full ${fuelPct < 0.15 ? "bg-danger" : "bg-primary"}`} style={{ width: `${fuelPct * 100}%` }} /></div>
              </div>
              <Stat label="Altitude" value={formatKm(num("alt"))} />
              <Stat label="Speed" value={`${num("speed").toFixed(2)} km/s`} />
              <Stat label="Pe × Ap" value={`${fmtInt(num("pe"))} × ${Number.isFinite(num("ap")) ? fmtInt(num("ap")) : "escape"} km`} />
              <Stat label="Period" value={formatDuration(num("period"))} />
              <Stat label="Moon" value={formatKm(num("moon"))} />
              <Stat label="Elapsed" value={formatDuration(num("t"))} />
              <Stat label="Warp" value={`${fmtInt(num("warp"))}×`} />
              {hud.apStatus ? <div className="text-primary">Autopilot: {String(hud.apStatus)}</div> : null}
            </div>
          )}
          {!hud.dock && String(hud.progress) && <div className="mt-2 text-[11px] text-fg">{String(hud.progress)}</div>}
          {status === "complete" && <div className="mt-2 font-semibold text-primary">Mission complete! {String(hud.reason)}</div>}
          {status === "failed" && (
            <div className="mt-2 text-danger">
              <b>Mission failed.</b> {String(hud.reason)}
              <div className="mt-1"><Btn onClick={() => start(def)}>Retry</Btn></div>
            </div>
          )}
          {dockUi === "ready" && !hud.dock && (
            <div className="mt-2"><Btn active onClick={() => startDock(false)}>Begin docking approach</Btn></div>
          )}
        </Panel>
      </div>

      {/* camera buttons */}
      <div className="absolute right-3 top-14 flex flex-col gap-1">
        <Btn onClick={() => zoom(0.6)}>＋</Btn>
        <Btn onClick={() => zoom(1.67)}>－</Btn>
        <Btn active={follow === "ship"} onClick={() => setFollow(follow === "ship" ? "earth" : "ship")} title="Camera follows the ship">Follow</Btn>
        <Btn onClick={() => { R.current.viewKm = 9500; }}>LEO</Btn>
        <Btn onClick={() => { R.current.viewKm = 60000; }}>GEO</Btn>
        <Btn onClick={() => { R.current.viewKm = 480000; }}>Moon</Btn>
        <Btn onClick={() => startDock(true)} title="Docking practice">Dock<br />practice</Btn>
      </div>

      {/* planner */}
      {panel && !hud.dock && (
        <Panel className="absolute inset-x-2 bottom-20 z-10 mx-auto max-h-[46%] max-w-sm overflow-y-auto text-xs">
          <div className="mb-1 font-semibold text-primary">Maneuver planner</div>
          <div className="flex flex-wrap gap-1">
            <Btn onClick={() => doPlan("circ-ap")}>Circularize @ Ap</Btn>
            <Btn onClick={() => doPlan("circ-pe")}>@ Pe</Btn>
            <Btn onClick={() => doPlan("geo")}>Hohmann → GEO</Btn>
            {m?.bodies[0]?.id === "iss" && <Btn onClick={() => doPlan("iss")}>Rendezvous ISS</Btn>}
            <Btn onClick={() => doPlan("moon")}>Trans-lunar</Btn>
            {R.current.ap.active && <Btn danger onClick={() => { R.current.ap = newAutopilot([]); setPlanMsg("Autopilot cancelled."); }}>Abort</Btn>}
          </div>
          {planMsg && <p className="mt-2 text-[11px] text-muted">{planMsg}</p>}
          {plan && (
            <div className="mt-2 rounded border border-border bg-surface-2 p-2">
              {plan.summary.map((s, i) => <div key={i}>{s}</div>)}
              <div className="mt-1 font-mono">Total Δv {(plan.dvTotal * 1000).toFixed(0)} m/s {m && plan.dvTotal > m.cfg.dvBudget - (m.ship.dvUsed) ? <span className="text-danger">(more than you have!)</span> : null}</div>
              {plan.missKm != null && <div className="text-muted">Predicted miss: {formatKm(plan.missKm - R_MOON)} above the Moon</div>}
              <div className="mt-2 flex gap-2"><Btn active onClick={execute}>Execute</Btn><Btn onClick={() => setPlan(null)}>Dismiss</Btn></div>
            </div>
          )}
          <p className="mt-2 text-[10px] text-muted">Dashed cyan = coasting path. Yellow ring = where the Moon will be at closest approach.</p>
        </Panel>
      )}

      {/* bottom controls */}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-2">
        {hud.dock ? (
          <>
            <div className="grid grid-cols-3 gap-1">
              <span /><HoldButton label="▲" hint="Thrust up (radial +)" onChange={(v) => (R.current.pad.up = v)} /><span />
              <HoldButton label="◀" hint="Thrust back" onChange={(v) => (R.current.pad.left = v)} />
              <HoldButton label="▼" hint="Thrust down" onChange={(v) => (R.current.pad.down = v)} />
              <HoldButton label="▶" hint="Thrust forward" onChange={(v) => (R.current.pad.right = v)} />
            </div>
            <div className="max-w-[40%] text-right text-[10px] text-muted">Arrow keys / WASD: translational thrusters</div>
          </>
        ) : (
          <>
            <div className="flex items-end gap-1">
              <HoldButton label="↺" hint="Rotate left (counter-clockwise): A / ←" onChange={(v) => (R.current.pad.left = v)} />
              <HoldButton label="↻" hint="Rotate right (clockwise): D / →" onChange={(v) => (R.current.pad.right = v)} />
              <div className="flex flex-col gap-1">
                <Btn active={hud.sas === "prograde"} onClick={() => (R.current.pad.sas = "prograde")} title="Hold prograde (Q)">Pro</Btn>
                <Btn active={hud.sas === "retrograde"} onClick={() => (R.current.pad.sas = "retrograde")} title="Hold retrograde (E)">Retro</Btn>
              </div>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className="flex flex-wrap justify-center gap-1">
                <Btn onClick={() => setWarpIdx((i) => Math.max(0, i - 1))}>«</Btn>
                <span className="min-w-14 self-center text-center font-mono text-xs text-fg">{fmtInt(R.current.warp)}×</span>
                <Btn onClick={() => setWarpIdx((i) => Math.min(WARPS.length - 1, i + 1))}>»</Btn>
                <Btn active={panel} onClick={() => setPanel((p) => !p)}>Planner</Btn>
              </div>
            </div>
            <HoldButton wide label="🔥 Thrust" hint="Main engine: W / ↑ / Space" onChange={(v) => (R.current.pad.thrust = v)} />
          </>
        )}
      </div>

      {/* mission menu */}
      {menu && (
        <div className="absolute inset-0 z-10 overflow-y-auto bg-bg/90 p-4 pt-16 backdrop-blur">
          <div className="mx-auto max-w-2xl">
            <h2 className="mb-1 text-lg font-semibold text-primary">Missions</h2>
            <p className="mb-3 text-xs text-muted">
              Flat top-down view over the equator: Earth fixed, Moon on its real 27.3-day circular orbit (game
              simplification). Thrust is game-scale (10 m/s²) so burns take minutes, not hours. Δv is your fuel.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[FREE, ...MISSIONS].map((d) => (
                <button key={d.id} type="button" onClick={() => start(d)} className="rounded-lg border border-border bg-surface p-3 text-left hover:border-primary">
                  <div className="flex items-center justify-between"><b className="text-sm text-fg">{d.title}</b><span className="text-[10px] text-muted">{"★".repeat(d.difficulty)}</span></div>
                  <div className="mt-1 text-[11px] leading-snug text-muted">{d.brief}</div>
                  <div className="mt-1 text-[10px] text-primary">Δv {d.dvBudget.toFixed(2)} km/s{d.hint ? ` · Hint: ${d.hint}` : ""}</div>
                </button>
              ))}
            </div>
            <div className="mt-3"><Btn onClick={() => setMenu(false)}>Back to flight</Btn></div>
          </div>
        </div>
      )}
    </div>
  );
}
