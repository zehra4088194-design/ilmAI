import { useCallback, useEffect, useMemo, useRef } from "react";
import { ACHIEVEMENTS } from "@/modules/campaign/achievements";
import { nextMission } from "@/modules/campaign/chapters";
import { dateKey, streakOf } from "@/modules/campaign/daily";
import { getTracker, openSandbox } from "@/modules/campaign/runtime";
import { btn, btnPrimary } from "./bits";
import { prefersReducedMotion, useSave, useView } from "./hooks";

/** Animated backdrop: a star, three orbiting worlds and a twinkling field. Own canvas and loop; one static frame under reduced motion. */
function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const N = 110;
    const sx = new Float32Array(N);
    const sy = new Float32Array(N);
    const sp = new Float32Array(N);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < N; i++) {
      sx[i] = rnd();
      sy[i] = rnd();
      sp[i] = 0.5 + rnd() * 2.5;
    }
    const worlds = [
      { r: 0.16, w: 0.9, size: 3, color: "#d08a4c", a: 0.5 },
      { r: 0.26, w: 0.55, size: 5, color: "#73967a", a: 2.4 },
      { r: 0.38, w: 0.32, size: 3.5, color: "#8eb6c6", a: 4.1 },
    ];
    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
    };
    const draw = (t: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#07090c";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < N; i++) {
        ctx.globalAlpha = 0.35 + 0.35 * Math.sin(t * sp[i]! + i);
        ctx.fillStyle = "#e7e2d6";
        ctx.fillRect(sx[i]! * w, sy[i]! * h, 1.4, 1.4);
      }
      ctx.globalAlpha = 1;
      const cx = w / 2;
      const cy = h * 0.42;
      const u = Math.min(w, h);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.22);
      glow.addColorStop(0, "rgba(227,164,69,0.55)");
      glow.addColorStop(1, "rgba(227,164,69,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - u * 0.25, cy - u * 0.25, u * 0.5, u * 0.5);
      ctx.fillStyle = "#e3a445";
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(6, u * 0.025), 0, Math.PI * 2);
      ctx.fill();
      for (const p of worlds) {
        const rx = p.r * u * 1.6;
        const ry = p.r * u * 0.8;
        ctx.strokeStyle = "rgba(141,148,140,0.18)";
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        const ang = p.a + t * p.w;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    resize();
    const observer = new ResizeObserver(() => {
      resize();
      if (reduced) draw(1);
    });
    observer.observe(canvas);
    const reduced = prefersReducedMotion();
    let raf = 0;
    if (reduced) draw(1);
    else {
      const loop = (now: number) => {
        draw(now / 1000);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, []);
  return <canvas ref={ref} className="absolute inset-0 size-full" aria-hidden />;
}

/** Start screen. Shown on first run by the overlay, and listed under Explore as a scene. */
export function Welcome({ onExit }: { onExit: () => void }) {
  const tracker = getTracker();
  const save = useSave();
  const view = useView();
  const map = tracker.getMap();
  const next = useMemo(() => nextMission(map, save.missions), [map, save.missions]);
  const started = Object.keys(save.missions).length > 0;
  const stars = map.all.reduce((n, m) => n + (save.missions[m.level.id]?.stars ?? 0), 0);
  const streak = streakOf(save.daily, dateKey(new Date()));

  const leave = useCallback(() => {
    tracker.markWelcomeSeen();
    onExit();
  }, [tracker, onExit]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      leave();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [leave]);
  const go = (fn: () => boolean | void) => {
    if (fn() === false) return;
    leave();
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-y-auto bg-bg p-4" role="dialog" aria-modal="true" aria-label="Welcome to Apsis">
      <Backdrop />
      <div className="relative z-10 my-auto flex w-full max-w-md flex-col gap-4 rounded-2xl border border-border bg-surface/90 p-5 text-center shadow-xl backdrop-blur-md">
        <div>
          <h1 className="font-display text-4xl font-semibold tracking-tight">Apsis</h1>
          <p className="mt-1 text-sm text-muted">A space sandbox. Fling worlds, raise stars, watch gravity work.</p>
        </div>
        <div className="flex flex-col gap-2">
          {next ? (
            <button type="button" className={`${btnPrimary} min-h-11`} disabled={!view.ready} onClick={() => go(() => tracker.launch(next.level))}>
              {started ? `Continue: ${next.level.title}` : `Start the campaign: ${next.level.title}`}
            </button>
          ) : null}
          <button type="button" className={`${next ? btn : btnPrimary} min-h-11`} disabled={!view.ready} onClick={() => go(() => tracker.launchDaily())}>
            Daily challenge
          </button>
          <button
            type="button"
            className={`${btn} min-h-11`}
            onClick={() => {
              tracker.openPanel(true);
              leave();
            }}
          >
            Campaign map and trophies
          </button>
          <button
            type="button"
            className={`${btn} min-h-11`}
            onClick={() => {
              leave();
              openSandbox();
            }}
          >
            Free sandbox
          </button>
        </div>
        {!view.ready ? <p className="text-xs text-muted">Waiting for the simulation to start…</p> : null}
        <p className="text-xs text-muted">
          <span className="text-primary">★ {stars}</span> / {map.all.length * 3} · 🏆 {Object.keys(save.achievements).length} / {ACHIEVEMENTS.length} · 🔥 {streak.current} day streak
        </p>
        <ul className="grid gap-1 text-left text-xs text-muted">
          <li>Drag from a world to fling it. Faster throws orbit wider, or escape.</li>
          <li>Tap a body for details. Scroll or pinch to zoom.</li>
          <li>Space pauses. [ and ] change Time. , and . change Epoch (star lifetimes).</li>
        </ul>
        <p className="text-xs text-muted">Reopen this screen from Explore, then Welcome.</p>
      </div>
    </div>
  );
}
