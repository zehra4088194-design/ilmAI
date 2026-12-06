import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  GalaxyEngine,
  type Hud,
  type Layers,
  type MissionUpdate,
  type Tool,
} from "@/modules/galaxy/engine";
import { GALAXY_CODEX, codexById } from "@/modules/galaxy/codex";
import { MISSIONS, type MissionId } from "@/modules/galaxy/missions";
import { objectById } from "@/modules/galaxy/objects";
import { formatLength } from "@/modules/galaxy/camera";
import { GALACTIC_YEAR_MYR } from "@/modules/galaxy/constants";
import { report } from "@/modules/campaign/events";
import { RotationCurve } from "./rotation-curve";
import { observeSceneActivity } from "../scene-activity";

const btn =
  "min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40";
const btnOn =
  "min-h-11 min-w-11 rounded-lg border border-primary bg-primary px-2.5 text-sm font-medium text-primary-fg";
const KEY = "galaxy:missions-done";
const RATES: [string, number][] = [
  ["⏸", 0],
  ["5", 5],
  ["20", 20],
  ["60", 60],
];
const TOOLS: [Tool, string, string][] = [
  ["pan", "Explore", "Drag to pan, pinch or scroll to zoom, tap an object"],
  ["orbit", "Tilt", "Drag to rotate and tilt the disc; two fingers twist"],
  ["fling", "Fling", "Press on the disc, drag backwards, release to launch a cluster"],
  ["wave", "Wave", "Tap the disc to send a star-forming density wave"],
];

function loadDone(): MissionId[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? MISSIONS.filter((m) => parsed.includes(m.id)).map((m) => m.id) : [];
  } catch {
    return [];
  }
}

export default function GalaxyScene({ onExit }: { onExit: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GalaxyEngine | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [tool, setToolState] = useState<Tool>("pan");
  const [layers, setLayersState] = useState<Layers>({
    dm: false,
    labels: true,
    objects: true,
    dust: true,
    rings: false,
    clusters: true,
  });
  const [panel, setPanel] = useState(false);
  const [curve, setCurve] = useState(false);
  const [kind, setKind] = useState<"open" | "globular">("open");
  const [mission, setMission] = useState<MissionUpdate>({
    id: null,
    progress: 0,
    done: false,
    text: "",
  });
  const [done, setDone] = useState<MissionId[]>([]);
  const toastTimer = useRef<number>(0);

  useEffect(() => {
    const controls = controlsRef.current;
    const wrap = wrapRef.current;
    if (!controls || !wrap) return;
    const positionScale = () => wrap.style.setProperty("--galaxy-controls-height", `${controls.clientHeight}px`);
    const observer = new ResizeObserver(positionScale);
    observer.observe(controls);
    positionScale();
    return () => { observer.disconnect(); wrap.style.removeProperty("--galaxy-controls-height"); };
  }, []);

  const say = useCallback((m: string) => {
    setToast(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 7000);
  }, []);

  useEffect(() => {
    setDone(loadDone());
    const canvas = canvasRef.current!;
    const wrap = wrapRef.current!;
    const eng = new GalaxyEngine(canvas, {
      select: setSelected,
      toast: say,
      hud: setHud,
      mission: (m) => {
        setMission(m);
        if (m.done && m.id) {
          if (m.id === "galaxy:find-sun") report("find", { target: "sun" });
          setDone((d) => {
            if (d.includes(m.id!)) return d;
            const n = [...d, m.id!];
            try {
              localStorage.setItem(KEY, JSON.stringify(n));
            } catch {
              /* storage unavailable */
            }
            return n;
          });
        }
      },
    });
    engineRef.current = eng;
    if (canvas.closest("[data-apsis-world]")) eng.setRate(0);
    const fit = () => {
      eng.resize(wrap.clientWidth, wrap.clientHeight, window.devicePixelRatio || 1); // layout size (transform-proof)
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    const stopActivity = observeSceneActivity(canvas, (active) => active ? eng.start() : eng.pause());
    // Enter at the matching end of the camera range; further motion belongs to the user's gesture.
    const entry = window.__apsisEntry;
    const sun = objectById("galaxy:sun");
    if (entry?.id === "galaxy:milky-way" && entry.direction === "out" && sun) {
      const p = [0, 0, 0];
      eng.objPos(sun, p);
      eng.cam.cx = p[0];
      eng.cam.cy = p[1];
      eng.cam.k = (Math.min(eng.W, eng.H) * 0.92) / 60;
    } else if (entry?.id === "galaxy:milky-way" && entry.direction === "in") {
      eng.cam.k = (Math.min(eng.W, eng.H) * 0.92) / 300000;
    }
    // [merge:zoom-world] scroll zooms toward the cursor; past the wide limit the zoom world moves on to the Universe
    const gw = window as unknown as { __apsisScroll?: Record<string, (d: number, x: number, y: number) => boolean>; __galaxy?: GalaxyEngine };
    const scroll = (d: number, fx: number, fy: number) => {
      const f = Math.exp(-d * 1.09), k = eng.cam.k;
      const wide = (Math.min(eng.W, eng.H) * 0.92) / 300000; // ~300,000 ly across: well beyond the disc
      const near = (Math.min(eng.W, eng.H) * 0.92) / 60; // ~60 ly across: hand over to the Beyond-the-planets view
      if ((f < 1 && k <= wide * 1.001) || (f > 1 && k >= near * 0.999)) return false;
      eng.zoomAtPx(fx, fy, f < 1 ? Math.max(f, wide / k) : Math.min(f, near / k));
      return true;
    };
    (gw.__apsisScroll ??= {})["galaxy:milky-way"] = scroll;
    gw.__galaxy = eng;
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input, select, textarea, [contenteditable=true]") || e.ctrlKey || e.metaKey || e.altKey) return;
      if (canvas.closest("[data-apsis-paused=true]") || document.hidden) return;
      if (e.key === "Escape") eng.select(null);
      else if (e.key === "+" || e.key === "=") eng.zoomBy(1.4);
      else if (e.key === "-") eng.zoomBy(1 / 1.4);
    };
    window.addEventListener("keydown", key);
    return () => {
      stopActivity();
      if (gw.__apsisScroll?.["galaxy:milky-way"] === scroll) delete gw.__apsisScroll["galaxy:milky-way"];
      if (gw.__galaxy === eng) delete gw.__galaxy;
      window.removeEventListener("keydown", key);
      ro.disconnect();
      eng.dispose();
      window.clearTimeout(toastTimer.current);
      engineRef.current = null;
    };
  }, [say]);

  const eng = () => engineRef.current;
  const setTool = (t: Tool) => {
    setToolState(t);
    eng()?.setTool(t);
    const info = TOOLS.find((x) => x[0] === t);
    if (info) say(info[2]);
  };
  const setLayers = (p: Partial<Layers>) => {
    setLayersState((l) => ({ ...l, ...p }));
    eng()?.setLayers(p);
  };
  const entry = selected ? codexById(selected) : null;
  const obj = selected ? objectById(selected) : null;
  const activeMission = MISSIONS.find((m) => m.id === mission.id);
  const cardShown = !!entry || !!toast;
  const codexCount = useMemo(() => GALAXY_CODEX.length, []);
  const aim = hud?.aim;

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full overflow-hidden bg-black text-fg select-none"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full touch-none outline-none"
        aria-label="Interactive map of the Milky Way"
      />

      {/* top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-col gap-2 p-3">
        <div className="flex items-start gap-2">
          <button
            type="button"
            className={`${btn} pointer-events-auto bg-surface/90 backdrop-blur`}
            onClick={onExit}
            aria-label="Exit Milky Way"
          >
            ✕ Exit
          </button>
          <div className="pointer-events-none min-w-0 flex-1 rounded-xl border border-border bg-surface/80 px-3 py-1.5 backdrop-blur">
            <div className="font-display text-base font-semibold leading-tight">Milky Way</div>
            <div className="truncate text-xs text-muted">
              {hud
                ? `t = +${hud.t.toFixed(0)} Myr · ${(hud.t / GALACTIC_YEAR_MYR).toFixed(2)} galactic yr`
                : "…"}
              {hud && hud.rate > 0 ? ` · ${hud.rate} Myr/s` : hud ? " · paused" : ""}
            </div>
          </div>
          <button
            type="button"
            className={`${panel ? btnOn : btn} pointer-events-auto`}
            onClick={() => setPanel((v) => !v)}
            aria-expanded={panel}
          >
            Layers
          </button>
        </div>
        <div className="chip-row pointer-events-auto">
          <span className="shrink-0 self-center text-xs uppercase tracking-wider text-muted">
            Missions
          </span>
          {MISSIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`${mission.id === m.id ? btnOn : btn} inline-flex shrink-0 items-center gap-1 whitespace-nowrap`}
              onClick={() => eng()?.startMission(mission.id === m.id ? null : m.id)}
            >
              {done.includes(m.id) ? "✓ " : ""}
              {m.short}
            </button>
          ))}
        </div>
        {activeMission ? (
          <div className="pointer-events-auto w-full max-w-md rounded-xl border border-border bg-surface/90 p-3 backdrop-blur">
            <p className="text-sm font-medium text-primary">{activeMission.title}</p>
            <p className="text-sm text-muted">
              {mission.done ? activeMission.done : activeMission.goal}
            </p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full bg-primary transition-[width]"
                style={{ width: `${mission.progress * 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs text-muted">{mission.text}</p>
            <div className="mt-2 flex gap-2">
              {!mission.done ? (
                <button type="button" className={btn} onClick={() => eng()?.missionHint()}>
                  Hint
                </button>
              ) : (
                <button
                  type="button"
                  className={btnOn}
                  onClick={() => {
                    const i = MISSIONS.findIndex((m) => m.id === mission.id);
                    eng()?.startMission(MISSIONS[(i + 1) % MISSIONS.length].id);
                  }}
                >
                  Next mission
                </button>
              )}
              <button type="button" className={btn} onClick={() => eng()?.startMission(null)}>
                Close
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* layers panel */}
      {panel ? (
        <div className="absolute right-3 top-[3.75rem] z-20 max-h-[70vh] w-[min(300px,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-border bg-surface/95 p-3 backdrop-blur">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ["dm", "Dark matter"],
                ["labels", "Region labels"],
                ["objects", "Famous objects"],
                ["dust", "Dust lanes"],
                ["clusters", "Clusters"],
                ["rings", "Distance rings"],
              ] as [keyof Layers, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                aria-pressed={layers[k]}
                className={layers[k] ? btnOn : btn}
                onClick={() => setLayers({ [k]: !layers[k] })}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="mt-3 block text-xs text-muted">
            Tilt: {hud ? Math.round(hud.tiltDeg) : 0}° (0 = face-on, 90 = edge-on)
            <input
              type="range"
              min={0}
              max={86}
              value={hud ? Math.round(hud.tiltDeg) : 0}
              className="min-h-11 w-full accent-[#e3a445]"
              onChange={(e) => eng()?.setYawTilt(undefined, +e.target.value)}
            />
          </label>
          <label className="mt-2 block text-xs text-muted">
            Rotate: {hud ? Math.round(hud.yawDeg) : 0}°
            <input
              type="range"
              min={0}
              max={359}
              value={hud ? Math.round(hud.yawDeg) : 0}
              className="min-h-11 w-full accent-[#e3a445]"
              onChange={(e) => eng()?.setYawTilt(+e.target.value, undefined)}
            />
          </label>
          <div className="mt-3 flex gap-1.5">
            <button type="button" className={`${btn} flex-1`} onClick={() => setCurve((v) => !v)}>
              {curve ? "Hide" : "Show"} rotation curve
            </button>
            <button type="button" className={btn} onClick={() => eng()?.clearClusters()}>
              Clear clusters
            </button>
          </div>
          <button
            type="button"
            className={`${btn} mt-1.5 w-full`}
            onClick={() => eng()?.resetTime()}
          >
            Reset time
          </button>
          <p className="mt-3 text-[11px] leading-snug text-muted">
            Stylised model: four-arm layout, bar and arms co-rotate, dark-matter haze and Sgr A*
            glow are illustrative, HII regions and new stars live far longer than in reality, and
            the Magellanic Clouds are placed approximately. 
          </p>
        </div>
      ) : null}
      {curve ? (
        <div className="absolute left-3 top-[9.5rem] z-10 hidden sm:block">
          <RotationCurve dm={layers.dm} />
        </div>
      ) : null}
      {curve ? (
        <div className="absolute inset-x-3 bottom-40 z-30 flex justify-center sm:hidden">
          <RotationCurve dm={layers.dm} />
        </div>
      ) : null}

      <div className="pointer-events-none absolute inset-x-3 z-20 mx-auto flex max-w-md flex-col gap-2 sm:left-auto sm:right-3 sm:mx-0"
        style={{ bottom: "max(8.5rem, calc(var(--galaxy-controls-height, 0px) + 8px))" }}>
        {toast ? (
          <button
            type="button"
            onClick={() => setToast(null)}
            className="pointer-events-auto min-h-11 w-full rounded-xl border border-border bg-surface/95 px-3 py-2 text-left text-sm backdrop-blur"
          >
            {toast}
          </button>
        ) : null}
        {entry ? (
          <div className="pointer-events-auto max-h-[34vh] w-full overflow-y-auto rounded-xl border border-border bg-surface/95 p-3 backdrop-blur">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold leading-tight">{entry.title}</h2>
                <p className="text-xs uppercase tracking-wider text-muted">{entry.category}</p>
              </div>
              <button
                type="button"
                className={btn}
                onClick={() => eng()?.select(null)}
                aria-label="Close info card"
              >
                ✕
              </button>
            </div>
            <p className="mt-2 text-sm text-fg/90">{entry.body}</p>
            {obj ? (
              <p className="mt-1 text-xs text-primary">
                {obj.id === "galaxy:sun"
                  ? "About 26,000 ly from the galactic centre"
                  : obj.distSun > 0
                    ? `About ${formatLength(obj.distSun)} from the Sun`
                    : ""}
              </p>
            ) : null}
            {entry.facts?.length ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted">
                {entry.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            ) : null}
            <div className="mt-2 flex flex-wrap gap-2">
              {obj ? (
                <button type="button" className={btnOn} onClick={() => eng()?.flyTo(obj.id)}>
                  Go there
                </button>
              ) : null}
              {obj?.id === "galaxy:sgr-a-star" || obj?.id === "galaxy:s2-star" ? (
                <button
                  type="button"
                  className={btn}
                  onClick={() => eng()?.flyTo("galaxy:s2-star")}
                >
                  Watch S2
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      {/* aim readout */}
      {aim ? (
        <div className="pointer-events-none absolute inset-x-0 top-[7.5rem] z-10 flex justify-center">
          <div className="rounded-lg border border-border bg-surface/90 px-3 py-1 text-xs backdrop-blur">
            Launch {Math.round(aim.speed)} km/s · circular speed here ≈ {Math.round(aim.vcirc)} km/s
            · r = {formatLength(Math.round(aim.r / 100) * 100)}
          </div>
        </div>
      ) : null}

      {/* scale bar */}
      {hud ? (
        <div
          className="pointer-events-none absolute left-3 z-10 text-[11px] text-fg/90"
          style={{ bottom: "max(8.25rem, calc(var(--galaxy-controls-height, 0px) + 8px))", display: cardShown ? "none" : undefined }}
        >
          <div className="mb-0.5">{hud.scaleLabel}</div>
          <div
            className="h-1.5 border-x border-b border-fg/80"
            style={{ width: Math.max(8, hud.scalePx) }}
          />
          {hud.s2 ? <div className="mt-1 text-muted">S2 clock: 1 s = 1 yr</div> : null}
        </div>
      ) : null}

      {/* bottom controls */}
      <div ref={controlsRef} className="dock-safe absolute inset-x-0 bottom-0 z-10 flex flex-col gap-1.5 bg-gradient-to-t from-black/80 to-transparent px-3 pt-6">
        {tool === "fling" ? (
          <div className="flex flex-wrap gap-1.5 text-xs">
            <span className="self-center text-muted">Cluster:</span>
            {(["open", "globular"] as const).map((k) => (
              <button
                key={k}
                type="button"
                className={`${kind === k ? btnOn : btn} !px-2 !text-xs`}
                onClick={() => {
                  setKind(k);
                  if (eng()) eng()!.flingKind = k;
                }}
              >
                {k === "open" ? "Open (young, loose)" : "Globular (old, dense)"}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex gap-1.5">
          {TOOLS.map(([t, label]) => (
            <button
              key={t}
              type="button"
              aria-pressed={tool === t}
              className={`${tool === t ? btnOn : btn} flex-1`}
              onClick={() => setTool(t)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          {RATES.map(([label, r]) => (
            <button
              key={r}
              type="button"
              aria-label={r === 0 ? "Pause time" : `${r} million years per second`}
              className={`${hud?.rate === r ? btnOn : btn} min-w-11 px-2`}
              onClick={() => eng()?.setRate(r)}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            className={`${btn} flex-1 !px-1 !text-xs sm:!text-sm`}
            onClick={() => eng()?.playGalacticYear()}
          >
            Galactic year
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => eng()?.flyHome()}
            aria-label="Reset view"
          >
            ⌂
          </button>
          <button
            type="button"
            className={btn}
            onClick={() => eng()?.flyTo("galaxy:sun")}
            aria-label="Go to the Sun"
          >
            ☉
          </button>
        </div>
      </div>
    </div>
  );
}
