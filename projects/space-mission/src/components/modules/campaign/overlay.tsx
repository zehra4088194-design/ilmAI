import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { followingMission } from "@/modules/campaign/chapters";
import { formatTime } from "@/modules/campaign/ratings";
import { getTracker } from "@/modules/campaign/runtime";
import { Bar, Stars, btn, btnPrimary } from "./bits";
import { CampaignPanel } from "./campaign-panel";
import { useSave, useView } from "./hooks";
import { Welcome } from "./welcome";

const STYLE = `
@media (prefers-reduced-motion: no-preference) {
  @keyframes apsis-toast-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
  .apsis-toast { animation: apsis-toast-in .25s ease-out; }
}`;

function Toasts() {
  const view = useView();
  const tracker = getTracker();
  if (view.toasts.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] flex flex-col items-center gap-2 p-3" style={{ paddingTop: "max(0.75rem, env(safe-area-inset-top))" }} role="status" aria-live="polite">
      {view.toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => tracker.dismissToast(t.id)}
          className="apsis-toast pointer-events-auto flex w-[min(24rem,calc(100vw-1.5rem))] items-center gap-3 rounded-xl border border-primary/50 bg-surface/95 p-3 text-left shadow-xl backdrop-blur-md"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-xl text-primary" aria-hidden>
            {t.icon}
          </span>
          <span className="min-w-0">
            <span className="block text-xs uppercase tracking-wider text-muted">{t.kind === "achievement" ? "Achievement unlocked" : t.kind === "mission" ? "Mission" : "Campaign"}</span>
            <span className="block text-sm font-medium">{t.title}</span>
            <span className="block text-xs text-muted">{t.body}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function useHeaderBottom(active: boolean) {
  const [bottom, setBottom] = useState(96);
  useEffect(() => {
    if (!active) return;
    const measure = () => {
      const header = document.querySelector("header");
      if (header) setBottom(Math.round(header.getBoundingClientRect().bottom));
    };
    measure();
    const id = window.setInterval(measure, 1000);
    window.addEventListener("resize", measure);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("resize", measure);
    };
  }, [active]);
  return bottom;
}

function MissionHud() {
  const view = useView();
  const save = useSave();
  const tracker = getTracker();
  const m = view.mission;
  const bottom = useHeaderBottom(m !== null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 639px)");
    const update = () => setNarrow(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  if (!m) return null;
  const map = tracker.getMap();
  const next = m.kind === "mission" ? followingMission(map, save.missions, m.id) : null;
  const r = m.result;
  return (
    <aside
      className="pointer-events-auto fixed z-30 w-[min(19rem,calc(100vw-1.5rem))] rounded-2xl border border-border bg-surface/95 p-3 shadow-xl backdrop-blur-md"
      style={narrow ? { top: bottom + 8, left: 12 } : { top: bottom + 8, right: 12 }}
      aria-label="Mission"
    >
      <p className="text-xs uppercase tracking-wider text-muted">{m.kind === "daily" ? "Daily challenge" : "Mission"}</p>
      <p className="font-display text-base font-semibold leading-tight">{m.title}</p>
      {r ? (
        <div className="mt-1 flex flex-col gap-1.5">
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            Complete! <Stars count={r.stars} size="text-lg" />
          </p>
          <ul className="text-xs text-muted">
            <li>✓ Goal reached in {formatTime(r.time)}</li>
            <li>{r.fast ? "✓" : "✗"} Fast: under {formatTime(m.par.time)}</li>
            <li>{r.efficient ? "✓" : "✗"} Efficient: {m.par.spawns} or fewer bodies added (you added {r.spawns})</li>
          </ul>
          {r.newBest ? <p className="text-xs text-primary">{r.firstClear ? "First clear!" : "New best time!"}</p> : null}
          <div className="flex flex-wrap gap-2">
            {next ? (
              <button type="button" className={btnPrimary} onClick={() => tracker.launch(next.level)}>
                Next mission
              </button>
            ) : null}
            <button type="button" className={btn} onClick={() => tracker.retry()}>
              Replay
            </button>
            <button type="button" className={btn} onClick={() => tracker.openPanel(true)}>
              Map
            </button>
            <button type="button" className={btn} onClick={() => tracker.quitMission()}>
              Done
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-1 flex flex-col gap-1.5">
          <p className="line-clamp-3 text-sm text-muted">{m.brief}</p>
          <Bar value={m.progress} />
          <p className="text-xs text-muted tabular-nums">
            {view.paused ? <span className="text-primary">Paused (Space) · </span> : null}
            {formatTime(m.elapsed)} (par {formatTime(m.par.time)}) · {m.spawns} added (par {m.par.spawns})
          </p>
          <div className="flex gap-2">
            <button type="button" className={btn} onClick={() => tracker.retry()}>
              Retry
            </button>
            <button type="button" className={btn} onClick={() => tracker.openPanel(true)}>
              Map
            </button>
            <button type="button" className={btn} onClick={() => tracker.quitMission()}>
              Quit
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}

function Overlay() {
  const view = useView();
  const tracker = getTracker();
  useEffect(() => {
    const skip = new URLSearchParams(window.location.search).get("welcome") === "0";
    if (!tracker.store.state.settings.welcomeSeen && !skip) tracker.openWelcome(true);
    else if (skip) tracker.markWelcomeSeen();
  }, [tracker]);
  return (
    <>
      <style>{STYLE}</style>
      <MissionHud />
      {view.panelOpen ? (
        <aside className="pointer-events-auto fixed right-0 top-0 z-50 h-full w-[min(400px,100vw)] overflow-y-auto border-l border-border bg-surface p-3" aria-label="Campaign">
          <CampaignPanel onClose={() => tracker.openPanel(false)} />
        </aside>
      ) : null}
      {view.welcomeOpen ? (
        <div className="pointer-events-auto fixed inset-0 z-[75] bg-black">
          <Welcome onExit={() => tracker.openWelcome(false)} />
        </div>
      ) : null}
      <Toasts />
    </>
  );
}

/** Mount the campaign overlay (toasts, mission HUD, first-run welcome) once, after the app has hydrated. */
export function mountOverlay(): void {
  if (typeof document === "undefined" || document.getElementById("apsis-campaign-root")) return;
  const start = () => {
    window.setTimeout(() => {
      if (document.getElementById("apsis-campaign-root")) return;
      const el = document.createElement("div");
      el.id = "apsis-campaign-root";
      document.body.appendChild(el);
      createRoot(el).render(<Overlay />);
    }, 400);
  };
  if (document.readyState === "complete") start();
  else window.addEventListener("load", start, { once: true });
}
