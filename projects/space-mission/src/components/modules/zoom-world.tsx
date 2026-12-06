import type { ReactNode } from "react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { allScenes } from "@/modules/registry";
import { SCALE_LADDER, Z_MAX, layerAt, restZ, rungAtZ } from "@/modules/explore";
import { startHudMarking } from "./hud-clean";

/**
 * One continuous zoom through Earth -> Solar System -> Voyager & stars -> Milky Way -> Universe.
 * `z` is a number from 0 to 4. Every scale is a layer whose size and opacity are a pure function of z, so scrolling
 * (or pinching) scrubs smoothly in both directions, like zooming a 3D map: the scale you leave shrinks to a point while
 * the next one grows out of it. When input stops, z eases to the nearest scale so a single scene is shown.
 * Wheel and pinch are taken over by the world; scene controls are hidden (clean mode) until the player asks for them.
 */
const LAST = Z_MAX;
type Scroll = Record<string, (d: number, x: number, y: number) => boolean>;

export function ZoomWorld({ clean, startRung, jump, onSettle, onMenu }: {
  clean: boolean;
  startRung: number;
  jump: { rung: number; n: number };
  onSettle: (rung: number) => void;
  onMenu: () => void;
}) {
  const scenes = useMemo(() => SCALE_LADDER.map((r) => allScenes().find((s) => s.id === r.scene)), []);
  const box = useRef<HTMLDivElement>(null);
  const layers = useRef<Array<HTMLDivElement | null>>([]);
  const startZ = SCALE_LADDER[startRung]!.at;
  const z = useRef(startZ);
  const target = useRef(startZ);
  const raf = useRef(0);
  const last = useRef(0);
  const snapT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settled = useRef(startRung);
  const origin = useRef<{ x: number; y: number } | null>(null);
  const direction = useRef(1);
  const prevWant = useRef<number[]>([startRung]);
  const [mounted, setMounted] = useState<number[]>([startRung]);
  const [active, setActive] = useState(false);
  const [rung, setRung] = useState(startRung);
  // Server and first client render must agree, including when a returning visitor has dismissed the hint.
  const [hint, setHint] = useState(true);
  useEffect(() => {
    try { setHint(localStorage.getItem("apsis:zoom-hint") !== "1"); } catch { /* storage unavailable */ }
  }, []);

  const paint = useCallback(() => {
    const zz = z.current;
    window.__apsisZ = zz; // read by the browser tests
    const want: number[] = [];
    const o = origin.current;
    SCALE_LADDER.forEach((r, i) => {
      const st = layerAt(i, zz);
      if (!st) return;
      want.push(i);
      const el = layers.current[i];
      if (!el) return;
      el.style.transformOrigin = o ? `${o.x}px ${o.y}px` : "50% 50%"; // zoom toward the cursor
      el.style.transform = st.scale === 1 ? "none" : `scale(${st.scale.toFixed(4)})`;
      el.style.opacity = st.opacity.toFixed(3);
      el.style.visibility = st.opacity < 0.01 ? "hidden" : "visible";
      el.style.pointerEvents = st.p === 0 ? "auto" : "none";
      el.style.zIndex = String(100 - Math.round(st.p * 100));
      const paused = st.p > 0 && (direction.current > 0 ? i < zz : i > zz);
      const activityState = paused ? "true" : "false";
      if (el.dataset.apsisPaused !== activityState) el.dataset.apsisPaused = activityState;
    });
    if (want.join() !== prevWant.current.join()) {
      // tell newly mounted scenes which way we came, so they can start wide (zooming in) or close (zooming out)
      for (const i of want) if (!prevWant.current.includes(i)) window.__apsisEntry = { id: SCALE_LADDER[i]!.scene, from: null, direction: direction.current > 0 ? "out" : "in" };
      prevWant.current = want;
    }
    setMounted((m) => (m.join() === want.join() ? m : want));
    const near = rungAtZ(zz, 0.5);
    setRung((r) => (near < 0 || r === near ? r : near));
  }, []);

  const tick = useCallback((now: number) => {
    const dt = Math.min(0.05, (now - (last.current || now)) / 1000);
    last.current = now;
    const step = (target.current - z.current) * (1 - Math.exp(-dt * 8));
    if (step !== 0) direction.current = Math.sign(step);
    // Even a long frame or a Home/End jump must mount intermediate scenes in order.
    z.current += Math.sign(step) * Math.min(Math.abs(step), 0.25);
    if (Math.abs(target.current - z.current) < 0.0006) z.current = target.current;
    paint();
    if (z.current !== target.current) raf.current = requestAnimationFrame(tick);
    else {
      raf.current = 0;
      last.current = 0;
      const r = rungAtZ(z.current);
      if (r >= 0 && r !== settled.current) {
        settled.current = r;
        onSettle(r);
      }
    }
  }, [paint, onSettle]);

  const run = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  }, [tick]);

  const activity = useCallback(() => {
    setActive(true);
    setHint(false);
    if (hideT.current) clearTimeout(hideT.current);
    hideT.current = setTimeout(() => setActive(false), 2200);
    try { localStorage.setItem("apsis:zoom-hint", "1"); } catch { /* ignore */ }
  }, []);

  const nudge = useCallback((dz: number) => {
    target.current = Math.min(LAST, Math.max(0, target.current + dz));
    activity();
    run();
    if (snapT.current) clearTimeout(snapT.current);
    snapT.current = setTimeout(() => {
      target.current = restZ(target.current);
      run();
    }, 650);
  }, [activity, run]);

  useLayoutEffect(() => paint(), [mounted, paint]);

  useEffect(() => {
    window.__apsisEntry = undefined;
    const el = box.current!;
    const inside = (t: EventTarget | null) => !!box.current && t instanceof Node && box.current.contains(t);
    // The scene under the pointer gets the first go (zoom toward the cursor); at its limit the world moves to the next scale.
    const feed = (d: number, clientX: number, clientY: number) => {
      if (!Number.isFinite(d) || d === 0) return;
      const rect = el.getBoundingClientRect();
      const fx = clientX - rect.left, fy = clientY - rect.top;
      const rest = rungAtZ(z.current);
      if (rest >= 0 && Math.abs(z.current - target.current) < 0.02) {
        const h = (window as unknown as { __apsisScroll?: Scroll }).__apsisScroll?.[SCALE_LADDER[rest]!.scene];
        if (h?.(d, fx, fy)) { activity(); return; }
        origin.current = { x: fx, y: fy }; // a new transition starts here: anchor it to the cursor
      }
      // Stop at the next rung, even during a fast trackpad gesture. Its own camera must
      // get the next event, otherwise continuous input can skip whole scenes.
      const next = d > 0 ? Math.floor(z.current + 0.02) + 1 : Math.ceil(z.current - 0.02) - 1;
      const t = d > 0 ? Math.min(target.current + d, next) : Math.max(target.current + d, next);
      nudge(t - target.current);
    };
    const onWheel = (e: WheelEvent) => {
      if (!inside(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
      feed(px * 0.0011 * (e.ctrlKey ? 4 : 1), e.clientX, e.clientY); // ctrl+wheel = trackpad pinch
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (document.documentElement.dataset.apsisClassroom === "true" || el.closest("[data-apsis-paused=true]")) return;
      if (e.ctrlKey || e.metaKey || e.altKey || t?.closest("input, select, textarea, [contenteditable=true]")) return;
      const dz = e.key === "PageDown" ? 1 : e.key === "PageUp" ? -1 : e.key === "Home" ? -LAST : e.key === "End" ? LAST : null;
      if (dz !== null) { e.preventDefault(); origin.current = null; nudge(dz); }
    };
    const pts = new Map<number, { x: number; y: number; target: EventTarget | null; type: string }>();
    let prev = 0;
    let pinching = false;
    let cancellingScene = false;
    const dist = () => {
      const [a, b] = [...pts.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || (e.target instanceof Element && e.target.closest("button, input, select, textarea"))) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, target: e.target, type: e.pointerType });
      if (pts.size >= 2) {
        if (!pinching) {
          pinching = true;
          // The first finger may already be dragging in the scene. Cancel that gesture
          // before taking over; otherwise it survives the pinch and jumps on release.
          cancellingScene = true;
          for (const [id, p] of pts) if (id !== e.pointerId && p.target instanceof Element) {
            p.target.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: id, pointerType: p.type, clientX: p.x, clientY: p.y }));
          }
          cancellingScene = false;
        }
        for (const id of pts.keys()) if (!el.hasPointerCapture(id)) el.setPointerCapture(id);
        prev = dist();
        e.stopPropagation();
        e.preventDefault();
      }
    };
    const move = (e: PointerEvent) => {
      if (!pts.has(e.pointerId)) return;
      Object.assign(pts.get(e.pointerId)!, { x: e.clientX, y: e.clientY });
      if (pinching && pts.size >= 2) {
        const d = dist();
        const [a, b] = [...pts.values()];
        if (prev > 0 && d > 0) feed(-Math.log(d / prev) * 1.6, (a!.x + b!.x) / 2, (a!.y + b!.y) / 2); // fingers apart = zoom in
        prev = d;
      }
      if (pinching) { e.stopPropagation(); e.preventDefault(); }
    };
    const up = (e: PointerEvent) => {
      if (cancellingScene || !pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (pts.size < 2) prev = 0;
      if (pinching) {
        e.stopPropagation();
        e.preventDefault();
        if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
        if (pts.size === 0) pinching = false;
      }
    };
    window.addEventListener("wheel", onWheel, { passive: false, capture: true });
    window.addEventListener("keydown", onKey);
    el.addEventListener("pointerdown", down, true);
    el.addEventListener("pointermove", move, true);
    window.addEventListener("pointerup", up, true);
    window.addEventListener("pointercancel", up, true);
    return () => {
      window.removeEventListener("wheel", onWheel, true);
      window.removeEventListener("keydown", onKey);
      el.removeEventListener("pointerdown", down, true);
      el.removeEventListener("pointermove", move, true);
      window.removeEventListener("pointerup", up, true);
      window.removeEventListener("pointercancel", up, true);
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      if (snapT.current) clearTimeout(snapT.current);
      if (hideT.current) clearTimeout(hideT.current);
    };
  }, [nudge]);

  // menu "Jump to" and the rail dots
  const firstJump = useRef(jump.n);
  useEffect(() => {
    if (jump.n === firstJump.current) return;
    if (snapT.current) clearTimeout(snapT.current);
    origin.current = null;
    target.current = SCALE_LADDER[jump.rung]!.at;
    activity();
    run();
  }, [jump, activity, run]);

  // report the starting scale once (Campaign / quests)
  useEffect(() => onSettle(startRung), []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={box} className={`absolute inset-0 overflow-hidden ${clean ? "apsis-clean" : ""}`} data-apsis-world style={{ touchAction: "none" }}>
      {mounted.map((i) => {
        const s = scenes[i];
        if (!s) return null;
        return (
          <div key={i} ref={(el) => { layers.current[i] = el; }} className="apsis-world-layer absolute inset-0 bg-black" data-scene={s.id}>
            <HudMarked><s.Component onExit={onMenu} /></HudMarked>
          </div>
        );
      })}

      <div className={`pointer-events-none absolute inset-x-0 top-3 z-[300] flex justify-center transition-opacity duration-500 ${active ? "opacity-100" : "opacity-0"}`} aria-live="polite">
        <span className="rounded-full border border-border bg-surface/70 px-3 py-1 text-xs backdrop-blur">
          {SCALE_LADDER[rung]!.label} <span className="text-muted">· 10<sup>{SCALE_LADDER[rung]!.log10m}</sup> m</span>
        </span>
      </div>

      <nav aria-label="Scale ladder" data-apsis-ladder className={`absolute right-1.5 top-1/2 z-[300] -translate-y-1/2 transition-opacity duration-500 ${active ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0"}`}>
        <div className="relative flex flex-col items-end gap-5 rounded-2xl bg-surface/50 px-1.5 py-3 backdrop-blur">
          {SCALE_LADDER.map((r, i) => (
            <button key={r.id} type="button" aria-label={r.label} aria-current={i === rung} onClick={() => { if (snapT.current) clearTimeout(snapT.current); origin.current = null; target.current = SCALE_LADDER[i]!.at; activity(); run(); }} className="flex min-h-11 items-center gap-2 text-[11px] text-muted">
              <span className={i === rung ? "text-fg" : "hidden sm:inline"}>{r.label}</span>
              <span className={`size-2.5 rounded-full ${i === rung ? "bg-primary" : "bg-muted/60"}`} />
            </button>
          ))}
        </div>
      </nav>

      {hint ? (
        <div className="apsis-hint pointer-events-none absolute inset-x-0 bottom-16 z-[300] text-center text-sm text-muted">Scroll or pinch to zoom out</div>
      ) : null}
    </div>
  );
}

function HudMarked({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (ref.current ? startHudMarking(ref.current) : undefined), []);
  return <div ref={ref} className="absolute inset-0">{children}</div>;
}
