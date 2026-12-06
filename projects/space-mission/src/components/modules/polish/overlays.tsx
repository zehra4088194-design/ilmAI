import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { STEPS } from "@/modules/polish/tutorial";
import { closeTutorial, nextTutorial, shortcutsStore, skipTutorial, statsStore, tutorialStore } from "@/modules/polish/ui-store";
import { play } from "@/modules/polish/audio";
import { createHaptics } from "@/modules/polish/haptics";
import { useSettings, useStore } from "./controls";

const haptics = createHaptics(() => (typeof navigator !== "undefined" ? (navigator as unknown as { vibrate?: (p: number | number[]) => boolean }) : undefined));

const isCoarse = () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;

/** True while a module side panel or full-screen scene is open. Our overlays live in their own React root, which
 *  paints above the sim root, so they step aside instead of covering that UI. */
function useCoverOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const read = () => setOpen(window.__apsisSandboxActive !== true || document.hidden || !!document.querySelector("aside.fixed.right-0.top-0, div.fixed.inset-0.z-50.bg-black, [data-classroom-stage]"));
    read();
    const id = window.setInterval(read, 250);
    window.addEventListener("apsis:sandbox-visibility", read);
    document.addEventListener("visibilitychange", read);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("apsis:sandbox-visibility", read);
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  return open;
}

/** Mounted once in its own React root by the polish runtime. */
export function PolishOverlays() {
  const settings = useSettings();
  const covered = useCoverOpen();
  return (
    <>
      {settings.showFps && !covered ? <FpsMeter /> : null}
      {!covered ? <TutorialCard /> : null}
      {settings.gestureHints && !covered ? <GestureHints /> : null}
      <ShortcutsOverlay />
    </>
  );
}

function FpsMeter() {
  const s = useStore(statsStore);
  const settings = useSettings();
  const tone = s.fps >= 50 ? "text-fg" : s.fps >= 35 ? "text-primary" : "text-danger";
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-30 rounded-lg border border-border bg-surface/90 px-2.5 py-1 text-xs tabular-nums backdrop-blur" role="status" aria-label="Frame rate">
      <span className={`font-semibold ${tone}`}>{s.fps} fps</span>
      <span className="text-muted">
        {" "}
        · {s.ms.toFixed(1)} ms · {s.tier}
        {settings.quality === "auto" ? " (auto)" : ""} · {s.bodies} bodies
      </span>
    </div>
  );
}

function useBelow(selector: string, fallback: number) {
  const [y, setY] = useState(fallback);
  useEffect(() => {
    const read = () => {
      const el = document.querySelector(selector);
      if (!el) return;
      const r = el.getBoundingClientRect();
      setY(selector === "header" ? r.bottom : window.innerHeight - r.top);
    };
    read();
    const id = window.setInterval(read, 400);
    window.addEventListener("resize", read);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", read);
    };
  }, [selector]);
  return y;
}

function TutorialCard() {
  const state = useStore(tutorialStore);
  const settings = useSettings();
  const top = useBelow("header", 96);
  const index = state?.index ?? 0;
  const status = state?.status;

  useEffect(() => {
    if (!state) return;
    play("tutorialStep");
    haptics.fire("step", settings.haptics, settings.reducedMotion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, status]);

  useEffect(() => {
    if (status === "skipped") closeTutorial();
    if (status !== "done") return;
    const id = window.setTimeout(closeTutorial, 6000);
    return () => window.clearTimeout(id);
  }, [status]);

  if (!state || state.status === "skipped") return null;
  const step = STEPS[index]!;
  const done = state.status === "done";
  return (
    <aside
      className="pointer-events-auto fixed left-3 z-40 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-primary/50 bg-surface/95 p-3 shadow-xl backdrop-blur-md"
      style={{ top: top + 8 }}
      aria-label="Tutorial"
      role="dialog"
      aria-live="polite"
    >
      {done ? (
        <>
          <h2 className="font-display text-base font-semibold text-primary">You are all set</h2>
          <p className="mt-1 text-sm text-fg">That is the whole toolkit. Missions in the top bar make good next steps. Press ? any time for shortcuts.</p>
          <div className="mt-2 flex justify-end">
            <button type="button" onClick={closeTutorial} className="min-h-11 min-w-11 rounded-lg border border-primary bg-primary px-3 text-sm font-medium text-primary-fg">
              Close
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <p className="text-xs uppercase tracking-wider text-muted">
              Step {index + 1} of {STEPS.length}
            </p>
            <div className="ml-auto flex gap-1" aria-hidden>
              {STEPS.map((s, i) => (
                <span key={s.id} className={`h-1.5 w-5 rounded-full ${i < index ? "bg-primary" : i === index ? "bg-primary/60" : "bg-surface-2"}`} />
              ))}
            </div>
          </div>
          <h2 className="mt-1 font-display text-base font-semibold leading-tight text-fg">{step.title}</h2>
          <p className="mt-0.5 text-sm text-muted">{isCoarse() ? step.body.touch : step.body.pointer}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={skipTutorial} className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm text-fg hover:border-primary/40">
              Skip tutorial
            </button>
            <button type="button" onClick={nextTutorial} className="ml-auto min-h-11 min-w-11 rounded-lg border border-primary bg-primary px-3 text-sm font-medium text-primary-fg">
              {index === STEPS.length - 1 ? "Finish" : "Next"}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

const HINTS_TOUCH = ["Drag from empty space and release to fling a world.", "Pinch to zoom. Turn on Pan to move the view.", "Grab a world and flick it to relaunch it. Tap one for its info card."];
const HINTS_POINTER = ["Drag from empty space and release to fling a world.", "Scroll to zoom, right-drag to pan, right-click a body to remove it.", "Press ? to see every shortcut."];

/** Contextual tips after 20 s without interaction; at most 3 per session. */
function GestureHints() {
  const tutorial = useStore(tutorialStore);
  const [hint, setHint] = useState<string | null>(null);
  const shown = useRef(0);
  const bottom = useBelow("footer", 200);
  useEffect(() => {
    if (tutorial) return;
    let idle = window.setTimeout(show, 20000);
    let hide: number | undefined;
    function show() {
      if (shown.current >= 3 || document.hidden) return;
      const list = isCoarse() ? HINTS_TOUCH : HINTS_POINTER;
      setHint(list[shown.current % list.length]!);
      shown.current += 1;
      hide = window.setTimeout(() => setHint(null), 7000);
    }
    const reset = () => {
      window.clearTimeout(idle);
      window.clearTimeout(hide);
      setHint(null);
      if (shown.current < 3) idle = window.setTimeout(show, 20000);
    };
    window.addEventListener("pointerdown", reset, true);
    window.addEventListener("keydown", reset, true);
    return () => {
      window.clearTimeout(idle);
      window.clearTimeout(hide);
      window.removeEventListener("pointerdown", reset, true);
      window.removeEventListener("keydown", reset, true);
    };
  }, [tutorial]);
  if (!hint) return null;
  return (
    <div
      className="pointer-events-none fixed left-1/2 z-30 w-[min(24rem,calc(100vw-1.5rem))] -translate-x-1/2 rounded-xl border border-border bg-surface/95 px-3 py-2 text-center text-sm text-fg shadow-lg backdrop-blur"
      style={{ bottom: bottom + 10 }}
      role="status"
    >
      {hint}
    </div>
  );
}

type Row = [string, string];
const SANDBOX: Row[] = [
  ["Space", "Pause / play"],
  ["1 – 5", "Pick one of the first five presets"],
  ["[  ]", "Slower / faster time"],
  [",  .", "Epoch time-lapse down / up"],
  ["T", "Trails on / off"],
  ["Esc", "Cancel a throw, close the info card"],
];
const MOUSE: Row[] = [
  ["Click / drag", "Place a world; drag and release to fling it"],
  ["Click a body", "Open its info card"],
  ["Scroll wheel", "Zoom"],
  ["Right-drag / middle-drag", "Pan"],
  ["Right-click a body", "Remove it"],
];
const TOUCH: Row[] = [
  ["Tap", "Place a world, or open a body's info card"],
  ["Drag and release", "Fling a world"],
  ["Pinch", "Zoom"],
  ["Pan tool, then drag", "Move the view"],
];
const POLISH: Row[] = [
  ["?", "This list"],
  ["F", "FPS counter"],
  ["M", "Mute / unmute soundtrack and chimes"],
];
const PAD: Row[] = [
  ["A", "Pause / play"],
  ["B", "Cancel / deselect"],
  ["X", "Next preset"],
  ["Y", "Trails"],
  ["LB  RB", "Slower / faster"],
  ["D-pad ◀ ▶", "Epoch down / up"],
  ["Start / Back", "Shortcuts / FPS"],
];

function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <section>
      <h3 className="mb-1 text-xs font-medium uppercase tracking-wider text-muted">{title}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt>
              <kbd className="whitespace-nowrap rounded-md border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-xs text-fg">{k}</kbd>
            </dt>
            <dd className="text-fg">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function ShortcutsOverlay() {
  const open = useStore(shortcutsStore);
  const settings = useSettings();
  const closeRef = useRef<HTMLButtonElement>(null);
  const prev = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) return;
    prev.current = document.activeElement;
    closeRef.current?.focus();
    return () => {
      (prev.current as HTMLElement | null)?.focus?.();
    };
  }, [open]);
  if (!open) return null;
  const close = () => shortcutsStore.set(false);
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-3" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="polish-shortcuts-title"
        className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-surface p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || e.key === "?") { e.preventDefault(); close(); }
          if (e.key === "Tab") { e.preventDefault(); closeRef.current?.focus(); }
        }}
      >
        <div className="mb-3 flex items-center gap-2">
          <h2 id="polish-shortcuts-title" className="font-display text-lg font-semibold text-fg">
            Controls
          </h2>
          <button ref={closeRef} type="button" aria-label="Close controls" onClick={close} className="ml-auto inline-flex size-11 items-center justify-center rounded-lg text-muted hover:text-fg">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Group title="Keyboard" rows={SANDBOX} />
          <Group title="Mouse" rows={MOUSE} />
          <Group title="Touch" rows={TOUCH} />
          <Group title="Extras" rows={POLISH} />
          {settings.gamepad ? <Group title="Gamepad" rows={PAD} /> : null}
        </div>
        <p className="mt-3 text-xs text-muted">Press ? or Esc to close.</p>
      </div>
    </div>
  );
}
