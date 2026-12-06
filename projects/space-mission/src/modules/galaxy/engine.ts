import {
  ARM_B,
  BAR_ANGLE,
  BAR_HALF_LENGTH,
  DISC_RADIUS,
  GALACTIC_YEAR_MYR,
  LY_PER_KMS_MYR,
  R_SUN,
  TAU,
  clamp,
} from "./constants.ts";
import { Camera, K_MAX, formatLength, scaleBar } from "./camera.ts";
import { ClusterSim, TRAIL, predictPath, type ClusterKind } from "./cluster.ts";
import {
  MISSIONS,
  FIND_SUN_RADIUS_LY,
  S2_TARGET_YEARS,
  WAVE_TARGET,
  orbitProgress,
  orionProgress,
  type MissionId,
} from "./missions.ts";
import { OBJECTS, objectById, type GalObject } from "./objects.ts";
import { buildOmegaLUT, circularSpeedKms, lutOmega, omega } from "./potential.ts";
import { S2, s2At } from "./s2.ts";
import { buildSprites, type Sprites } from "./sprites.ts";
import { StarFormation, envelope } from "./starformation.ts";
import {
  ARMS,
  R_SGR_AT_SUN,
  SPUR_RANGE,
  armAngle,
  armEnvelope,
  armWidth,
  generateGalaxy,
  spurPoint,
  type GalaxyData,
} from "./structure.ts";

export type Tool = "pan" | "orbit" | "fling" | "wave";
export type Layers = {
  dm: boolean;
  labels: boolean;
  objects: boolean;
  dust: boolean;
  rings: boolean;
  clusters: boolean;
};
export type Hud = {
  t: number;
  scaleLabel: string;
  scalePx: number;
  tiltDeg: number;
  yawDeg: number;
  rate: number;
  k: number;
  aim: { speed: number; vcirc: number; r: number } | null;
  s2: boolean;
  clusters: number;
  formed: number;
};
export type MissionUpdate = { id: MissionId | null; progress: number; done: boolean; text: string };
export type Callbacks = {
  select: (id: string | null) => void;
  toast: (msg: string) => void;
  hud: (h: Hud) => void;
  mission: (m: MissionUpdate) => void;
};

const OMEGA_P = omega(R_SUN, true); // pattern speed = Sun's angular rate (Sun near corotation; debated)
const ARM_C = Math.PI / 2 + Math.log(R_SGR_AT_SUN) / ARM_B;
const ARM_AMP = [0.7, 1.0, 0.6, 1.0]; // by j
const W_LUT = (() => {
  const l = new Float32Array(130);
  for (let i = 0; i < l.length; i++) l[i] = Math.exp(-0.5 * Math.pow(i * 0.05, 2));
  return l;
})();
const ORION = objectById("galaxy:orion-nebula")!;
const MAX_DT = 0.05;

type Label = {
  text: string;
  x: number;
  y: number;
  color: string;
  font: string;
  alpha: number;
  anchor?: "l" | "c";
};

export class GalaxyEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cb: Callbacks;
  cam = new Camera();
  data: GalaxyData;
  sprites: Sprites;
  sf = new StarFormation();
  clusters = new ClusterSim();
  layers: Layers = {
    dm: false,
    labels: true,
    objects: true,
    dust: true,
    rings: false,
    clusters: true,
  };
  tool: Tool = "pan";
  flingKind: ClusterKind = "open";
  reduced = false;
  t = 0;
  rate = 5;
  patternAngle = 0;
  selected: string | null = null;
  W = 0;
  H = 0;
  dpr = 1;
  // star buffer
  private bw = 0;
  private bh = 0;
  private bs = 1;
  private acc = new Uint16Array(0);
  private img: ImageData | null = null;
  private img32 = new Uint32Array(0);
  private bufCanvas: HTMLCanvasElement;
  private bufCtx: CanvasRenderingContext2D;
  private bloomA: HTMLCanvasElement;
  private bloomB: HTMLCanvasElement;
  private backdrop: HTMLCanvasElement;
  private backdropCtx: CanvasRenderingContext2D;
  private backdropKey = "";
  private lut = new Uint8Array(65536);
  private omegaDm: Float32Array;
  private omegaNoDm: Float32Array;
  private omegaStar: Float32Array;
  private env: Float32Array;
  private isig: Float32Array;
  private stride = 1;
  private frameEma = 12;
  get frameMs() {
    return this.frameEma;
  }
  private lastHud = 0;
  private raf = 0;
  private lastTime = 0;
  private pts = new Map<number, { x: number; y: number; px: number; py: number }>();
  private down: {
    x: number;
    y: number;
    time: number;
    moved: boolean;
    mode: Tool | "orbit";
  } | null = null;
  private pinch: { d: number; ang: number } | null = null;
  private aim: {
    sx: number;
    sy: number;
    cx: number;
    cy: number;
    path: number[];
    speed: number;
    vx: number;
    vy: number;
  } | null = null;
  private aimDirty = false;
  private flight: {
    id: string | null;
    ox: number;
    oy: number;
    px: number;
    py: number;
    k: number;
    yaw: number;
    tilt: number;
    lam: number;
    done: boolean;
  } | null = null;
  private followId: string | null = null;
  private scratch = new Float64Array(2);
  private labelRects: number[] = [];
  s2Clock = 0.3; // years since pericentre
  s2Watched = 0;
  // missions
  mission: MissionId | null = null;
  missionDone = new Set<MissionId>();
  private sunFound = false;
  private hintLevel = 0;
  private waveBase = 0;
  private lastMissionKey = "";
  private missionLock = false;
  private disposed = false;
  private paused = true;
  private listeners: [string, EventListener, AddEventListenerOptions | undefined][] = [];

  constructor(canvas: HTMLCanvasElement, cb: Callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.cb = cb;
    this.data = generateGalaxy();
    this.sprites = buildSprites();
    this.bufCanvas = document.createElement("canvas");
    this.bufCtx = this.bufCanvas.getContext("2d")!;
    this.bloomA = document.createElement("canvas");
    this.bloomB = document.createElement("canvas");
    this.backdrop = document.createElement("canvas");
    this.backdropCtx = this.backdrop.getContext("2d", { alpha: false })!;
    this.omegaDm = buildOmegaLUT(true);
    this.omegaNoDm = buildOmegaLUT(false);
    const n = this.data.n;
    this.omegaStar = new Float32Array(n);
    this.env = new Float32Array(n);
    this.isig = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = this.data.r[i];
      this.env[i] = armEnvelope(r);
      this.isig[i] = 1 / (armWidth(r) * 1.3);
    }
    this.applyOmega();
    this.buildToneCurve();
    this.reduced =
      typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (this.reduced) this.rate = 0;
    this.attach();
  }

  // ---------------------------------------------------------------- setup
  private buildToneCurve() {
    // soft shoulder: 1 - exp(-x/s), with a touch of gamma to lift faint stars
    const s = 4800;
    for (let i = 0; i < 65536; i++) {
      const v = 1 - Math.exp(-i / s);
      this.lut[i] = Math.round(255 * Math.pow(v, 0.82));
    }
  }
  private applyOmega() {
    const d = this.data;
    const lut = this.layers.dm ? this.omegaDm : this.omegaNoDm;
    for (const s of d.segments) {
      if (s.mode !== 1) continue;
      for (let i = s.start; i < s.end; i++) this.omegaStar[i] = lutOmega(lut, d.r[i]);
    }
  }
  resize(w: number, h: number, dpr: number) {
    this.W = Math.max(1, w);
    this.H = Math.max(1, h);
    this.dpr = Math.min(dpr || 1, 2);
    const first = this.cam.W === 800 && this.cam.H === 600 && this.cam.k === 0.0025;
    this.cam.W = this.W;
    this.cam.H = this.H;
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.backdrop.width = this.canvas.width;
    this.backdrop.height = this.canvas.height;
    this.backdropKey = "";
    const maxSide = 900;
    this.bs = Math.min(1, maxSide / Math.max(this.W, this.H));
    this.bw = Math.max(2, Math.round(this.W * this.bs));
    this.bh = Math.max(2, Math.round(this.H * this.bs));
    this.bufCanvas.width = this.bw;
    this.bufCanvas.height = this.bh;
    this.img = this.bufCtx.createImageData(this.bw, this.bh);
    this.img32 = new Uint32Array(this.img.data.buffer);
    this.acc = new Uint16Array(this.bw * this.bh * 3);
    this.bloomA.width = Math.max(2, Math.round(this.bw / 5));
    this.bloomA.height = Math.max(2, Math.round(this.bh / 5));
    this.bloomB.width = Math.max(2, Math.round(this.bw / 14));
    this.bloomB.height = Math.max(2, Math.round(this.bh / 14));
    if (first) this.cam.fit(this.W < 500 ? 128000 : 135000);
    else this.cam.clampK();
  }
  start() {
    if (!this.paused || this.disposed) return;
    this.paused = false;
    this.lastTime = performance.now();
    const loop = (now: number) => {
      if (this.disposed || this.paused) return;
      const dt = Math.min(MAX_DT, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      const t0 = performance.now();
      this.update(dt);
      this.render(dt);
      const ms = performance.now() - t0;
      this.frameEma = this.frameEma * 0.92 + ms * 0.08;
      this.adaptLod();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  pause() {
    this.paused = true;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
  dispose() {
    this.disposed = true;
    this.pause();
    for (const [n, f, o] of this.listeners) this.canvas.removeEventListener(n, f, o);
    this.listeners.length = 0;
  }
  private adaptLod() {
    if (this.frameEma > 22 && this.stride < 4) this.stride++;
    else if (this.frameEma < 9 && this.stride > 1) this.stride--;
  }

  // ---------------------------------------------------------------- state setters
  setLayers(l: Partial<Layers>) {
    const dmChanged = l.dm !== undefined && l.dm !== this.layers.dm;
    this.layers = { ...this.layers, ...l };
    if (dmChanged) {
      this.applyOmega();
      this.cb.toast(
        this.layers.dm
          ? "Dark matter on: outer stars orbit at ~200+ km/s, a flat rotation curve."
          : "Dark matter off: with visible matter only, outer stars would orbit much slower (Keplerian fall-off).",
      );
    }
  }
  setTool(t: Tool) {
    this.tool = t;
    this.aim = null;
  }
  setRate(r: number) {
    if (!Number.isFinite(r)) return;
    this.rate = clamp(r, 0, 60);
    this.yearEnd = -1;
  }
  setYawTilt(yawDeg?: number, tiltDeg?: number) {
    if (yawDeg !== undefined) this.cam.yaw = (yawDeg * Math.PI) / 180;
    if (tiltDeg !== undefined) this.cam.tilt = clamp((tiltDeg * Math.PI) / 180, 0, 1.5);
  }
  resetTime() {
    this.t = 0;
    this.patternAngle = 0;
    const d = this.data;
    d.phi.set(d.phi0);
    this.clusters.clear();
    this.sf.reset();
    this.waveBase = 0;
    this.yearEnd = -1;
    this.s2Clock = 0.3;
    this.s2Watched = 0;
    this.missionLock = false;
    this.lastMissionKey = "";
    this.backdropKey = "";
  }
  clearClusters() {
    this.clusters.clear();
    this.backdropKey = "";
  }
  /** Play exactly one galactic year, then pause. Returns the rate used. */
  playGalacticYear(seconds = 11) {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    this.resetTime();
    this.rate = GALACTIC_YEAR_MYR / seconds;
    this.yearEnd = GALACTIC_YEAR_MYR;
    this.cb.toast(
      "One galactic year (~225 million years) in " +
        seconds +
        " seconds. Watch the Sun come full circle.",
    );
  }
  private yearEnd = -1;
  sunPos(out: Float64Array | number[] = [0, 0]) {
    const c = Math.cos(this.patternAngle);
    const s = Math.sin(this.patternAngle);
    out[0] = 0 * c - -R_SUN * s;
    out[1] = 0 * s + -R_SUN * c;
    return out;
  }
  objPos(o: GalObject, out: Float64Array | number[] = [0, 0, 0]) {
    if (o.frame === "pattern") {
      const c = Math.cos(this.patternAngle);
      const s = Math.sin(this.patternAngle);
      out[0] = o.x * c - o.y * s;
      out[1] = o.x * s + o.y * c;
    } else {
      out[0] = o.x;
      out[1] = o.y;
    }
    out[2] = o.z;
    return out;
  }
  select(id: string | null) {
    this.selected = id;
    this.cb.select(id);
  }

  // ---------------------------------------------------------------- camera flights
  flyTo(id: string, k?: number) {
    const o = objectById(id);
    if (!o) return;
    const p = [0, 0, 0];
    this.objPos(o, p);
    let target = k ?? (o.focusScale || this.cam.k);
    let tid: string | null = id;
    if (id === "galaxy:s2-star") {
      // "Watch S2" is an explicit playback action, including under reduced motion.
      if (this.rate === 0) this.setRate(5);
      // fit the S2 orbit on screen
      target = (Math.min(this.W, this.H) * 0.4) / S2.aLy / 1.1;
      p[0] = -S2.aLy * S2.e * Math.cos(S2.rotation) * 0 + 0;
      p[1] = 0;
      tid = "galaxy:sgr-a-star";
      const sg = objectById(tid)!;
      this.objPos(sg, p);
      p[0] += -S2.aLy * S2.e * 0.5 * Math.cos(S2.rotation);
      p[1] += -S2.aLy * S2.e * 0.5 * Math.sin(S2.rotation);
    }
    if (id === "galaxy:sgr-a-star") target = Math.max(target, 0.0035);
    this.beginFlight(
      tid,
      p[0],
      p[1],
      clamp(target, this.cam.kMin(), K_MAX),
      this.cam.yaw,
      id === "galaxy:lmc" || id === "galaxy:smc" ? this.cam.tilt : Math.min(this.cam.tilt, 0.5),
    );
  }
  flyHome() {
    this.followId = null;
    const k = (Math.min(this.W, this.H) * 0.92) / (this.W < 500 ? 128000 : 135000);
    this.beginFlight(null, 0, 0, k, 0, 0);
  }
  private beginFlight(
    id: string | null,
    x: number,
    y: number,
    k: number,
    yaw: number,
    tilt: number,
  ) {
    this.followId = id;
    if (this.reduced) {
      this.cam.cx = x;
      this.cam.cy = y;
      this.cam.k = k;
      this.cam.yaw = yaw;
      this.cam.tilt = tilt;
      this.flight = null;
      return;
    }
    this.flight = {
      id,
      ox: this.cam.cx - x,
      oy: this.cam.cy - y,
      px: x,
      py: y,
      k,
      yaw,
      tilt,
      lam: 4.2,
      done: false,
    };
  }
  private stopFollow() {
    this.followId = null;
    this.flight = null;
  }

  // ---------------------------------------------------------------- update
  update(dtReal: number) {
    // time
    if (!Number.isFinite(dtReal) || dtReal < 0) return;
    const requested = this.rate * dtReal;
    const dtMyr = this.yearEnd > 0 ? Math.min(requested, Math.max(0, this.yearEnd - this.t)) : requested;
    if (dtMyr > 0) {
      this.t += dtMyr;
      this.patternAngle -= OMEGA_P * dtMyr;
      const d = this.data;
      for (const s of d.segments) {
        if (s.mode !== 1) continue;
        for (let i = s.start; i < s.end; i++) d.phi[i] -= this.omegaStar[i] * dtMyr;
      }
      this.clusters.step(dtMyr, this.layers.dm);
      this.sf.step(dtMyr);
      if (this.yearEnd > 0 && this.t >= this.yearEnd) {
        this.t = this.yearEnd;
        this.rate = 0;
        this.yearEnd = -1;
        this.cb.toast(
          "A full galactic year: the Sun is back where it started (the galaxy has turned once at its radius).",
        );
      }
    }
    // flight / follow
    const f = this.flight;
    if (f) {
      let tx = f.px;
      let ty = f.py;
      if (f.id) {
        const o = objectById(f.id);
        if (o) {
          this.objPos(o, this.p3);
          tx = this.p3[0];
          ty = this.p3[1];
          if (f.id === "galaxy:sgr-a-star") {
            tx += -S2.aLy * S2.e * 0.5 * Math.cos(S2.rotation) * (f.k > 2000 ? 1 : 0);
            ty += -S2.aLy * S2.e * 0.5 * Math.sin(S2.rotation) * (f.k > 2000 ? 1 : 0);
          }
        }
      }
      const e = Math.exp(-dtReal * f.lam);
      f.ox *= e;
      f.oy *= e;
      this.cam.cx = tx + f.ox;
      this.cam.cy = ty + f.oy;
      this.cam.k = Math.exp(Math.log(this.cam.k) * e + Math.log(f.k) * (1 - e));
      this.cam.yaw += (f.yaw - this.cam.yaw) * (1 - e);
      this.cam.tilt += (f.tilt - this.cam.tilt) * (1 - e);
      if (Math.abs(Math.log(this.cam.k / f.k)) < 0.01 && Math.hypot(f.ox, f.oy) * this.cam.k < 1.5)
        f.done = true;
      if (f.done && !f.id) this.flight = null;
    }
    // S2 clock runs in real time (1 s = 1 yr) while its orbit is on screen
    const s2vis = this.cam.k >= 2500;
    if (s2vis && this.rate > 0) {
      this.s2Clock += dtReal;
      if (Math.hypot(this.cam.cx, this.cam.cy) < S2.aLy * 2.5) this.s2Watched += dtReal;
    }
    this.updateMission();
    // hud
    const now = performance.now();
    if (now - this.lastHud > 120) {
      this.lastHud = now;
      const sb = scaleBar(this.cam.k);
      let aim: Hud["aim"] = null;
      if (this.aim)
        aim = {
          speed: this.aim.speed,
          vcirc: circularSpeedKms(Math.hypot(this.aim.cx, this.aim.cy), this.layers.dm),
          r: Math.hypot(this.aim.cx, this.aim.cy),
        };
      this.cb.hud({
        t: this.t,
        scaleLabel: sb.label,
        scalePx: sb.px,
        tiltDeg: (this.cam.tilt * 180) / Math.PI,
        yawDeg: ((((this.cam.yaw * 180) / Math.PI) % 360) + 360) % 360,
        rate: this.rate,
        k: this.cam.k,
        aim,
        s2: s2vis,
        clusters: this.clusters.clusters.length,
        formed: this.sf.formed,
      });
    }
  }
  private p3 = [0, 0, 0];

  // ---------------------------------------------------------------- missions
  startMission(id: MissionId | null) {
    this.mission = id;
    this.sunFound = false;
    this.hintLevel = 0;
    this.missionLock = false;
    this.lastMissionKey = "";
    if (id === "galaxy:star-wave") this.waveBase = this.sf.formed;
    if (id === "galaxy:orbit-sgra") {
      this.s2Watched = 0;
      this.clusters.clear();
    }
    if (id === "galaxy:find-sun") this.select(null);
    if (!id) this.cb.mission({ id: null, progress: 0, done: false, text: "" });
  }
  missionHint() {
    this.hintLevel++;
    const m = MISSIONS.find((x) => x.id === this.mission);
    if (m) this.cb.toast(m.hint);
  }
  private updateMission() {
    const id = this.mission;
    if (!id) return;
    let progress = 0;
    let done = false;
    let text = "";
    if (id === "galaxy:find-sun") {
      done = this.sunFound;
      progress = done ? 1 : 0;
      text = done
        ? "Found!"
        : this.hintLevel > 0
          ? "Ring = 26,000 ly from the centre"
          : "Pan, zoom, tap the Sun";
    } else if (id === "galaxy:orbit-sgra") {
      let best = 0;
      let bestDone = false;
      let laps = 0;
      for (const c of this.clusters.clusters) {
        const p = orbitProgress(c.angAccum, c.rMax);
        if (p.progress > best) {
          best = p.progress;
          laps = Math.abs(c.angAccum) / TAU;
        }
        if (p.done) bestDone = true;
      }
      const s2p = Math.min(1, this.s2Watched / S2_TARGET_YEARS);
      progress = Math.max(best, s2p);
      done = bestDone || s2p >= 1;
      text = done
        ? "Orbit complete"
        : `Cluster ${(laps * 100).toFixed(0)}% of a lap · S2 ${this.s2Watched.toFixed(0)}/16 yr`;
    } else if (id === "galaxy:star-wave") {
      const n = this.sf.formed - this.waveBase;
      progress = Math.min(1, n / WAVE_TARGET);
      done = n >= WAVE_TARGET;
      text = `${Math.min(n, WAVE_TARGET)}/${WAVE_TARGET} star-forming regions`;
    } else if (id === "galaxy:visit-orion") {
      this.objPos(ORION, this.p3);
      const dist = Math.hypot(this.cam.cx - this.p3[0], this.cam.cy - this.p3[1]);
      const sb = scaleBar(this.cam.k);
      const p = orionProgress(sb.ly, dist);
      progress = p.progress;
      done = p.done;
      text = done
        ? "You're in Orion"
        : `Scale bar ${sb.label} · ${formatLength(Math.round(dist))} from the nebula`;
    }
    if (done && !this.missionLock) {
      this.missionLock = true;
      this.missionDone.add(id);
    }
    if (this.missionLock) done = true;
    const key = id + (done ? "d" : "") + Math.round(progress * 100) + text;
    if (key !== this.lastMissionKey) {
      this.lastMissionKey = key;
      this.cb.mission({ id, progress: done ? 1 : progress, done, text });
    }
  }

  // ---------------------------------------------------------------- input
  private on<K extends keyof HTMLElementEventMap>(
    name: K,
    fn: (e: HTMLElementEventMap[K]) => void,
    opts?: AddEventListenerOptions,
  ) {
    this.canvas.addEventListener(name, fn as EventListener, opts);
    this.listeners.push([name, fn as EventListener, opts]);
  }
  private attach() {
    this.on("pointerdown", (e) => this.pDown(e));
    this.on("pointermove", (e) => this.pMove(e));
    this.on("pointerup", (e) => this.pUp(e));
    this.on("pointercancel", (e) => this.pUp(e));
    this.on(
      "wheel",
      (e) => {
        e.preventDefault();
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.H : 1;
        this.stopFollowKeepFlight();
        const r = this.canvas.getBoundingClientRect();
        this.cam.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * unit * 0.0013));
      },
      { passive: false },
    );
    this.on("contextmenu", (e) => e.preventDefault());
  }
  private stopFollowKeepFlight() {
    // user manual zoom: cancel any flight so it doesn't fight the user
    this.flight = null;
    this.followId = null;
  }
  /** Zoom toward a screen point (used by the zoom world). Returns the new scale k. */
  zoomAtPx(sx: number, sy: number, f: number): number {
    this.stopFollowKeepFlight();
    this.cam.zoomAt(sx, sy, f);
    return this.cam.k;
  }
  zoomBy(f: number) {
    this.stopFollowKeepFlight();
    this.cam.zoomAt(this.W / 2, this.H / 2, f);
  }
  private local(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  private pDown(e: PointerEvent) {
    const p = this.local(e);
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pts.set(e.pointerId, { x: p.x, y: p.y, px: p.x, py: p.y });
    if (this.pts.size === 1) {
      const orbitMouse =
        e.pointerType === "mouse" && (e.button === 2 || e.shiftKey || e.button === 1);
      let mode: Tool | "orbit" = orbitMouse ? "orbit" : this.tool;
      this.down = { x: p.x, y: p.y, time: performance.now(), moved: false, mode };
      if (mode === "fling") this.startAim(p.x, p.y);
    } else if (this.pts.size === 2) {
      const [a, b] = [...this.pts.values()];
      this.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), ang: Math.atan2(b.y - a.y, b.x - a.x) };
      this.aim = null;
      if (this.down) this.down.moved = true;
    }
  }
  private pMove(e: PointerEvent) {
    const pt = this.pts.get(e.pointerId);
    if (!pt) return;
    const p = this.local(e);
    pt.px = pt.x;
    pt.py = pt.y;
    pt.x = p.x;
    pt.y = p.y;
    if (this.pts.size >= 2 && this.pinch) {
      this.stopFollowKeepFlight();
      const [a, b] = [...this.pts.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const pmx = (a.px + b.px) / 2;
      const pmy = (a.py + b.py) / 2;
      this.cam.panPx(pmx, pmy, mx, my);
      if (this.pinch.d > 0 && d > 0) this.cam.zoomAt(mx, my, d / this.pinch.d);
      if (this.tool === "orbit") {
        let da = ang - this.pinch.ang;
        if (da > Math.PI) da -= TAU;
        if (da < -Math.PI) da += TAU;
        this.cam.yaw -= da;
      }
      this.pinch = { d, ang };
      a.px = a.x; a.py = a.y; b.px = b.x; b.py = b.y;
      return;
    }
    const dn = this.down;
    if (!dn) return;
    if (!dn.moved && Math.hypot(p.x - dn.x, p.y - dn.y) > 6) dn.moved = true;
    if (dn.mode === "pan") {
      if (dn.moved) {
        this.stopFollowKeepFlight();
        this.cam.panPx(pt.px, pt.py, p.x, p.y);
      }
    } else if (dn.mode === "orbit") {
      if (dn.moved) {
        this.stopFollowKeepFlight();
        this.cam.yaw += (p.x - pt.px) * 0.006;
        this.cam.tilt = clamp(this.cam.tilt - (p.y - pt.py) * 0.005, 0, 1.5);
      }
    } else if (dn.mode === "fling") {
      this.updateAim(p.x, p.y);
    }
  }
  private pUp(e: PointerEvent) {
    const pt = this.pts.get(e.pointerId);
    this.pts.delete(e.pointerId);
    if (this.pts.size < 2) this.pinch = null;
    const dn = this.down;
    if (e.type === "pointercancel") {
      this.down = null;
      this.aim = null;
      return;
    }
    if (!pt || !dn) return;
    if (this.pts.size > 0) return;
    this.down = null;
    const p = this.local(e);
    if (dn.mode === "fling") {
      this.finishAim();
      return;
    }
    const tap = !dn.moved && performance.now() - dn.time < 600;
    if (!tap) return;
    if (dn.mode === "wave") this.waveAt(p.x, p.y);
    else this.tapAt(p.x, p.y);
  }

  // ---------------------------------------------------------------- tools
  private startAim(sx: number, sy: number) {
    const w = [0, 0];
    if (!this.cam.unprojectPlane(sx, sy, w)) {
      this.cb.toast("Tilt the view flatter (under ~80°) to launch a cluster.");
      this.down = null;
      return;
    }
    this.aim = { sx, sy, cx: w[0], cy: w[1], path: [], speed: 0, vx: 0, vy: 0 };
    this.aimDirty = false;
  }
  private updateAim(sx: number, sy: number) {
    const a = this.aim;
    if (!a) return;
    const cur = [0, 0];
    if (!this.cam.unprojectPlane(sx, sy, cur)) return;
    const dxp = sx - a.sx;
    const dyp = sy - a.sy;
    const speed = Math.min(700, Math.hypot(dxp, dyp) * 3);
    const dx = a.cx - cur[0];
    const dy = a.cy - cur[1];
    const len = Math.hypot(dx, dy) || 1;
    a.speed = speed;
    a.vx = (dx / len) * speed * LY_PER_KMS_MYR;
    a.vy = (dy / len) * speed * LY_PER_KMS_MYR;
    this.aimDirty = true;
  }
  private finishAim() {
    const a = this.aim;
    this.aim = null;
    if (!a || a.speed < 8) return;
    this.clusters.launch(a.cx, a.cy, 0, a.vx, a.vy, 0, this.flingKind);
    if (this.rate === 0) {
      this.rate = 20;
      this.cb.toast("Time was paused, so it's running at 20 Myr/s to follow your cluster.");
    }
  }
  private waveAt(sx: number, sy: number) {
    const w = [0, 0];
    if (!this.cam.unprojectPlane(sx, sy, w)) {
      this.cb.toast("Tilt the view flatter (under ~80°) to place a wave.");
      return;
    }
    const r = Math.max(4000, Math.hypot(w[0], w[1]));
    this.sf.trigger(r);
    if (this.rate === 0) {
      this.rate = 20;
      this.cb.toast(
        "Density wave launched. Time is running at 20 Myr/s so you can watch it sweep the arms.",
      );
    }
  }
  private tapAt(sx: number, sy: number) {
    // Find the Sun mission
    if (this.mission === "galaxy:find-sun" && !this.sunFound) {
      const sun = objectById("galaxy:sun")!;
      this.objPos(sun, this.p3);
      const q = [0, 0];
      this.cam.project(this.p3[0], this.p3[1], 0, q);
      const tolPx = Math.max(18, FIND_SUN_RADIUS_LY * this.cam.k);
      const dpx = Math.hypot(q[0] - sx, q[1] - sy);
      if (dpx <= tolPx) {
        this.sunFound = true;
        this.select("galaxy:sun");
        this.updateMission();
      } else {
        const w = [0, 0];
        if (this.cam.unprojectPlane(sx, sy, w)) {
          const d = Math.hypot(w[0] - this.p3[0], w[1] - this.p3[1]);
          this.cb.toast(
            `Not here: that's about ${formatLength(Math.round(d / 500) * 500)} from the Sun.`,
          );
        }
      }
      return;
    }
    const id = this.pick(sx, sy);
    this.select(id);
  }
  pick(sx: number, sy: number): string | null {
    let best: string | null = null;
    let bd = 26;
    const p = [0, 0, 0];
    const q = [0, 0];
    for (const o of OBJECTS) {
      if (o.id === "galaxy:s2-star") continue;
      if (o.id === "galaxy:sun" && this.mission === "galaxy:find-sun" && !this.sunFound) continue;
      if (this.cam.k < o.minScale) continue;
      if (o.id !== "galaxy:sun" && o.id !== "galaxy:sgr-a-star" && !this.layers.objects) continue;
      this.objPos(o, p);
      this.cam.project(p[0], p[1], p[2], q);
      const d =
        Math.hypot(q[0] - sx, q[1] - sy) - (o.size ? Math.min(40, o.size * this.cam.k * 0.5) : 0);
      if (d < bd) {
        bd = d;
        best = o.id;
      }
    }
    if (!best && this.cam.k >= 2500) {
      const q2 = [0, 0];
      const st = s2At(this.s2Clock);
      this.cam.project(st.x, st.y, 0, q2);
      if (Math.hypot(q2[0] - sx, q2[1] - sy) < 26) return "galaxy:s2-star";
    }
    return best;
  }

  // ---------------------------------------------------------------- render
  render(_dt: number) {
    const { ctx, cam, W, H, dpr } = this;
    // The dense glow/dust/star image is unchanged on a paused map. Keep the
    // interactive markers, animated core and S2 orbit live above that image.
    const key = [cam.cx, cam.cy, cam.k, cam.yaw, cam.tilt, this.t, this.patternAngle,
      this.stride, this.layers.dm, this.layers.dust, this.layers.clusters,
      this.clusters.clusters.map((c) => c.id).join(","), this.sf.formed, this.sf.scount, this.sf.hcount].join(":");
    if (key !== this.backdropKey) {
      this.ctx = this.backdropCtx;
      try { this.renderBackdrop(); } finally { this.ctx = ctx; }
      this.backdropKey = key;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.drawImage(this.backdrop, 0, 0, W, H);
    this.labelRects.length = 0;
    const pc = Math.cos(this.patternAngle), ps = Math.sin(this.patternAngle);
    this.drawRings();
    this.drawWaves();
    this.drawMarkers(pc, ps);
    this.drawClusters();
    this.drawAim();
    this.drawCentre();
    this.drawObjects(pc, ps);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  private renderBackdrop() {
    const ctx = this.ctx;
    const { W, H, dpr, cam } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#04060b";
    ctx.fillRect(0, 0, W, H);
    const ct = Math.cos(cam.tilt);
    const squish = Math.max(ct, 0.12);
    const pc = Math.cos(this.patternAngle);
    const ps = Math.sin(this.patternAngle);
    const reach = Math.max(W, H);
    const k = cam.k;
    const sp = this.sprites;
    const q = this.scratch;

    // dark-matter halo backdrop
    if (this.layers.dm) {
      cam.project(0, 0, 0, q);
      const r = 175000 * k;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.5;
      if (r < reach * 40) ctx.drawImage(sp.violet, q[0] - r, q[1] - r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }

    // ambient disc + bar glow, drawn in the disc plane (fades out when zoomed in far, where it would just be a flat wash)
    const gf = clamp((0.3 - k) / 0.25, 0, 1);
    if (gf > 0) {
      this.planeTransform();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.16 * gf;
      ctx.drawImage(sp.blue, -62000, -62000, 124000, 124000);
      ctx.globalAlpha = 0.3 * gf;
      ctx.save();
      ctx.rotate(BAR_ANGLE);
      ctx.drawImage(sp.warm, -BAR_HALF_LENGTH * 1.25, -4300, BAR_HALF_LENGTH * 2.5, 8600);
      ctx.restore();
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // spherical bulge glow
    cam.project(0, 0, 0, q);
    ctx.globalAlpha = 0.5 * gf;
    const rb = 3600 * k;
    if (gf > 0 && rb < reach * 30) ctx.drawImage(sp.warm, q[0] - rb, q[1] - rb, rb * 2, rb * 2);
    ctx.globalAlpha = 1;

    // arm glow blobs (diffuse light of unresolved stars)
    this.drawBlobs(this.data.glow, pc, ps, sp.blue, "lighter", gf, squish);

    // stars
    this.drawStars(pc, ps);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.bufCanvas, 0, 0, W, H);
    // bloom
    const ba = this.bloomA.getContext("2d")!;
    ba.globalCompositeOperation = "copy";
    ba.drawImage(this.bufCanvas, 0, 0, this.bloomA.width, this.bloomA.height);
    const bb = this.bloomB.getContext("2d")!;
    bb.globalCompositeOperation = "copy";
    bb.drawImage(this.bloomA, 0, 0, this.bloomB.width, this.bloomB.height);
    ctx.globalAlpha = 0.55;
    ctx.drawImage(this.bloomA, 0, 0, W, H);
    ctx.globalAlpha = 0.7;
    ctx.drawImage(this.bloomB, 0, 0, W, H);
    ctx.globalAlpha = 1;

    // HII regions (static + triggered)
    this.drawHii(pc, ps, squish);
    // dust lanes over everything in the plane
    if (this.layers.dust) {
      ctx.globalCompositeOperation = "source-over";
      this.drawBlobs(this.data.dust, pc, ps, sp.dust, "source-over", gf, squish);
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;

  }

  /** Map disc-plane (ly) coordinates to screen px, with dpr applied. */
  private planeTransform() {
    const { cam, dpr } = this;
    const a = Math.cos(cam.yaw);
    const b = Math.sin(cam.yaw);
    const ct = Math.max(Math.cos(cam.tilt), 0.04);
    const k = cam.k;
    const A = k * a;
    const B = -k * ct * b;
    const C = -k * b;
    const D = -k * ct * a;
    const E = cam.W / 2 - k * (a * cam.cx - b * cam.cy);
    const F = cam.H / 2 + k * ct * (b * cam.cx + a * cam.cy);
    this.ctx.setTransform(A * dpr, B * dpr, C * dpr, D * dpr, E * dpr, F * dpr);
  }

  private drawBlobs(
    bl: GalaxyData["glow"],
    pc: number,
    ps: number,
    sprite: HTMLCanvasElement,
    op: GlobalCompositeOperation,
    mult: number,
    squish: number,
  ) {
    const { ctx, cam, W, H } = this;
    const k = cam.k;
    const q = this.scratch;
    ctx.globalCompositeOperation = op;
    if (mult <= 0) return;
    for (let i = 0; i < bl.n; i++) {
      const x0 = bl.x[i];
      const y0 = bl.y[i];
      const x = x0 * pc - y0 * ps;
      const y = x0 * ps + y0 * pc;
      cam.project(x, y, 0, q);
      const s = bl.size[i] * k;
      if (s < 1.5 || s > 6000) continue;
      if (q[0] < -s || q[0] > W + s || q[1] < -s || q[1] > H + s) continue;
      ctx.globalAlpha = Math.min(1, bl.alpha[i] * mult);
      const w = s * 2;
      const h = w * squish;
      ctx.drawImage(sprite, q[0] - w / 2, q[1] - h / 2, w, h);
    }
  }

  private drawStars(pc: number, ps: number) {
    const d = this.data;
    const { cam, bw, bh, bs, acc, lut } = this;
    if (!this.img) return;
    acc.fill(0);
    const a = Math.cos(cam.yaw);
    const b = Math.sin(cam.yaw);
    const ct = Math.cos(cam.tilt);
    const st = Math.sin(cam.tilt);
    const kx = cam.k * bs;
    const hw = bw / 2;
    const hh = bh / 2;
    const cx = cam.cx;
    const cy = cam.cy;
    const pxx = kx * a;
    const pxy = -kx * b;
    const pyx = -kx * ct * b;
    const pyy = -kx * ct * a;
    const pyz = -kx * st;
    // zoom-dependent gain: stars get brighter and bigger as we zoom in and they thin out
    const zoomBoost = clamp(Math.pow(cam.k / 0.004, 0.5), 1, 9);
    const stride = this.stride;
    const baseGain = 17 * zoomBoost * stride;
    const big = zoomBoost > 2.2;
    const tiltBoost = 1 / (0.55 + 0.45 * ct);
    const A = this.acc;
    const wLut = W_LUT;
    const dm = this.layers.dm;
    for (const seg of d.segments) {
      if (seg.layer === "dm" && !dm) continue;
      if (seg.layer === "halo" && cam.k > 0.05) continue;
      const colourBias = seg.layer === "dm" ? 0.55 : 1;
      const gainSeg = baseGain * colourBias * (seg.layer === "sat" ? 1.5 : 1);
      const step = seg.layer === "dm" ? 1 : stride;
      for (let i = seg.start; i < seg.end; i += step) {
        let x: number, y: number;
        let g = gainSeg * d.amp[i];
        if (seg.mode === 0) {
          const x0 = d.x[i];
          const y0 = d.y[i];
          x = x0 * pc - y0 * ps;
          y = x0 * ps + y0 * pc;
        } else if (seg.mode === 1) {
          const r = d.r[i];
          const phi = d.phi[i];
          x = r * Math.cos(phi);
          y = r * Math.sin(phi);
          // density-wave crossing brightens stars as they pass through an arm
          const u = phi - this.patternAngle - d.psi[i] + ARM_C;
          const m = Math.round(-u / 1.5707963);
          const dd = (u + m * 1.5707963) * r;
          let idx = ((dd < 0 ? -dd : dd) * this.isig[i] * 20) | 0;
          if (idx > 129) idx = 129;
          const jj = ((m % 4) + 4) & 3;
          g *= 0.55 + 1.5 * wLut[idx] * ARM_AMP[jj] * this.env[i];
        } else {
          x = d.x[i];
          y = d.y[i];
        }
        const dx = x - cx;
        const dy = y - cy;
        const px = hw + pxx * dx + pxy * dy;
        const py = hh + pyx * dx + pyy * dy + pyz * d.z[i];
        if (px < 0 || py < 0 || px >= bw - 1 || py >= bh - 1) continue;
        g *= tiltBoost;
        const o = ((py | 0) * bw + (px | 0)) * 3;
        const rr = d.cr[i] * g;
        const gg = d.cg[i] * g;
        const bb = d.cb[i] * g;
        let v = A[o] + rr;
        A[o] = v > 65535 ? 65535 : v;
        v = A[o + 1] + gg;
        A[o + 1] = v > 65535 ? 65535 : v;
        v = A[o + 2] + bb;
        A[o + 2] = v > 65535 ? 65535 : v;
        if (big && g > 400) {
          const o2 = o + 3;
          v = A[o2] + rr * 0.45;
          A[o2] = v > 65535 ? 65535 : v;
          v = A[o2 + 1] + gg * 0.45;
          A[o2 + 1] = v > 65535 ? 65535 : v;
          v = A[o2 + 2] + bb * 0.45;
          A[o2 + 2] = v > 65535 ? 65535 : v;
        }
      }
    }
    // triggered stars + cluster stars
    this.splatDynamic(pc, ps, pxx, pxy, pyx, pyy, pyz, hw, hh, cx, cy, zoomBoost);
    // tone-map into the image
    const out = this.img32;
    const n = bw * bh;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      out[i] = 0xff000000 | (lut[A[j + 2]] << 16) | (lut[A[j + 1]] << 8) | lut[A[j]];
    }
    this.bufCtx.putImageData(this.img, 0, 0);
  }

  private splatDynamic(
    pc: number,
    ps: number,
    pxx: number,
    pxy: number,
    pyx: number,
    pyy: number,
    pyz: number,
    hw: number,
    hh: number,
    cx: number,
    cy: number,
    zoomBoost: number,
  ) {
    const { bw, bh, acc: A } = this;
    const sf = this.sf;
    const add = (px: number, py: number, r: number, g: number, b: number) => {
      if (px < 0 || py < 0 || px >= bw - 1 || py >= bh - 1) return;
      const o = ((py | 0) * bw + (px | 0)) * 3;
      let v = A[o] + r;
      A[o] = v > 65535 ? 65535 : v;
      v = A[o + 1] + g;
      A[o + 1] = v > 65535 ? 65535 : v;
      v = A[o + 2] + b;
      A[o + 2] = v > 65535 ? 65535 : v;
    };
    const gz = 60 * zoomBoost;
    for (let i = 0; i < sf.scount; i++) {
      const f = envelope(sf.sage[i], sf.slife[i]);
      if (f <= 0) continue;
      const x0 = sf.sx[i];
      const y0 = sf.sy[i];
      const x = x0 * pc - y0 * ps - cx;
      const y = x0 * ps + y0 * pc - cy;
      const px = hw + pxx * x + pxy * y;
      const py = hh + pyx * x + pyy * y + pyz * sf.sz[i];
      const g = gz * f * 9;
      add(px, py, 150 * g, 190 * g, 255 * g);
      add(px + 1, py, 70 * g, 90 * g, 120 * g);
    }
    if (!this.layers.clusters) return;
    for (const c of this.clusters.clusters) {
      const col = c.kind === "open" ? [170, 205, 255] : [255, 215, 150];
      const g = gz * 11;
      for (let i = 0; i < c.n; i++) {
        const x = c.px[i] - cx;
        const y = c.py[i] - cy;
        const px = hw + pxx * x + pxy * y;
        const py = hh + pyx * x + pyy * y + pyz * c.pz[i];
        add(px, py, col[0] * g, col[1] * g, col[2] * g);
        add(px + 1, py, col[0] * g * 0.5, col[1] * g * 0.5, col[2] * g * 0.5);
        add(px, py + 1, col[0] * g * 0.5, col[1] * g * 0.5, col[2] * g * 0.5);
      }
    }
  }

  private drawHii(pc: number, ps: number, squish: number) {
    const { ctx, cam, W, H } = this;
    const q = this.scratch;
    const k = cam.k;
    const sp = this.sprites;
    ctx.globalCompositeOperation = "lighter";
    const draw = (
      x0: number,
      y0: number,
      z: number,
      size: number,
      alpha: number,
      spr: HTMLCanvasElement,
    ) => {
      const x = x0 * pc - y0 * ps;
      const y = x0 * ps + y0 * pc;
      cam.project(x, y, z, q);
      const s = size * k;
      if (s < 1.2 || s > 5000) return;
      if (q[0] < -s || q[0] > W + s || q[1] < -s || q[1] > H + s) return;
      ctx.globalAlpha = alpha;
      const w = s * 2.4;
      const h = w * Math.max(squish, 0.35);
      ctx.drawImage(spr, q[0] - w / 2, q[1] - h / 2, w, h);
    };
    const hii = this.data.hii;
    for (let i = 0; i < hii.length; i++) {
      const m = hii[i];
      draw(m.x, m.y, m.z, m.size, 0.5, sp.pink);
    }
    const sf = this.sf;
    for (let i = 0; i < sf.hcount; i++) {
      const f = envelope(sf.hage[i], sf.hlife[i]);
      if (f <= 0) continue;
      draw(sf.hx[i], sf.hy[i], 0, sf.hsize[i] * (0.8 + 0.4 * f), 0.35 + 0.65 * f, sp.pink);
    }
    ctx.globalAlpha = 1;
  }

  /** Bound circle strokes to visible arcs. Deep zoom must not raster millions
   * of off-screen dash segments before the canvas clips the resulting image. */
  private circlePath(radius: number): boolean {
    const { cam, ctx, W, H } = this;
    const q = this.scratch;
    cam.project(0, 0, 0, q);
    const x = q[0], y = q[1], rx = radius * cam.k;
    const ry = rx * Math.max(Math.cos(cam.tilt), 0.04);
    const left = -128, right = W + 128, top = -128, bottom = H + 128;
    const nearX = Math.max(left - x, 0, x - right) / rx;
    const nearY = Math.max(top - y, 0, y - bottom) / ry;
    const farX = Math.max(Math.abs(left - x), Math.abs(right - x)) / rx;
    const farY = Math.max(Math.abs(top - y), Math.abs(bottom - y)) / ry;
    if (nearX * nearX + nearY * nearY > 1 || farX * farX + farY * farY < 1) return false;
    const cuts = [0, TAU];
    for (const edge of [left, right]) {
      const v = (edge - x) / rx;
      if (Math.abs(v) < 1) { const a = Math.acos(v); cuts.push(a, TAU - a); }
    }
    for (const edge of [top, bottom]) {
      const v = (edge - y) / ry;
      if (Math.abs(v) < 1) {
        const a = Math.asin(v);
        cuts.push((a + TAU) % TAU, (Math.PI - a + TAU) % TAU);
      }
    }
    cuts.sort((a, b) => a - b);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.beginPath();
    let visible = false;
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1], b = cuts[i], mid = (a + b) / 2;
      const px = x + rx * Math.cos(mid), py = y + ry * Math.sin(mid);
      if (b <= a || px < left || px > right || py < top || py > bottom) continue;
      ctx.moveTo(x + rx * Math.cos(a), y + ry * Math.sin(a));
      ctx.ellipse(x, y, rx, ry, 0, a, b);
      visible = true;
    }
    return visible;
  }

  private drawRings() {
    const { ctx, cam } = this;
    if (
      !this.layers.rings &&
      !(this.mission === "galaxy:find-sun" && this.hintLevel > 0 && !this.sunFound)
    )
      return;
    const radii = this.layers.rings ? [10000, 20000, 30000, 40000, 50000] : [];
    const hint = this.mission === "galaxy:find-sun" && this.hintLevel > 0 && !this.sunFound;
    ctx.save();
    ctx.setLineDash([5, 6]);
    ctx.lineWidth = 1;
    const q = this.scratch;
    for (const r of [...radii, ...(hint ? [R_SUN] : [])]) {
      if (!this.circlePath(r)) continue;
      const isHint = hint && r === R_SUN;
      ctx.strokeStyle = isHint ? "rgba(227,164,69,0.85)" : "rgba(140,170,200,0.28)";
      ctx.lineWidth = isHint ? 1.6 : 1;
      ctx.stroke();
      if (!isHint || true) {
        const ang = -Math.PI / 4;
        cam.project(r * Math.cos(ang), r * Math.sin(ang), 0, q);
        ctx.fillStyle = isHint ? "rgba(227,164,69,0.95)" : "rgba(160,185,210,0.55)";
        ctx.font = "10px Outfit, system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${r.toLocaleString("en-US")} ly`, q[0] + 4, q[1] - 3);
      }
    }
    ctx.restore();
  }

  private drawWaves() {
    const { ctx } = this;
    for (const w of this.sf.waves) {
      if (!this.circlePath(w.r)) continue;
      const f = clamp(1 - (w.r - w.rStart) / 50000, 0.15, 1);
      ctx.strokeStyle = `rgba(120,230,230,${0.55 * f})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = `rgba(120,230,230,${0.18 * f})`;
      ctx.lineWidth = 8;
      ctx.stroke();
    }
  }

  private drawMarkers(pc: number, ps: number) {
    const { ctx, cam, W, H } = this;
    const k = cam.k;
    const q = this.scratch;
    if (!this.layers.clusters) return;
    ctx.globalCompositeOperation = "lighter";
    if (k >= 0.0035) {
      ctx.fillStyle = "rgba(255,214,150,0.85)";
      ctx.beginPath();
      for (const m of this.data.globular) {
        cam.project(m.x, m.y, m.z, q);
        if (q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H) continue;
        const r = Math.max(1.4, m.size * k * 0.5);
        ctx.moveTo(q[0] + r, q[1]);
        ctx.arc(q[0], q[1], Math.min(r, 14), 0, TAU);
      }
      ctx.fill();
    }
    if (k >= 0.006) {
      ctx.fillStyle = "rgba(170,205,255,0.8)";
      ctx.beginPath();
      for (const m of this.data.open) {
        const x = m.x * pc - m.y * ps;
        const y = m.x * ps + m.y * pc;
        cam.project(x, y, m.z, q);
        if (q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H) continue;
        const r = Math.max(1.2, m.size * k * 0.5);
        ctx.moveTo(q[0] + r, q[1]);
        ctx.arc(q[0], q[1], Math.min(r, 10), 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  private drawClusters() {
    if (!this.layers.clusters) return;
    const { ctx, cam } = this;
    const q = this.scratch;
    for (const c of this.clusters.clusters) {
      if (c.trailLen > 1) {
        ctx.beginPath();
        const n = c.trailLen;
        for (let i = 0; i < n; i++) {
          const idx = (c.trailHead - n + i + TRAIL * 2) % TRAIL;
          cam.project(c.trail[idx * 2], c.trail[idx * 2 + 1], 0, q);
          if (i === 0) ctx.moveTo(q[0], q[1]);
          else ctx.lineTo(q[0], q[1]);
        }
        cam.project(c.cx, c.cy, c.cz, q);
        ctx.lineTo(q[0], q[1]);
        ctx.strokeStyle = c.kind === "open" ? "rgba(150,200,255,0.45)" : "rgba(255,210,140,0.45)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      cam.project(c.cx, c.cy, c.cz, q);
      ctx.fillStyle = c.kind === "open" ? "rgba(190,220,255,0.9)" : "rgba(255,225,170,0.9)";
      ctx.beginPath();
      ctx.arc(q[0], q[1], 2.2, 0, TAU);
      ctx.fill();
    }
  }

  private drawAim() {
    const a = this.aim;
    if (!a) return;
    const { ctx, cam } = this;
    if (this.aimDirty) {
      this.aimDirty = false;
      a.path = a.speed > 5 ? predictPath(a.cx, a.cy, 0, a.vx, a.vy, 0, this.layers.dm) : [];
    }
    const q = this.scratch;
    cam.project(a.cx, a.cy, 0, q);
    const sx = q[0];
    const sy = q[1];
    ctx.save();
    ctx.fillStyle = "#e3a445";
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, TAU);
    ctx.fill();
    if (a.path.length > 3) {
      ctx.beginPath();
      for (let i = 0; i < a.path.length; i += 2) {
        cam.project(a.path[i], a.path[i + 1], 0, q);
        if (i === 0) ctx.moveTo(q[0], q[1]);
        else ctx.lineTo(q[0], q[1]);
      }
      ctx.setLineDash([2, 5]);
      ctx.strokeStyle = "rgba(255,226,170,0.85)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawCentre() {
    // Sgr A*: accretion glow (exaggerated), shadow disc at deep zoom, S2 orbit
    const { ctx, cam } = this;
    const q = this.scratch;
    cam.project(0, 0, 0, q);
    const k = cam.k;
    if (q[0] < -400 || q[0] > this.W + 400 || q[1] < -400 || q[1] > this.H + 400) return;
    const pulse = this.reduced
      ? 1
      : 1 +
        0.12 * Math.sin(this.t * 0.9 + performance.now() * 0.004) +
        (Math.sin(performance.now() * 0.0013) > 0.96 ? 0.35 : 0);
    const R = (7 + 0.3 * Math.sqrt(k)) * pulse;
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.95;
    ctx.drawImage(this.sprites.warm, q[0] - R * 2.2, q[1] - R * 2.2, R * 4.4, R * 4.4);
    ctx.drawImage(this.sprites.white, q[0] - R * 0.7, q[1] - R * 0.7, R * 1.4, R * 1.4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (k >= 1500) {
      // illustrative accretion disc + shadow (not to scale)
      const ct = Math.max(0.35, Math.cos(cam.tilt) * 0 + 0.35);
      ctx.save();
      ctx.translate(q[0], q[1]);
      ctx.rotate(-0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, R * 1.5, R * 1.5 * ct, 0, 0, TAU);
      ctx.strokeStyle = "rgba(255,190,110,0.8)";
      ctx.lineWidth = Math.max(2, R * 0.28);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#000";
      ctx.beginPath();
      ctx.arc(q[0], q[1], R * 0.5, 0, TAU);
      ctx.fill();
    }
    if (k >= 2500) this.drawS2(q[0], q[1]);
  }

  private drawS2(ox: number, oy: number) {
    const { ctx, cam } = this;
    const q = this.scratch;
    ctx.save();
    ctx.beginPath();
    const N = 160;
    for (let i = 0; i <= N; i++) {
      const p = s2At((i / N) * S2.periodYr - 0);
      cam.project(p.x, p.y, 0, q);
      if (i === 0) ctx.moveTo(q[0], q[1]);
      else ctx.lineTo(q[0], q[1]);
    }
    ctx.strokeStyle = "rgba(143,184,255,0.55)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();
    const st = s2At(this.s2Clock);
    cam.project(st.x, st.y, 0, q);
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(this.sprites.tinted("#8fb8ff"), q[0] - 14, q[1] - 14, 28, 28);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#cfe0ff";
    ctx.beginPath();
    ctx.arc(q[0], q[1], 3, 0, TAU);
    ctx.fill();
    this.label(
      `S2 · ${Math.round(st.rAU).toLocaleString("en-US")} AU from Sgr A*`,
      q[0] + 9,
      q[1] - 7,
      "#cfe0ff",
      11,
    );
    this.label("disc and glow exaggerated", ox - 62, oy + 46, "#ffc98a", 10.5);
  }

  private label(
    text: string,
    x: number,
    y: number,
    color: string,
    size = 11,
    alpha = 1,
    anchor: "l" | "c" = "l",
  ): boolean {
    const { ctx } = this;
    ctx.font = `${size}px Outfit, system-ui, sans-serif`;
    const w = ctx.measureText(text).width;
    const x0 = anchor === "c" ? x - w / 2 : x;
    const y0 = y - size;
    const rects = this.labelRects;
    for (let i = 0; i < rects.length; i += 4) {
      if (
        x0 < rects[i + 2] &&
        x0 + w > rects[i] &&
        y0 < rects[i + 3] &&
        y0 + size + 2 > rects[i + 1]
      )
        return false;
    }
    if (x0 > this.W || x0 + w < 0 || y > this.H + 10 || y < -10) return false;
    rects.push(x0, y0, x0 + w, y0 + size + 2);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(4,6,11,0.8)";
    ctx.textAlign = "left";
    ctx.strokeText(text, x0, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x0, y);
    ctx.globalAlpha = 1;
    return true;
  }

  private drawObjects(pc: number, ps: number) {
    const { ctx, cam, W, H } = this;
    const k = cam.k;
    const p = [0, 0, 0];
    const q = this.scratch;
    const sp = this.sprites;
    const hideSun = this.mission === "galaxy:find-sun" && !this.sunFound;
    const now = performance.now();
    // region labels first so object labels win collisions? objects first (higher priority)
    const objLabels: { o: GalObject; x: number; y: number }[] = [];
    for (const o of OBJECTS) {
      if (o.id === "galaxy:s2-star") continue;
      if (o.id === "galaxy:sun" && hideSun) continue;
      if (k < o.minScale) continue;
      if (o.id !== "galaxy:sun" && o.id !== "galaxy:sgr-a-star" && !this.layers.objects) continue;
      this.objPos(o, p);
      cam.project(p[0], p[1], p[2], q);
      const x = q[0];
      const y = q[1];
      const sz = o.size ? o.size * k : 0;
      if (x < -sz - 60 || x > W + sz + 60 || y < -sz - 60 || y > H + sz + 60) continue;
      ctx.globalCompositeOperation = "lighter";
      if (o.kind === "nebula") this.drawNebula(o, x, y, sz);
      else if (o.kind === "snr") this.drawSnr(o, x, y, sz, now);
      else if (o.kind === "galaxy") {
        const r = Math.max(8, sz * 1.6);
        ctx.globalAlpha = 0.25;
        if (r < 4000) ctx.drawImage(sp.tinted(o.color), x - r, y - r, r * 2, r * 2);
        ctx.globalAlpha = 1;
      } else if (o.kind === "cluster") {
        const r = Math.max(5, sz);
        ctx.globalAlpha = 0.8;
        if (r < 4000) ctx.drawImage(sp.tinted(o.color), x - r * 1.5, y - r * 1.5, r * 3, r * 3);
        ctx.globalAlpha = 1;
      } else if (o.kind === "star" || o.kind === "hole") {
        const r = clamp(8 + Math.log10(k / Math.max(o.minScale, 1e-4)) * 3, 8, 22);
        ctx.globalAlpha = 0.95;
        ctx.drawImage(sp.tinted(o.color), x - r, y - r, r * 2, r * 2);
        ctx.globalAlpha = 1;
        if (o.id === "galaxy:eta-carinae" && sz * 1 > 4) {
          const rr = Math.min(sz * 2, 400);
          ctx.globalAlpha = 0.3;
          ctx.drawImage(sp.pink, x - rr, y - rr, rr * 2, rr * 2);
          ctx.globalAlpha = 1;
        }
      }
      ctx.globalCompositeOperation = "source-over";
      objLabels.push({ o, x, y });
    }
    // markers + labels
    for (const { o, x, y } of objLabels) {
      if (o.id === "galaxy:sun") continue;
      const sel = this.selected === o.id;
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = sel ? "#ffffff" : o.color + "aa";
      ctx.beginPath();
      ctx.arc(x, y, sel ? 12 : 7, 0, TAU);
      ctx.stroke();
      const prio = sel ? 0 : 1;
      void prio;
      this.label(o.name, x + 11, y - 9, sel ? "#fff" : o.color, 12);
    }
    // Sun / "You are here"
    if (!hideSun) {
      const sun = objectById("galaxy:sun")!;
      this.objPos(sun, p);
      cam.project(p[0], p[1], p[2], q);
      const x = q[0];
      const y = q[1];
      if (x > -40 && x < W + 40 && y > -40 && y < H + 40) {
        const pulse = this.reduced ? 0.5 : 0.5 + 0.5 * Math.sin(now * 0.004);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.9;
        const r = 10 + 2 * pulse;
        ctx.drawImage(sp.tinted("#ffd45c"), x - r * 1.6, y - r * 1.6, r * 3.2, r * 3.2);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = `rgba(255,212,92,${0.55 + 0.35 * pulse})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 8 + 7 * pulse, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = "#ffe9a0";
        ctx.beginPath();
        ctx.arc(x, y, 2.6, 0, TAU);
        ctx.fill();
        const below = y + 34 < H;
        this.label("You are here", x, below ? y + 26 : y - 18, "#ffd45c", 12.5, 1, "c");
        if (this.selected === "galaxy:sun") {
          ctx.strokeStyle = "#fff";
          ctx.beginPath();
          ctx.arc(x, y, 14, 0, TAU);
          ctx.stroke();
        }
      }
    }
    // Sgr A* label
    if (k < 2500) {
      cam.project(0, 0, 0, q);
      const sel = this.selected === "galaxy:sgr-a-star";
      if (sel) {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(q[0], q[1], 14, 0, TAU);
        ctx.stroke();
      }
    }
    // region labels
    if (this.layers.labels) this.drawRegionLabels(pc, ps);
  }

  private drawNebula(o: GalObject, x: number, y: number, sz: number) {
    const ctx = this.ctx;
    const sp = this.sprites;
    const r = Math.max(7, sz * 1.5);
    ctx.globalAlpha = 0.85;
    if (o.id === "galaxy:orion-nebula" && sz > 14) {
      // a few overlapping lobes + the Trapezium stars when zoomed in close
      const lobes: [number, number, number, HTMLCanvasElement, number][] = [
        [0, 0, 1.0, sp.pink, 0.9],
        [-0.45, -0.25, 0.7, sp.tinted("#7fb4ff"), 0.55],
        [0.4, 0.3, 0.75, sp.tinted("#ff9a6a"), 0.6],
        [0.1, -0.5, 0.55, sp.tinted("#ffd0e0"), 0.5],
        [-0.3, 0.45, 0.6, sp.pink, 0.55],
      ];
      for (const [dx, dy, s, spr, a] of lobes) {
        const rr = r * s * 1.2;
        ctx.globalAlpha = a;
        if (rr < 5000) ctx.drawImage(spr, x + dx * r - rr, y + dy * r - rr, rr * 2, rr * 2);
      }
      ctx.globalAlpha = 1;
      if (sz > 60) {
        const ts = [
          [0, 0],
          [0.035, 0.012],
          [-0.02, 0.03],
          [0.012, -0.04],
        ];
        for (const [dx, dy] of ts) {
          const px = x + dx * r;
          const py = y + dy * r;
          ctx.drawImage(sp.white, px - 9, py - 9, 18, 18);
        }
      }
    } else if (r < 5000) {
      ctx.drawImage(sp.tinted(o.color), x - r, y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
  private drawSnr(o: GalObject, x: number, y: number, sz: number, now: number) {
    const ctx = this.ctx;
    const r = Math.max(6, sz * 1.2);
    ctx.globalAlpha = 0.8;
    if (r < 5000)
      ctx.drawImage(this.sprites.tinted(o.color), x - r * 1.4, y - r * 1.4, r * 2.8, r * 2.8);
    if (sz > 20) {
      ctx.globalAlpha = 0.9;
      ctx.strokeStyle = "rgba(160,220,255,0.7)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0.6, 0, TAU);
      ctx.stroke();
      // pulsar
      const on = Math.floor(now / 33) % 2 === 0;
      if (on || this.reduced) ctx.drawImage(this.sprites.white, x - 7, y - 7, 14, 14);
    }
    ctx.globalAlpha = 1;
  }

  private drawRegionLabels(pc: number, ps: number) {
    const { cam } = this;
    const k = cam.k;
    if (k > 0.03) return;
    const alpha = clamp((0.02 - k) / 0.012, 0, 1);
    if (alpha <= 0.02) return;
    const q = this.scratch;
    const col = "rgba(190,205,225,";
    for (const arm of ARMS) {
      const th = armAngle(arm.j, arm.labelR);
      const x = arm.labelR * Math.cos(th);
      const y = arm.labelR * Math.sin(th);
      cam.project(x * pc - y * ps, x * ps + y * pc, 0, q);
      this.label(arm.name, q[0], q[1], col + "0.85)", 11, alpha, "c");
    }
    const spur = spurPoint(SPUR_RANGE * 0.9);
    cam.project(spur.x * pc - spur.y * ps, spur.x * ps + spur.y * pc, 0, q);
    this.label(
      "Orion Spur",
      q[0] + 6,
      q[1] + 2,
      col + "0.85)",
      10.5,
      alpha * clamp((k - 0.001) / 0.002, 0, 1),
    );
    cam.project(0, 0, 0, q);
    const gb = clamp(k * 3000, 0, 1);
    this.label("Bulge and bar", q[0], q[1] - 18 - gb * 20, col + "0.85)", 11, alpha, "c");
    const L = 60000;
    cam.project(L * 0.7, -L * 0.7, 0, q);
    this.label("Thin and thick disc", q[0], q[1], col + "0.6)", 10.5, alpha * 0.8, "c");
    cam.project(0, 78000, 40000, q);
    this.label("Stellar halo", q[0], q[1], col + "0.6)", 10.5, alpha * 0.8, "c");
    if (this.layers.dm) {
      cam.project(0, -120000, 0, q);
      this.label(
        "Dark matter halo (illustrative)",
        q[0],
        q[1],
        "rgba(190,150,255,0.9)",
        11,
        alpha,
        "c",
      );
    }
  }

  // ---------------------------------------------------------------- queries
  viewInfo(): { cx: number; cy: number; k: number } {
    return { cx: this.cam.cx, cy: this.cam.cy, k: this.cam.k };
  }
}
export { DISC_RADIUS };
