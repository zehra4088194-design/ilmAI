import { useEffect, useMemo, useRef, useState } from "react";
import { A_MOON, DEG, OMEGA_EARTH, R_EARTH, R_MOON, TAU } from "@/modules/orbit/constants";
import { gmst, julianDate, moonIllumination, moonPosition, sunDirection } from "@/modules/orbit/astro";
import { buildCatalog, CONSTELLATIONS, GEO_A, type ConstellationId, GROUP_INDEX } from "@/modules/orbit/constellations";
import { earthMoonLagrange, ORBIT_TYPES, type OrbitType } from "@/modules/orbit/orbit-types";
import { formatDuration, perifocalAxes } from "@/modules/orbit/kepler";
import { KesslerSim, K_DEBRIS, K_FRAGMENT } from "@/modules/orbit/kessler";
import { EARTH_FAR_KM, EARTH_START_KM, clampEarthView, earthToScreen, zoomEarthAt } from "@/modules/orbit/view-camera";
import { drawEarth, drawLitBall, makeView, type View } from "./earth-draw";
import { prefersReducedMotion, useCanvasLoop } from "./use-canvas-loop";
import { Btn, fmtInt, Panel, Section, Stat } from "./ui";

const WARPS = [1, 60, 300, 1200, 3600, 14400];
const STARS = (() => {
  let s = 12345;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 160 }, () => [r(), r(), 0.3 + r() * 0.7] as const);
})();

type Layers = Record<ConstellationId, boolean> & { moon: boolean; lagrange: boolean; land: boolean };
const DEFAULT_LAYERS: Layers = {
  gps: true,
  galileo: true,
  glonass: true,
  beidou: true,
  geo: true,
  starlink: true,
  iridium: true,
  oneweb: false,
  weather: true,
  recon: false,
  stations: true,
  moon: true,
  lagrange: false,
  land: true,
};

export default function ExploreView() {
  const reduced = useRef(prefersReducedMotion()).current;
  const [warpIdx, setWarpIdx] = useState(2);
  const [layers, setLayers] = useState<Layers>(DEFAULT_LAYERS);
  const [density, setDensity] = useState(() => (typeof window !== "undefined" && window.innerWidth < 700 ? 0.3 : 0.7));
  const [orbitId, setOrbitId] = useState<string | null>(null);
  const [info, setInfo] = useState<ConstellationId | null>(null);
  const [kessler, setKessler] = useState(false);
  const [open, setOpen] = useState(false);
  const [hud, setHud] = useState({ utc: "", moonKm: 0, kc: { sats: 0, debris: 0, fragments: 0, total: 0 }, col: 0, re: 0, armed: false });

  const epoch = useMemo(() => Date.now(), []);
  const jd0 = useMemo(() => julianDate(epoch), [epoch]);
  const gmst0 = useMemo(() => gmst(jd0), [jd0]);
  const catalog = useMemo(() => buildCatalog({ gmst0, starlinkDensity: density }), [gmst0, density]);
  const kes = useMemo(() => new KesslerSim(11), []);

  // mutable sim/camera state (refs: no re-render per frame)
  const st = useRef({
    t: 0,
    az: -1.0,
    el: 0.45,
    viewKm: EARTH_START_KM,
    offsetX: 0,
    offsetY: 0,
    frames: 0,
    drag: false,
    lastX: 0,
    lastY: 0,
    pointers: new Map<number, { x: number; y: number }>(),
    pinch: 0,
    userMoved: false,
    hudT: 0,
    view: makeView(0, 0) as View,
    sun: new Float64Array(3),
    moon: new Float64Array(3),
    moon2: new Float64Array(3),
    p: new Float64Array(3),
    warp: WARPS[2],
    kessler: false,
    layers: DEFAULT_LAYERS,
    orbitId: null as string | null,
  });
  st.current.warp = WARPS[warpIdx];
  st.current.kessler = kessler;
  st.current.layers = layers;
  st.current.orbitId = orbitId;
  useEffect(() => {
    st.current.userMoved = false;
  }, []);

  const orbitType: OrbitType | undefined = ORBIT_TYPES.find((o) => o.id === orbitId);

  const canvasRef = useCanvasLoop(({ ctx, w, h, dt }) => {
    const S = st.current;
    S.frames++;
    const simDt = dt * S.warp;
    S.t += simDt;
    const t = S.t;
    const jd = jd0 + t / 86400;
    const g = gmst0 + OMEGA_EARTH * t; // GMST advances at the sidereal rate
    sunDirection(jd, S.sun);
    moonPosition(jd, S.moon);
    if (!reduced && !S.userMoved && !S.drag) S.az += dt * 0.05;
    const v = makeView(S.az, S.el, S.view);
    const cx = w / 2 + S.offsetX,
      cy = h * 0.44 + S.offsetY;
    const ppk = Math.min(w, h) / 2 / S.viewKm; // pixels per km
    const R = R_EARTH * ppk;

    ctx.fillStyle = "#04060a";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#cfd8ff";
    for (const [sx, sy, a] of STARS) {
      ctx.globalAlpha = a * 0.7;
      ctx.fillRect(sx * w, sy * h, 1, 1);
    }
    ctx.globalAlpha = 1;

    const proj = (x: number, y: number, z: number, out: number[]) => {
      out[0] = x * v.rx + y * v.ry + z * v.rz;
      out[1] = x * v.ux + y * v.uy + z * v.uz;
      out[2] = x * v.dx + y * v.dy + z * v.dz;
    };
    const o3 = [0, 0, 0];
    const hidden = (px: number, py: number, pd: number) => pd < 0 && px * px + py * py < R_EARTH * R_EARTH;

    drawEarth(ctx, cx, cy, R, v, g, S.sun, { land: S.layers.land, atmosphere: true });

    // ---- reference orbit ring for the selected orbit type ----
    const ot = ORBIT_TYPES.find((o) => o.id === S.orbitId);
    if (ot) {
      const ax = new Float64Array(6);
      perifocalAxes(ot.incDeg * DEG, 40 * DEG, ot.argpDeg * DEG, ax);
      const b = ot.a * Math.sqrt(1 - ot.e * ot.e);
      ctx.strokeStyle = ot.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= 240; i++) {
        const E = (i / 240) * TAU;
        const px = ot.a * (Math.cos(E) - ot.e),
          py = b * Math.sin(E);
        const X = px * ax[0] + py * ax[3],
          Y = px * ax[1] + py * ax[4],
          Z = px * ax[2] + py * ax[5];
        proj(X, Y, Z, o3);
        if (hidden(o3[0], o3[1], o3[2])) {
          pen = false;
          continue;
        }
        const sx = cx + o3[0] * ppk,
          sy = cy - o3[1] * ppk;
        if (pen) ctx.lineTo(sx, sy);
        else ctx.moveTo(sx, sy);
        pen = true;
      }
      ctx.stroke();
      // moving marker: solve Kepler at t
      const M = ((TAU / ot.period) * t) % TAU;
      let E = M;
      for (let k = 0; k < 8; k++) E -= (E - ot.e * Math.sin(E) - M) / (1 - ot.e * Math.cos(E));
      const px = ot.a * (Math.cos(E) - ot.e),
        py = b * Math.sin(E);
      proj(px * ax[0] + py * ax[3], px * ax[1] + py * ax[4], px * ax[2] + py * ax[5], o3);
      if (!hidden(o3[0], o3[1], o3[2])) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(cx + o3[0] * ppk, cy - o3[1] * ppk, 4, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = ot.color;
        ctx.stroke();
      }
    }

    // ---- Moon, its orbit, Lagrange points ----
    if (S.layers.moon || S.layers.lagrange) {
      const mx = S.moon[0],
        my = S.moon[1],
        mz = S.moon[2];
      const md = Math.hypot(mx, my, mz);
      jdMoon2(jd + 0.25, S.moon2);
      // orbit normal
      const nx = my * S.moon2[2] - mz * S.moon2[1],
        ny = mz * S.moon2[0] - mx * S.moon2[2],
        nz = mx * S.moon2[1] - my * S.moon2[0];
      const nm = Math.hypot(nx, ny, nz) || 1;
      const ux = nx / nm,
        uy = ny / nm,
        uz = nz / nm;
      const ex = mx / md,
        ey = my / md,
        ez = mz / md;
      const sxv = uy * ez - uz * ey,
        syv = uz * ex - ux * ez,
        szv = ux * ey - uy * ex; // in-plane, 90° ahead
      if (S.layers.moon) {
        ctx.strokeStyle = "rgba(142,182,198,0.28)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        let pen = false;
        for (let i = 0; i <= 120; i++) {
          const a = (i / 120) * TAU;
          const X = A_MOON * (Math.cos(a) * ex + Math.sin(a) * sxv),
            Y = A_MOON * (Math.cos(a) * ey + Math.sin(a) * syv),
            Z = A_MOON * (Math.cos(a) * ez + Math.sin(a) * szv);
          proj(X, Y, Z, o3);
          if (hidden(o3[0], o3[1], o3[2])) {
            pen = false;
            continue;
          }
          const sx = cx + o3[0] * ppk,
            sy = cy - o3[1] * ppk;
          if (pen) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
          pen = true;
        }
        ctx.stroke();
        proj(mx, my, mz, o3);
        if (!hidden(o3[0], o3[1], o3[2])) {
          const sx = o3[0] * v.rx;
          void sx;
          const ssx = S.sun[0] * v.rx + S.sun[1] * v.ry + S.sun[2] * v.rz;
          const ssy = S.sun[0] * v.ux + S.sun[1] * v.uy + S.sun[2] * v.uz;
          const ssz = S.sun[0] * v.dx + S.sun[1] * v.dy + S.sun[2] * v.dz;
          const mr = Math.max(3, R_MOON * ppk);
          drawLitBall(ctx, cx + o3[0] * ppk, cy - o3[1] * ppk, mr, ssx, ssy, ssz, "#b9bfc4");
          ctx.fillStyle = "#8eb6c6";
          ctx.font = "11px system-ui";
          ctx.fillText("Moon", cx + o3[0] * ppk + mr + 4, cy - o3[1] * ppk + 4);
        }
      }
      if (S.layers.lagrange) {
        ctx.font = "11px system-ui";
        for (const L of earthMoonLagrange(md)) {
          const X = L.along * ex + L.side * sxv,
            Y = L.along * ey + L.side * syv,
            Z = L.along * ez + L.side * szv;
          proj(X, Y, Z, o3);
          if (hidden(o3[0], o3[1], o3[2])) continue;
          const sx = cx + o3[0] * ppk,
            sy = cy - o3[1] * ppk;
          ctx.fillStyle = L.id === "L4" || L.id === "L5" ? "#7affb4" : "#ffb347";
          ctx.beginPath();
          ctx.arc(sx, sy, 3, 0, TAU);
          ctx.fill();
          ctx.fillText(L.id, sx + 6, sy + 4);
        }
      }
    }

    // ---- constellations (one path per group) ----
    const set = catalog.set;
    const p = S.p;
    if (!S.kessler) {
      for (const c of CONSTELLATIONS) {
        if (!S.layers[c.id]) continue;
        const [a, b] = catalog.range[c.id];
        const size = c.id === "starlink" ? 1.4 : c.id === "geo" ? 2.2 : 2.6;
        ctx.fillStyle = c.color;
        ctx.globalAlpha = c.id === "starlink" ? 0.85 : 1;
        ctx.beginPath();
        for (let i = a; i < b; i++) {
          set.position(i, t, p);
          const px = p[0] * v.rx + p[1] * v.ry + p[2] * v.rz;
          const py = p[0] * v.ux + p[1] * v.uy + p[2] * v.uz;
          const pd = p[0] * v.dx + p[1] * v.dy + p[2] * v.dz;
          if (hidden(px, py, pd)) continue;
          const sx = cx + px * ppk,
            sy = cy - py * ppk;
          if (sx < -4 || sy < -4 || sx > w + 4 || sy > h + 4) continue;
          ctx.rect(sx - size / 2, sy - size / 2, size, size);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      // named stations
      if (S.layers.stations) {
        ctx.font = "11px system-ui";
        for (const n of catalog.named) {
          set.position(n.index, t, p);
          const px = p[0] * v.rx + p[1] * v.ry + p[2] * v.rz;
          const py = p[0] * v.ux + p[1] * v.uy + p[2] * v.uz;
          const pd = p[0] * v.dx + p[1] * v.dy + p[2] * v.dz;
          if (hidden(px, py, pd)) continue;
          const sx = cx + px * ppk,
            sy = cy - py * ppk;
          ctx.fillStyle = n.color;
          ctx.beginPath();
          ctx.arc(sx, sy, 3.5, 0, TAU);
          ctx.fill();
          ctx.fillText(n.name, sx + 6, sy + 4);
        }
      }
    } else {
      // Kessler objects
      kes.step(t, dt);
      const n = kes.set.count;
      const grp = kes.set.group;
      for (let pass = 0; pass < 3; pass++) {
        ctx.fillStyle = pass === 0 ? "#6bdcff" : pass === 1 ? "#ffa64d" : "#ff4d4d";
        ctx.beginPath();
        const size = pass === 2 ? 1.8 : 2.4;
        for (let i = 0; i < n; i++) {
          if (grp[i] !== pass) continue;
          const X = kes.px[i],
            Y = kes.py[i],
            Z = kes.pz[i];
          const px = X * v.rx + Y * v.ry + Z * v.rz;
          const py = X * v.ux + Y * v.uy + Z * v.uz;
          const pd = X * v.dx + Y * v.dy + Z * v.dz;
          if (hidden(px, py, pd)) continue;
          ctx.rect(cx + px * ppk - size / 2, cy - py * ppk - size / 2, size, size);
        }
        ctx.fill();
      }
      for (const f of kes.flashes) {
        proj(f.x, f.y, f.z, o3);
        if (hidden(o3[0], o3[1], o3[2])) continue;
        const k = f.age / 1.6;
        ctx.strokeStyle = f.kind === 0 ? `rgba(255,240,170,${1 - k})` : `rgba(255,140,60,${0.8 * (1 - k)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx + o3[0] * ppk, cy - o3[1] * ppk, 3 + k * (f.kind === 0 ? 26 : 8), 0, TAU);
        ctx.stroke();
      }
    }

    // HUD refresh at ~4 Hz
    S.hudT += dt;
    if (S.hudT > 0.25) {
      S.hudT = 0;
      const d = new Date(epoch + t * 1000);
      setHud({
        utc: d.toISOString().slice(0, 16).replace("T", " ") + " UTC",
        moonKm: Math.hypot(S.moon[0], S.moon[1], S.moon[2]),
        kc: kes.counts(),
        col: kes.collisions,
        re: kes.reentries,
        armed: kes.armed,
      });
    }
    void moonIllumination;
  }, [catalog, kes]);

  // pointer / wheel camera
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const S = st.current;
    const w = window as unknown as {
      __apsisScroll?: Record<string, (d: number, x: number, y: number) => boolean>;
      __apsisEarth?: {
        camera: () => { viewKm: number; offsetX: number; offsetY: number; width: number; height: number; frames: number; radius: number; x: number; y: number };
        toScreen: (xKm: number, yKm: number) => { x: number; y: number };
      };
    };
    if (window.__apsisEntry?.id === "orbit:earth-orbit" && window.__apsisEntry.direction === "in") {
      S.viewKm = EARTH_FAR_KM;
      S.offsetX = S.offsetY = 0;
    }
    const scroll = (d: number, x: number, y: number) => {
      S.userMoved = true;
      return zoomEarthAt(S, c.clientWidth, c.clientHeight, x, y, d * 1.3);
    };
    (w.__apsisScroll ??= {})["orbit:earth-orbit"] = scroll;
    const debug = {
      camera: () => ({
        viewKm: S.viewKm, offsetX: S.offsetX, offsetY: S.offsetY, width: c.clientWidth, height: c.clientHeight,
        frames: S.frames, radius: R_EARTH * Math.min(c.clientWidth, c.clientHeight) / (2 * S.viewKm),
        ...earthToScreen(S, c.clientWidth, c.clientHeight, 0, 0),
      }),
      toScreen: (xKm: number, yKm: number) => earthToScreen(S, c.clientWidth, c.clientHeight, xKm, yKm),
    };
    w.__apsisEarth = debug;
    const zoomClient = (x: number, y: number, delta: number) => {
      // The bounding rectangle is used only to locate input, never to size a canvas.
      const rect = c.getBoundingClientRect();
      const fx = (x - rect.left) * c.clientWidth / Math.max(1, rect.width);
      const fy = (y - rect.top) * c.clientHeight / Math.max(1, rect.height);
      S.userMoved = true;
      zoomEarthAt(S, c.clientWidth, c.clientHeight, fx, fy, delta);
    };
    const down = (e: PointerEvent) => {
      c.setPointerCapture(e.pointerId);
      S.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      S.drag = true;
      S.userMoved = true;
      S.lastX = e.clientX;
      S.lastY = e.clientY;
      const [a, b] = [...S.pointers.values()];
      S.pinch = a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const move = (e: PointerEvent) => {
      if (!S.pointers.has(e.pointerId)) return;
      S.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (S.pointers.size >= 2) {
        const [a, b] = [...S.pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (S.pinch && d > 0) zoomClient((a.x + b.x) / 2, (a.y + b.y) / 2, Math.log(S.pinch / d));
        S.pinch = d;
        return;
      }
      S.az -= (e.clientX - S.lastX) * 0.006;
      S.el = Math.max(-1.45, Math.min(1.45, S.el + (e.clientY - S.lastY) * 0.006));
      S.lastX = e.clientX;
      S.lastY = e.clientY;
    };
    const up = (e: PointerEvent) => {
      S.pointers.delete(e.pointerId);
      S.pinch = 0;
      if (S.pointers.size === 0) S.drag = false;
      else {
        const survivor = [...S.pointers.values()][0];
        S.lastX = survivor.x;
        S.lastY = survivor.y;
      }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      zoomClient(e.clientX, e.clientY, px * 0.001 * (e.ctrlKey ? 4 : 1));
    };
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("lostpointercapture", up);
    c.addEventListener("wheel", wheel, { passive: false });
    return () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
      c.removeEventListener("lostpointercapture", up);
      c.removeEventListener("wheel", wheel);
      if (w.__apsisScroll?.["orbit:earth-orbit"] === scroll) delete w.__apsisScroll["orbit:earth-orbit"];
      if (w.__apsisEarth === debug) delete w.__apsisEarth;
    };
  }, [canvasRef]);

  const setZoomPreset = (km: number) => {
    st.current.viewKm = clampEarthView(km);
    st.current.offsetX = st.current.offsetY = 0;
  };
  const toggle = (k: keyof Layers) => setLayers((l) => ({ ...l, [k]: !l[k] }));
  const startKessler = (on: boolean) => {
    setKessler(on);
    if (on) {
      kes.reset();
      setWarpIdx(2);
      st.current.viewKm = 16000;
      st.current.offsetX = st.current.offsetY = 0;
      setOrbitId(null);
    }
  };
  const infoC = CONSTELLATIONS.find((c) => c.id === info);

  return (
    <div className="absolute inset-0">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="Interactive 3D view of Earth orbit" />
      {/* top-left readout */}
      <div data-hud="1" className="pointer-events-none absolute left-3 top-14 text-[11px] text-muted">
        <div className="font-mono text-fg">{hud.utc}</div>
        <div>Earth day/night is for this real date. Drag to rotate, wheel or pinch to zoom.</div>
        {st.current.warp > 1 && <div className="text-primary">{st.current.warp}× time</div>}
      </div>
      {/* zoom presets */}
      <div data-hud="1" className="absolute right-3 top-14 flex flex-col gap-1">
        <Btn onClick={() => setZoomPreset(9500)}>LEO</Btn>
        <Btn onClick={() => setZoomPreset(21000)}>MEO</Btn>
        <Btn onClick={() => setZoomPreset(52000)}>GEO</Btn>
        <Btn onClick={() => setZoomPreset(440000)}>Moon</Btn>
      </div>

      {kessler && (
        <Panel className="absolute left-3 top-32 w-56">
          <div className="mb-1 text-xs font-semibold text-primary">Kessler cascade</div>
          <Stat label="Satellites" value={fmtInt(hud.kc.sats)} />
          <Stat label="Debris" value={fmtInt(hud.kc.debris)} />
          <Stat label="Fragments" value={fmtInt(hud.kc.fragments)} warn={hud.kc.fragments > 200} />
          <Stat label="Collisions" value={fmtInt(hud.col)} />
          <Stat label="Burned up" value={fmtInt(hud.re)} />
          <div className="mt-2 flex gap-2">
            <Btn danger disabled={hud.armed && hud.col > 0 && false} onClick={() => kes.trigger(st.current.t)}>
              Smash a satellite
            </Btn>
            <Btn onClick={() => kes.reset()}>Reset</Btn>
          </div>
          <p className="mt-2 text-[10px] leading-snug text-muted">
            Collision radius is exaggerated ~{kes.cfg.hitRadius} km (real objects are metres) so a cascade shows in a
            minute. Fragments get momentum-conserving random kicks; low-perigee pieces burn up.
          </p>
        </Panel>
      )}

      {/* bottom control sheet */}
      <div data-hud="1" className="absolute inset-x-0 bottom-0 max-h-[52%] overflow-y-auto">
        <div className="mx-auto max-w-3xl p-2">
          <Panel>
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {WARPS.map((w, i) => (
                  <Btn key={w} active={i === warpIdx} onClick={() => setWarpIdx(i)} title="Time warp">
                    {w === 1 ? "1×" : `${w}×`}
                  </Btn>
                ))}
              </div>
              <Btn onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Layers & orbits"}</Btn>
            </div>
            {open && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <Section title="Constellations">
                    <div className="flex flex-wrap gap-1">
                      {CONSTELLATIONS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            toggle(c.id);
                            setInfo(c.id);
                          }}
                          className={`flex min-h-11 items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] ${layers[c.id] && !kessler ? "border-primary/70 text-fg" : "border-border text-muted"}`}
                        >
                          <span className="inline-block h-2 w-2 rounded-full" style={{ background: c.color }} />
                          {c.name.split(" (")[0].replace(" LEO swarm", "").replace("Starlink-style", "Starlink-style")}
                        </button>
                      ))}
                    </div>
                    <label className="mt-2 flex items-center gap-2 text-[11px] text-muted">
                      Swarm density
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.1}
                        value={density}
                        onChange={(e) => setDensity(+e.target.value)}
                        className="min-h-11 flex-1"
                      />
                      <span className="w-16 text-right font-mono text-fg">{fmtInt(catalog.starlinkTotal)}</span>
                    </label>
                    <div className="mt-2 flex flex-wrap gap-1">
                      <Btn active={layers.moon} onClick={() => toggle("moon")}>Moon</Btn>
                      <Btn active={layers.lagrange} onClick={() => toggle("lagrange")}>Lagrange L1–L5</Btn>
                      <Btn active={layers.land} onClick={() => toggle("land")}>Continents</Btn>
                    </div>
                    {infoC && (
                      <div className="mt-2 rounded-md border border-border bg-surface-2 p-2 text-[11px] leading-snug">
                        <div className="font-semibold text-fg">{infoC.name} · {infoC.realCount}</div>
                        <div className="mb-1 text-muted">{infoC.orbit}</div>
                        {infoC.blurb}
                      </div>
                    )}
                  </Section>
                </div>
                <div>
                  <Section title="Orbit types (tap to show)">
                    <div className="flex flex-wrap gap-1">
                      {ORBIT_TYPES.map((o) => (
                        <Btn
                          key={o.id}
                          active={orbitId === o.id}
                          onClick={() => {
                            setOrbitId(orbitId === o.id ? null : o.id);
                            setKessler(false);
                            setZoomPreset(o.apogeeAlt > 30000 ? 62000 : o.apogeeAlt > 10000 ? 36000 : 14000);
                          }}
                        >
                          {o.name.split(" · ")[0]}
                        </Btn>
                      ))}
                      <Btn active={layers.lagrange} onClick={() => { toggle("lagrange"); setZoomPreset(440000); }}>
                        L1–L5
                      </Btn>
                    </div>
                    {orbitType && (
                      <div className="mt-2 rounded-md border border-border bg-surface-2 p-2 text-[11px] leading-snug">
                        <div className="font-semibold" style={{ color: orbitType.color }}>{orbitType.name}</div>
                        <div className="my-1 grid grid-cols-2 gap-x-3">
                          <Stat label="Period" value={formatDuration(orbitType.period)} />
                          <Stat label="Inclination" value={`${orbitType.incDeg.toFixed(1)}°`} />
                          <Stat label="Perigee" value={`${fmtInt(orbitType.perigeeAlt)} km`} />
                          <Stat label="Apogee" value={`${fmtInt(orbitType.apogeeAlt)} km`} />
                          <Stat label="Speed (peri)" value={`${orbitType.perigeeSpeed.toFixed(2)} km/s`} />
                          <Stat label="Speed (apo)" value={`${orbitType.apogeeSpeed.toFixed(2)} km/s`} />
                        </div>
                        {orbitType.blurb}
                      </div>
                    )}
                    {layers.lagrange && (
                      <div className="mt-2 rounded-md border border-border bg-surface-2 p-2 text-[11px] leading-snug">
                        <b>Lagrange points</b> (Earth–Moon, shown moving with the Moon): L1 ≈ 326,000 km, L2 ≈ 449,000 km,
                        L3 opposite the Moon, L4/L5 60° ahead/behind (stable). Sun–Earth L1/L2 sit ≈ 1.5 million km away.
                        Moon is {fmtInt(hud.moonKm)} km away now.
                      </div>
                    )}
                  </Section>
                  <Section title="Space debris">
                    <Btn active={kessler} onClick={() => startKessler(!kessler)}>
                      {kessler ? "Leave Kessler demo" : "Kessler syndrome demo"}
                    </Btn>
                    <p className="mt-1 text-[10px] text-muted">
                      ESA estimates ~40,000 tracked objects and ~1.2 million fragments &gt; 1 cm (2025, approximate).
                    </p>
                  </Section>
                </div>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function jdMoon2(jd: number, out: Float64Array) {
  moonPosition(jd, out);
}

void GEO_A;
void GROUP_INDEX;
void K_DEBRIS;
void K_FRAGMENT;
