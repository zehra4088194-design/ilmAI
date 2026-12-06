import { useEffect, useRef, useState, type ReactNode } from "react";
import { ModulesDock } from "@/components/modules/modules-dock";
import { Hand, Orbit, Pause, Play, RotateCcw, Trash2, Volume2, VolumeX, X } from "lucide-react";
import {
  GROUPS,
  MAX_BODIES,
  flingVelocity,
  presetById,
  presetRadius,
  radiusForMass,
  type PresetGroup,
  type PresetId,
} from "@/lib/sim/constants";
import {
  drawScene,
  makeDust,
  type AimDraw,
  type Camera,
  type Dust,
  type Fx,
  type Ring,
  type Shell,
  type Spark,
} from "@/lib/sim/draw";
import { bodyInfo, type BodyInfo } from "@/lib/sim/stars";
import { Engine, orbitGuide, type SimEvent } from "@/lib/sim/engine";
import { addRipple, stepFabric } from "@/lib/sim/fabric";
import { evaluate, freshMission, type MissionState } from "@/lib/sim/levels";
import { SANDBOX_LEVELS as LEVELS, customSpawn, noteSpawn, sandboxPresets } from "@/modules/sandbox";

const MISSIONS_KEY = "apsis-missions-v1";

const STORAGE_KEY = "apsis-settings-v1";

/** Stellar time-lapse steps in Myr per simulated second. 0 freezes ages. */
const EPOCH_STEPS = [0, 0.1, 0.3, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000, 100000];

function formatEpoch(value: number) {
  if (value <= 0) return "Off";
  if (value >= 1000) return `${value / 1000} Gyr/s`;
  return `${value} Myr/s`;
}

type AimState = {
  pointerId: number;
  originX: number;
  originY: number;
  currX: number;
  currY: number;
  bodyId: number | null;
  moved: boolean;
  radius: number;
  color: string;
  mass: number;
};

type Ui = {
  preset: PresetId;
  timeScale: number;
  trails: boolean;
  paused: boolean;
  soundOn: boolean;
  panMode: boolean;
  motion: boolean;
  epoch: number;
};

declare global {
  interface Window {
    __apsisSandboxActive?: boolean;
    __apsisSandbox?: { readonly active: boolean; readonly frames: number; readonly time: number };
    __apsis?: {
      count: () => number;
      snapshot: () => Array<{ x: number; y: number; vx: number; vy: number; mass: number }>;
      engine: Engine;
      toScreen: (x: number, y: number) => { x: number; y: number };
      select: (id: number | null) => void;
      setEpoch: (value: number) => void;
    };
  }
}

function formatScale(value: number) {
  const rounded = Math.round(value * 4) / 4;
  if (Number.isInteger(rounded)) return `${rounded.toFixed(0)}×`;
  const text = rounded.toFixed(2).replace(/0$/, "");
  return `${text}×`;
}

function isPreset(value: unknown): value is PresetId {
  return sandboxPresets().some((preset) => preset.id === value);
}

export function ApsisSim() {
  const engineRef = useRef<Engine | null>(null);
  if (engineRef.current === null) {
    const engine = new Engine();
    engine.seed();
    engineRef.current = engine;
  }

  const [count, setCount] = useState(() => engineRef.current?.bodies.length ?? 0);
  const [preset, setPreset] = useState<PresetId>("world");
  const [group, setGroup] = useState<PresetGroup>("planets");
  const [epochIdx, setEpochIdx] = useState(0);
  const [info, setInfo] = useState<BodyInfo | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dockH, setDockH] = useState(220);
  const [timeScale, setTimeScale] = useState(1);
  const [trails, setTrails] = useState(true);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [panMode, setPanMode] = useState(false);
  const [full, setFull] = useState(false);
  const [mission, setMission] = useState<number | null>(null);
  const [missionView, setMissionView] = useState({ progress: 0, done: false });
  const [completed, setCompleted] = useState<string[]>([]);
  const missionRef = useRef<{ index: number | null; state: MissionState }>({ index: null, state: freshMission() });

  const ui = useRef<Ui>({
    preset,
    timeScale,
    trails,
    paused,
    soundOn,
    panMode,
    motion: true,
    epoch: 0,
  });
  ui.current.epoch = EPOCH_STEPS[epochIdx] ?? 0;
  const selectedRef = useRef<number | null>(null);
  const selectRef = useRef<(id: number | null) => void>(() => {});
  const clearFxRef = useRef<() => void>(() => {});
  ui.current.preset = preset;
  ui.current.timeScale = timeScale;
  ui.current.trails = trails;
  ui.current.paused = paused;
  ui.current.soundOn = soundOn;
  ui.current.panMode = panMode;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const fitRef = useRef<() => void>(() => {});
  const audioRef = useRef<Chime | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as {
        preset?: unknown;
        timeScale?: unknown;
        trails?: unknown;
        sound?: unknown;
      };
      if (isPreset(data.preset)) {
        ui.current.preset = data.preset;
        setPreset(data.preset);
        setGroup(presetById(data.preset).group);
      }
      if (typeof data.timeScale === "number" && data.timeScale >= 0.25 && data.timeScale <= 6) {
        ui.current.timeScale = data.timeScale;
        setTimeScale(data.timeScale);
      }
      if (typeof data.trails === "boolean") {
        ui.current.trails = data.trails;
        setTrails(data.trails);
      }
      if (typeof data.sound === "boolean") {
        ui.current.soundOn = data.sound;
        setSoundOn(data.sound);
      }
    } catch {
      /* ignore broken local settings */
    }
  }, []);

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(MISSIONS_KEY) ?? "[]");
      if (Array.isArray(raw)) setCompleted(raw.filter((x): x is string => typeof x === "string"));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ preset, timeScale, trails, sound: soundOn }),
      );
    } catch {
      /* private mode */
    }
  }, [preset, timeScale, trails, soundOn]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      ui.current.motion = !media.matches;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const engine = engineRef.current;
    const shell = canvas?.parentElement;
    if (!canvas || !engine || !shell) return;
    // The zoom world is the initial screen. The dock sets this before dispatching
    // apsis:sandbox-visibility, so mount/effect order cannot lose the first value.
    let active = window.__apsisSandboxActive === true;
    let frames = 0;
    const isActive = () => active && !document.hidden && document.documentElement.dataset.apsisClassroom !== "true";

    const cam: Camera & { userMoved: boolean } = { x: 0, y: 0, zoom: 1, userMoved: false };
    const sparks: Spark[] = [];
    const rings: Ring[] = [];
    const shells: Shell[] = [];
    const fx: Fx = { belts: engine.belts, shells, selectedId: null, flash: 0 };
    let noticeTimer: ReturnType<typeof setTimeout> | undefined;
    let infoKey = "";
    const say = (text: string) => {
      setNotice(text);
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => setNotice(null), 4600);
    };
    const select = (id: number | null) => {
      selectedRef.current = id;
      fx.selectedId = id;
      const body = id == null ? null : engine.bodies.find((b) => b.id === id);
      if (!body) {
        selectedRef.current = null;
        fx.selectedId = null;
        infoKey = "";
        setInfo(null);
        return;
      }
      const data = bodyInfo(body, engine.bodies);
      infoKey = JSON.stringify(data);
      setInfo(data);
      if (size.w < 640) {
        // Keep the tapped body clear of the info card on phones.
        const top = headerRef.current?.offsetHeight ?? 0;
        const cardTop = size.h - (footerRef.current?.offsetHeight ?? 0) - 8 - 250;
        const ty = Math.max(top + 36, (top + cardTop) / 2);
        cam.x = body.x - (size.w / 2 - size.w / 2) / cam.zoom;
        cam.y = body.y - (ty - size.h / 2) / cam.zoom;
        cam.userMoved = true;
      }
    };
    selectRef.current = select;
    clearFxRef.current = () => {
      shells.length = 0;
      sparks.length = 0;
      rings.length = 0;
      fx.flash = 0;
    };
    const dust: Dust[] = makeDust();
    const pointers = new Map<number, { x: number; y: number }>();
    let aim: AimState | null = null;
    let pinch: { dist: number; midX: number; midY: number } | null = null;
    let pan: { id: number; x: number; y: number } | null = null;
    let right: { id: number; x: number; y: number; moved: boolean } | null = null;
    const size = { w: 0, h: 0, dpr: 1 };
    let simTime = 0;
    const chime = new Chime();
    audioRef.current = chime;

    const syncCount = () => {
      const next = engine.bodies.length;
      setCount(next);
      setFull(next >= MAX_BODIES);
    };
    syncCount();

    const screenToWorld = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - rect.width / 2) / cam.zoom + cam.x,
        y: (sy - rect.height / 2) / cam.zoom + cam.y,
      };
    };

    const zoomAt = (clientX: number, clientY: number, factor: number) => {
      const rect = canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const worldX = (sx - rect.width / 2) / cam.zoom + cam.x;
      const worldY = (sy - rect.height / 2) / cam.zoom + cam.y;
      cam.zoom = Math.min(2.8, Math.max(0.28, cam.zoom * factor));
      cam.x = worldX - (sx - rect.width / 2) / cam.zoom;
      cam.y = worldY - (sy - rect.height / 2) / cam.zoom;
      cam.userMoved = true;
    };

    const fit = () => {
      const headerH = headerRef.current?.offsetHeight ?? 0;
      const footerH = footerRef.current?.offsetHeight ?? 0;
      const usableH = Math.max(140, size.h - footerH - headerH - 12);
      const usableW = Math.max(140, size.w - 28);
      cam.zoom = Math.min(1.25, Math.max(0.32, Math.min(usableW, usableH) / 760));
      const usableCenterY = headerH + 8 + usableH / 2;
      cam.y = (size.h / 2 - usableCenterY) / cam.zoom;
      cam.x = 0;
      cam.userMoved = false;
    };
    fitRef.current = () => {
      if (size.w > 0) fit();
    };

    const resize = () => {
      const w = shell.clientWidth;
      const h = shell.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.w = w;
      size.h = h;
      size.dpr = dpr;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      if (!cam.userMoved) fit();
    };

    const cancelAim = () => {
      if (aim?.bodyId != null) engine.endHold(false, 0, 0);
      aim = null;
    };
    const releasePointers = () => {
      cancelAim();
      pointers.clear();
      pinch = null; pan = null; right = null;
    };

    const finishAim = () => {
      if (!aim) return;
      const current = aim;
      aim = null;
      const dx = current.currX - current.originX;
      const dy = current.currY - current.originY;
      const flung = flingVelocity(dx, dy, cam.zoom);
      const moved = current.moved && flung.speed > 6;
      if (current.bodyId != null) {
        engine.endHold(moved, flung.vx, flung.vy);
        if (moved && ui.current.soundOn) chime.launch(current.mass);
        if (!moved) select(current.bodyId);
        return;
      }
      const chosen = presetById(ui.current.preset);
      if (chosen.belt) {
        const result = engine.spawnBelt(chosen.belt, current.originX, current.originY);
        if (result === "no-star") say("Belts orbit a star. Place a star first.");
        else if (result === "full") say("Three belts is the limit. Clear one by pressing Seed or Clear.");
        else {
          noteSpawn(chosen.id);
          if (ui.current.soundOn) chime.launch(40);
        }
        return;
      }
      if (chosen.system) {
        const made = engine.spawnSystem(chosen.system, current.originX, current.originY, moved ? flung.vx : 0, moved ? flung.vy : 0);
        if (!made) {
          setFull(true);
          say("Not enough room for that system. Clear some bodies.");
          return;
        }
        syncCount();
        noteSpawn(chosen.id);
        if (ui.current.soundOn) chime.launch(chosen.mass);
        return;
      }
      const custom = customSpawn(chosen.id, engine, current.originX, current.originY, moved ? flung.vx : 0, moved ? flung.vy : 0);
      if (custom) {
        if (custom.length === 0) {
          setFull(true);
          say("Not enough room for that. Clear some bodies.");
          return;
        }
        syncCount();
        noteSpawn(chosen.id);
        if (ui.current.soundOn) chime.launch(chosen.mass);
        return;
      }
      const body = engine.spawn({
        x: current.originX,
        y: current.originY,
        vx: moved ? flung.vx : 0,
        vy: moved ? flung.vy : 0,
        mass: chosen.mass,
        color: chosen.color ?? engine.nextColor(chosen.kind),
        kind: chosen.kind,
        form: chosen.form,
        cls: chosen.cls,
        planet: chosen.planet,
      });
      if (!body) {
        setFull(true);
        return;
      }
      syncCount();
      noteSpawn(chosen.id);
      if (ui.current.soundOn) chime.launch(body.mass);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (!isActive()) return;
      if (event.button === 2) {
        right = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
        return;
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size >= 2) {
        cancelAim();
        pan = null;
        pinch = metrics(pointers);
        return;
      }
      if (event.button === 1 || (event.button === 0 && ui.current.panMode)) {
        pan = { id: event.pointerId, x: event.clientX, y: event.clientY };
        cam.userMoved = true;
        return;
      }
      if (event.button !== 0) return;
      canvas.focus({ preventScroll: true });
      if (ui.current.soundOn) chime.ensure();
      const world = screenToWorld(event.clientX, event.clientY);
      const hit = engine.pick(world.x, world.y, cam.zoom);
      if (hit) {
        engine.beginHold(hit.id);
        aim = {
          pointerId: event.pointerId,
          originX: hit.x,
          originY: hit.y,
          currX: world.x,
          currY: world.y,
          bodyId: hit.id,
          moved: false,
          radius: hit.radius,
          color: hit.color,
          mass: hit.mass,
        };
        return;
      }
      const chosen = presetById(ui.current.preset);
      aim = {
        pointerId: event.pointerId,
        originX: world.x,
        originY: world.y,
        currX: world.x,
        currY: world.y,
        bodyId: null,
        moved: false,
        radius: presetRadius(chosen),
        color: chosen.color ?? engine.peekColor(chosen.kind),
        mass: chosen.mass,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!isActive()) return;
      const tracked = pointers.get(event.pointerId);
      if (tracked) {
        tracked.x = event.clientX;
        tracked.y = event.clientY;
      }
      if (pointers.size >= 2 && pinch) {
        const next = metrics(pointers);
        const rect = canvas.getBoundingClientRect();
        const sx = pinch.midX - rect.left;
        const sy = pinch.midY - rect.top;
        const worldX = (sx - rect.width / 2) / cam.zoom + cam.x;
        const worldY = (sy - rect.height / 2) / cam.zoom + cam.y;
        cam.zoom = Math.min(2.8, Math.max(0.28, cam.zoom * (next.dist / pinch.dist)));
        const nsx = next.midX - rect.left;
        const nsy = next.midY - rect.top;
        cam.x = worldX - (nsx - rect.width / 2) / cam.zoom;
        cam.y = worldY - (nsy - rect.height / 2) / cam.zoom;
        cam.userMoved = true;
        pinch = next;
        return;
      }
      if (right && right.id === event.pointerId) {
        if (!right.moved && Math.hypot(event.clientX - right.x, event.clientY - right.y) > 8) {
          right.moved = true;
          pan = { id: event.pointerId, x: event.clientX, y: event.clientY };
          cam.userMoved = true;
        }
      }
      if (pan && pan.id === event.pointerId) {
        cam.x -= (event.clientX - pan.x) / cam.zoom;
        cam.y -= (event.clientY - pan.y) / cam.zoom;
        pan.x = event.clientX;
        pan.y = event.clientY;
        cam.userMoved = true;
        return;
      }
      if (!aim || aim.pointerId !== event.pointerId) return;
      const world = screenToWorld(event.clientX, event.clientY);
      aim.currX = world.x;
      aim.currY = world.y;
      const screenDist = Math.hypot(world.x - aim.originX, world.y - aim.originY) * cam.zoom;
      aim.moved = screenDist > 10;
      if (aim.bodyId == null) {
        const chosen = presetById(ui.current.preset);
        aim.mass = chosen.mass;
        aim.radius = presetRadius(chosen);
        aim.color = chosen.color ?? engine.peekColor(chosen.kind);
      }
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!isActive()) return;
      pointers.delete(event.pointerId);
      if (pointers.size < 2) pinch = null;
      if (event.type === "pointercancel") {
        if (aim?.pointerId === event.pointerId) cancelAim();
        if (right?.id === event.pointerId) right = null;
        if (pan?.id === event.pointerId) pan = null;
        return;
      }
      if (right?.id === event.pointerId) {
        const wasMove = right.moved;
        right = null;
        if (pan?.id === event.pointerId) pan = null;
        if (!wasMove) {
          const world = screenToWorld(event.clientX, event.clientY);
          const hit = engine.pick(world.x, world.y, cam.zoom);
          if (hit) {
            if (aim?.bodyId === hit.id) aim = null;
            engine.remove(hit.id);
            syncCount();
          }
        }
        return;
      }
      if (pan?.id === event.pointerId) pan = null;
      if (aim?.pointerId === event.pointerId) finishAim();
    };

    const onWheel = (event: WheelEvent) => {
      if (!isActive()) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.h : 1;
      const factor = Math.exp(-event.deltaY * unit * 0.0012);
      zoomAt(event.clientX, event.clientY, factor);
    };

    const onKey = (event: KeyboardEvent) => {
      if (!isActive()) return;
      if ((event.target as HTMLElement)?.closest("input, select, textarea, [contenteditable=true]")) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape") {
        cancelAim();
        select(null);
        return;
      }
      if (event.code === "Space") {
        if (event.repeat || event.target instanceof HTMLButtonElement) return;
        event.preventDefault();
        setPaused((value) => {
          ui.current.paused = !value;
          return !value;
        });
        return;
      }
      const index = ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"].indexOf(event.code);
      if (index >= 0) {
        const id = sandboxPresets()[index]!.id;
        ui.current.preset = id;
        setPreset(id);
        setGroup(presetById(id).group);
      } else if (event.key === "[") {
        setTimeScale((value) => {
          const next = Math.max(0.25, Math.round((value - 0.25) * 4) / 4);
          ui.current.timeScale = next;
          return next;
        });
      } else if (event.key === "]") {
        setTimeScale((value) => {
          const next = Math.min(6, Math.round((value + 0.25) * 4) / 4);
          ui.current.timeScale = next;
          return next;
        });
      } else if (event.key === "," || event.key === ".") {
        setEpochIdx((value) => {
          const next = Math.min(EPOCH_STEPS.length - 1, Math.max(0, value + (event.key === "." ? 1 : -1)));
          ui.current.epoch = EPOCH_STEPS[next] ?? 0;
          return next;
        });
      } else if (event.key === "t" || event.key === "T") {
        setTrails((value) => {
          ui.current.trails = !value;
          return !value;
        });
      }
    };

    const onContext = (event: Event) => event.preventDefault();

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("contextmenu", onContext);
    window.addEventListener("keydown", onKey);
    window.addEventListener("blur", releasePointers);

    const observer = new ResizeObserver(() => resize());
    observer.observe(shell);
    if (footerRef.current) observer.observe(footerRef.current);
    const dockObserver = new ResizeObserver(() => setDockH(footerRef.current?.offsetHeight ?? 220));
    if (footerRef.current) dockObserver.observe(footerRef.current);
    resize();

    const bridge = {
      count: () => engine.bodies.length,
      snapshot: () =>
        engine.bodies.map((body) => ({
          x: body.x,
          y: body.y,
          vx: body.vx,
          vy: body.vy,
          mass: body.mass,
        })),
      engine,
      toScreen: (x: number, y: number) => {
        const rect = canvas.getBoundingClientRect();
        return { x: rect.left + (x - cam.x) * cam.zoom + rect.width / 2, y: rect.top + (y - cam.y) * cam.zoom + rect.height / 2 };
      },
      select,
      setEpoch: (value: number) => {
        const idx = Math.max(0, EPOCH_STEPS.indexOf(value));
        ui.current.epoch = EPOCH_STEPS[idx] ?? 0;
        setEpochIdx(idx);
      },
    };
    window.__apsis = bridge;

    let raf = 0;
    let last = performance.now();
    let countClock = 0;
    const loop = (now: number) => {
      raf = 0;
      if (!isActive()) return;
      frames++;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      simTime += dt;
      stepFabric(dt);
      countClock += dt;
      const scale = ui.current.paused ? 0 : ui.current.timeScale;
      const events = engine.frame(dt, scale, ui.current.epoch);
      if (events.length > 0) absorbEvents(events, sparks, rings, shells, fx, chime, ui.current.soundOn, say);
      const m = missionRef.current;
      if (m.index !== null && !m.state.done && scale > 0) {
        evaluate(engine, LEVELS[m.index]!, m.state, dt * scale);
        if (m.state.done) {
          if (ui.current.soundOn) chime.launch(2600);
          const id = LEVELS[m.index]!.id;
          setMissionView({ progress: 1, done: true });
          setCompleted((prev) => {
            const next = prev.includes(id) ? prev : [...prev, id];
            try {
              localStorage.setItem(MISSIONS_KEY, JSON.stringify(next));
            } catch {
              /* private mode */
            }
            return next;
          });
        }
      }
      tickJuice(sparks, rings, dt);
      for (const shell of shells) shell.t += dt;
      for (let i = shells.length - 1; i >= 0; i--) if (shells[i]!.t >= shells[i]!.life) shells.splice(i, 1);
      fx.flash *= Math.exp(-2.2 * dt);
      fx.belts = engine.belts;
      if (countClock > 0.25) {
        countClock = 0;
        syncCount();
        if (selectedRef.current != null) {
          const sel = engine.bodies.find((b) => b.id === selectedRef.current);
          if (!sel) select(null);
          else {
            const data = bodyInfo(sel, engine.bodies);
            const key = JSON.stringify(data);
            if (key !== infoKey) {
              infoKey = key;
              setInfo(data);
            }
          }
        }
        if (m.index !== null && !m.state.done) setMissionView({ progress: m.state.progress, done: false });
      }
      const ctx = canvas.getContext("2d");
      if (ctx && size.w > 0) {
        let aimDraw: AimDraw | null = null;
        if (aim) {
          const flung = flingVelocity(aim.currX - aim.originX, aim.currY - aim.originY, cam.zoom);
          const guide = aim.moved
            ? orbitGuide(aim.originX, aim.originY, flung.vx, flung.vy, aim.mass, engine.bodies, aim.bodyId)
            : null;
          aimDraw = {
            originX: aim.originX,
            originY: aim.originY,
            currX: aim.currX,
            currY: aim.currY,
            radius: aim.radius,
            color: aim.color,
            guide,
          };
        }
        drawScene(
          ctx,
          size.w,
          size.h,
          size.dpr,
          cam,
          engine.bodies,
          engine.alpha,
          ui.current.trails,
          ui.current.motion,
          simTime,
          ui.current.motion ? engine.trauma : 0,
          dust,
          sparks,
          rings,
          aimDraw,
          fx,
        );
      }
      raf = requestAnimationFrame(loop);
    };
    const syncActivity = () => {
      if (!isActive()) {
        cancelAnimationFrame(raf);
        raf = 0;
        releasePointers();
      } else if (!raf) {
        // Keep camera, bodies, missions, and the user's Pause setting. Time spent
        // behind another scene must not advance the simulation on return.
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };
    const onSandboxVisibility = (event: Event) => {
      active = (event as CustomEvent<{ active: boolean }>).detail?.active === true;
      syncActivity();
    };
    const sandboxDebug = {
      get active() { return isActive(); },
      get frames() { return frames; },
      get time() { return simTime; },
    };
    window.__apsisSandbox = sandboxDebug;
    window.addEventListener("apsis:sandbox-visibility", onSandboxVisibility);
    document.addEventListener("visibilitychange", syncActivity);
    window.addEventListener("apsis:classroom-visibility", syncActivity);
    syncActivity();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      dockObserver.disconnect();
      clearTimeout(noticeTimer);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", releasePointers);
      window.removeEventListener("apsis:sandbox-visibility", onSandboxVisibility);
      document.removeEventListener("visibilitychange", syncActivity);
      window.removeEventListener("apsis:classroom-visibility", syncActivity);
      if (window.__apsisSandbox === sandboxDebug) delete window.__apsisSandbox;
      if (window.__apsis === bridge) delete window.__apsis;
      chime.close();
    };
  }, []);

  const reseed = () => {
    engineRef.current?.seed();
    selectRef.current(null);
    clearFxRef.current();
    fitRef.current();
    setFull(false);
    setCount(engineRef.current?.bodies.length ?? 0);
  };

  const startMission = (index: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.clear();
    LEVELS[index]!.setup(engine);
    missionRef.current = { index, state: freshMission() };
    const startEpoch = Math.max(0, EPOCH_STEPS.indexOf(LEVELS[index]!.epoch ?? 0));
    ui.current.epoch = EPOCH_STEPS[startEpoch] ?? 0;
    setEpochIdx(startEpoch);
    selectRef.current(null);
    clearFxRef.current();
    setMission(index);
    setMissionView({ progress: 0, done: false });
    fitRef.current();
    setFull(false);
    setCount(engine.bodies.length);
  };

  const exitMission = () => {
    missionRef.current = { index: null, state: freshMission() };
    setMission(null);
    reseed();
  };

  const clearField = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.clear();
    selectRef.current(null);
    clearFxRef.current();
    fitRef.current();
    setFull(false);
    setCount(0);
  };

  return (
    <div className="fixed inset-0 overflow-hidden bg-bg text-fg">
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none outline-none"
        aria-label="Gravity field. Drag to fling a world."
        role="application"
      />
      <header ref={headerRef} className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3 md:p-4">
        <div className="inline-flex max-w-full min-w-0 flex-col rounded-2xl border border-border bg-surface/90 px-4 py-3 backdrop-blur-md">
          <div className="flex items-baseline gap-2">
            <h1 className="font-display text-xl font-semibold tracking-tight text-fg md:text-2xl">Apsis</h1>
            {paused ? <span className="text-sm font-medium text-primary">Paused</span> : null}
          </div>
          <p className={`text-sm ${notice ? "font-medium text-primary" : "text-muted"}`} aria-live="polite">
            {notice ??
              (full
                ? "Field is full. Clear some worlds, or let them merge."
                : `${count} ${count === 1 ? "body" : "bodies"} in the field`)}
          </p>
          <div className="pointer-events-auto mt-2 flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto border-t border-border pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {mission === null ? (
              <>
                <span className="shrink-0 text-xs uppercase tracking-wider text-muted">Missions</span>
                {LEVELS.map((level, i) => (
                  <button
                    key={level.id}
                    type="button"
                    title={level.brief}
                    onClick={() => startMission(i)}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40"
                  >
                    {completed.includes(level.id) ? "✓" : i + 1} {level.title}
                  </button>
                ))}
              </>
            ) : (
              <div className="flex w-full min-w-0 max-w-md flex-col gap-1.5">
                <p className="text-sm font-medium text-primary">
                  {mission + 1}. {LEVELS[mission]!.title}
                </p>
                <p className="text-sm text-muted">
                  {missionView.done ? "Mission complete!" : LEVELS[mission]!.brief}
                </p>
                <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full bg-primary transition-[width]" style={{ width: `${missionView.progress * 100}%` }} />
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => startMission(mission)} className="min-h-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm">
                    Retry
                  </button>
                  {missionView.done && mission + 1 < LEVELS.length ? (
                    <button type="button" onClick={() => startMission(mission + 1)} className="min-h-11 rounded-lg border border-primary bg-primary px-2.5 text-sm text-primary-fg">
                      Next mission
                    </button>
                  ) : null}
                  <button type="button" onClick={exitMission} className="min-h-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm">
                    Sandbox
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
      {info ? (
        <aside
          className="pointer-events-auto absolute right-3 z-20 w-[min(19rem,calc(100vw-1.5rem))] rounded-2xl border border-border bg-surface/95 p-3 shadow-xl backdrop-blur-md"
          style={{ bottom: dockH + 8 }}
          aria-label="Body details"
        >
          <div className="flex items-start gap-2">
            <span className="mt-1.5 size-3 shrink-0 rounded-full border border-fg/30" style={{ backgroundColor: info.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-semibold leading-tight text-fg">{info.title}</h2>
              <p className="text-xs uppercase tracking-wider text-muted">{info.type}</p>
            </div>
            <button
              type="button"
              aria-label="Close details"
              onClick={() => selectRef.current(null)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:text-fg"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            {info.rows.map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="text-muted">{label}</dt>
                <dd className="text-fg">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 border-t border-border pt-2 text-sm text-fg">
            <span className="text-muted">Fate: </span>
            {info.fate}
          </p>
        </aside>
      ) : null}
      <footer ref={footerRef} className="dock-safe absolute inset-x-0 bottom-0 z-10 px-3 pt-2 md:px-4">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 rounded-2xl border border-border bg-surface/90 p-3 shadow-xl backdrop-blur-md">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-col gap-2 lg:flex-1">
              <div className="chip-row" role="tablist" aria-label="Preset group">
                {GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={group === g.id}
                    onClick={() => setGroup(g.id)}
                    className={`min-h-11 shrink-0 rounded-lg px-3 text-sm font-medium transition-colors ${
                      group === g.id ? "bg-surface-2 text-primary" : "text-muted hover:text-fg"
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <div className="chip-row" role="group" aria-label="Preset">
                {sandboxPresets().filter((item) => item.group === group).map((item) => {
                  const selected = item.id === preset;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      title={item.hint}
                      onClick={() => {
                        ui.current.preset = item.id;
                        setPreset(item.id);
                      }}
                      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
                        selected
                          ? "border-primary bg-primary text-primary-fg"
                          : "border-border bg-surface-2 text-fg hover:border-primary/40"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: item.swatch }}
                        className={`size-2.5 rounded-full border border-fg/30 ${selected ? "ring-1 ring-primary-fg/40" : ""}`}
                        aria-hidden
                      />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5 lg:w-80 lg:flex-none">
              <label className="flex min-h-11 min-w-0 items-center gap-3">
                <span className="w-12 text-sm text-muted">Time</span>
                <input
                  type="range"
                  min={0.25}
                  max={6}
                  step={0.25}
                  value={timeScale}
                  aria-label="Time scale"
                  className="min-h-11 w-full min-w-24"
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    ui.current.timeScale = next;
                    setTimeScale(next);
                  }}
                />
                <span className="w-24 whitespace-nowrap text-right text-sm font-medium tabular-nums text-fg">{formatScale(timeScale)}</span>
              </label>
              <label className="flex min-h-11 min-w-0 items-center gap-3" title="Stellar time-lapse: how many million years pass per second. Stars age, swell and die. , and . keys step it.">
                <span className="w-12 text-sm text-muted">Epoch</span>
                <input
                  type="range"
                  min={0}
                  max={EPOCH_STEPS.length - 1}
                  step={1}
                  value={epochIdx}
                  aria-label="Epoch time-lapse"
                  className="min-h-11 w-full min-w-24"
                  onChange={(event) => {
                    const next = Number(event.target.value);
                    ui.current.epoch = EPOCH_STEPS[next] ?? 0;
                    setEpochIdx(next);
                  }}
                />
                <span className="w-24 whitespace-nowrap text-right text-sm font-medium tabular-nums text-fg">{formatEpoch(EPOCH_STEPS[epochIdx] ?? 0)}</span>
              </label>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ToolButton
              pressed={trails}
              title="Trails (T)"
              onClick={() => {
                ui.current.trails = !trails;
                setTrails(!trails);
              }}
            >
              <Orbit className="size-4" aria-hidden />
              <span className="hidden sm:inline">Trails</span>
            </ToolButton>
            <ToolButton
              pressed={paused}
              title={paused ? "Play (Space)" : "Pause (Space)"}
              onClick={() => {
                ui.current.paused = !paused;
                setPaused(!paused);
              }}
            >
              {paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
              <span className="hidden sm:inline">{paused ? "Play" : "Pause"}</span>
            </ToolButton>
            <ToolButton
              pressed={panMode}
              title="Pan instead of flinging"
              onClick={() => {
                ui.current.panMode = !panMode;
                setPanMode(!panMode);
              }}
            >
              <Hand className="size-4" aria-hidden />
              <span className="hidden sm:inline">Pan</span>
            </ToolButton>
            <ToolButton title="Restore the sample system" onClick={reseed}>
              <RotateCcw className="size-4" aria-hidden />
              <span className="hidden sm:inline">Seed</span>
            </ToolButton>
            <ToolButton title="Remove every body" onClick={clearField}>
              <Trash2 className="size-4" aria-hidden />
              <span className="hidden sm:inline">Clear</span>
            </ToolButton>
            <button
              type="button"
              title={soundOn ? "Mute" : "Unmute"}
              aria-label={soundOn ? "Mute" : "Unmute"}
              aria-pressed={soundOn}
              onClick={() => {
                const next = !soundOn;
                ui.current.soundOn = next;
                setSoundOn(next);
                if (audioRef.current) audioRef.current.muted = !next;
                if (next) audioRef.current?.ensure();
              }}
              className="inline-flex size-11 items-center justify-center rounded-xl border border-border bg-surface-2 text-fg transition-colors hover:border-primary/40"
            >
              {soundOn ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
            </button>
            <p className="hidden min-w-0 flex-1 text-sm text-muted sm:block sm:text-right">
              {presetById(preset).hint}. Drag to fling, tap a body for info, pinch to zoom, right-click removes.
            </p>
          </div>
        </div>
      </footer>
      <ModulesDock />
    </div>
  );
}

function ToolButton({
  children,
  onClick,
  title,
  pressed,
}: {
  children: ReactNode;
  onClick: () => void;
  title: string;
  pressed?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title.replace(/ \(.*\)$/, "")}
      aria-pressed={pressed}
      onClick={onClick}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition-colors ${
        pressed
          ? "border-primary bg-primary text-primary-fg"
          : "border-border bg-surface-2 text-fg hover:border-primary/40"
      }`}
    >
      {children}
    </button>
  );
}

function metrics(pointers: Map<number, { x: number; y: number }>) {
  const pts = [...pointers.values()];
  const a = pts[0]!;
  const b = pts[1] ?? a;
  return {
    dist: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)),
    midX: (a.x + b.x) / 2,
    midY: (a.y + b.y) / 2,
  };
}

function burst(sparks: Spark[], x: number, y: number, color: string, count: number, speedMax: number, lifeMax: number) {
  for (let i = 0; i < count; i++) {
    if (sparks.length > 260) sparks.shift();
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * speedMax;
    const life = 0.3 + Math.random() * lifeMax;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      max: life,
      color,
      r: 1.1 + Math.random() * 1.8,
    });
  }
}

function absorbEvents(
  events: SimEvent[],
  sparks: Spark[],
  rings: Ring[],
  shells: Shell[],
  fx: Fx,
  chime: Chime,
  soundOn: boolean,
  say: (text: string) => void,
) {
  let biggest: Extract<SimEvent, { type: "merge" }> | null = null;
  for (const event of events) {
    if (event.type === "supernova") {
      shells.push({ kind: "shock", x: event.x, y: event.y, t: 0, life: 2.8, color: event.color, radius: 700, seed: Math.random() });
      shells.push({ kind: "nebula", x: event.x, y: event.y, t: 0, life: 14, color: "#ff9a55", radius: 360, seed: Math.random() });
      fx.flash = 1;
      addRipple(event.x, event.y, 400000);
      burst(sparks, event.x, event.y, "#fff1d6", 70, 360, 0.9);
      if (soundOn) chime.merge(500000);
      say(event.remnant === "hole" ? "Supernova! The core collapses into a black hole." : "Supernova! A neutron star is left behind.");
      continue;
    }
    if (event.type === "nova") {
      shells.push({ kind: "nebula", x: event.x, y: event.y, t: 0, life: 18, color: "#7fe3d0", radius: 280, seed: Math.random() });
      burst(sparks, event.x, event.y, "#bfeee6", 22, 90, 0.8);
      if (soundOn) chime.launch(90);
      say("Planetary nebula. The core cools into a white dwarf.");
      continue;
    }
    if (event.type === "stage") {
      say(event.form === "supergiant" ? "A red supergiant. Its end is near." : "A red giant. Inner worlds are in danger.");
      continue;
    }
    if (event.reduced > 50) addRipple(event.x, event.y, event.mass);
    if (!biggest || event.reduced > biggest.reduced) biggest = event;
    burst(sparks, event.x, event.y, event.color, Math.min(22, 7 + Math.floor(event.reduced / 70)), 120, 0.42);
    rings.push({
      x: event.x,
      y: event.y,
      life: 0.42,
      max: 0.42,
      color: event.color,
      radius: radiusForMass(event.mass) * 1.25,
    });
  }
  if (soundOn && biggest && biggest.reduced > 50) chime.merge(biggest.mass);
}

function tickJuice(sparks: Spark[], rings: Ring[], dt: number) {
  for (const spark of sparks) {
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.vx *= Math.exp(-1.4 * dt);
    spark.vy *= Math.exp(-1.4 * dt);
    spark.life -= dt;
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    if (sparks[i]!.life <= 0) sparks.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    rings[i]!.life -= dt;
    if (rings[i]!.life <= 0) rings.splice(i, 1);
  }
}

class Chime {
  muted = false;
  private ctx: AudioContext | null = null;

  ensure() {
    if (this.muted) return;
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  launch(mass: number) {
    this.ensure();
    const freq = Math.max(170, 660 - Math.log10(Math.max(mass, 10)) * 120);
    this.tone(freq, 0.1, "sine", 0.04, 60);
  }

  merge(mass: number) {
    this.ensure();
    const freq = Math.max(52, 220 - Math.log10(Math.max(mass, 10)) * 30);
    this.tone(freq, 0.24, "sine", 0.055, -Math.min(freq * 0.55, freq - 42));
    this.tone(Math.max(80, freq * 1.6), 0.09, "triangle", 0.022, -24);
  }

  close() {
    void this.ctx?.close();
    this.ctx = null;
  }

  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slide: number) {
    if (!this.ctx || this.muted) return;
    const start = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    const endFreq = Math.max(40, freq + slide);
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), start);
    osc.frequency.exponentialRampToValueAtTime(endFreq, start + dur);
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }
}
