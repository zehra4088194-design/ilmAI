import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { allPanels, allScenes } from "@/modules/registry";
import { EXPLORE_GROUPS, HIDDEN_PANELS, SCALE_LADDER, SCALE_OF_SCENE, groupOf, rungOfScene } from "@/modules/explore";
import { QUESTS, getQuests, noteQuest, subscribeQuests } from "@/modules/quests";
import { fabricState, setFabric } from "@/lib/sim/fabric";
import { report } from "@/modules/campaign/events";
import { play, setScale } from "@/modules/polish/audio";
import { ZoomWorld } from "./zoom-world";
import { projectEntry } from "@/modules/project-entry";

/**
 * The whole app is one zoom: Earth -> Solar System -> Milky Way -> Universe (see zoom-world.tsx). Nothing sits on the screen
 * except a small "⋯" button. Everything else lives behind it:
 *   Drop things      the star sandbox (spawn stars, planets, black holes and watch gravity)
 *   Spacetime fabric the sandbox with the rubber-sheet grid on (mass bends it, mergers send ripples)
 *   Journeys         easy Moon and planet trips
 *   Missions         nine simple goals
 *   Jump to          the five scales
 *   More             every other scene and panel (Physics Lab, Relativity, Codex, Campaign, Classroom, Settings ...) with full controls
 * Esc goes back to the zoom. Other code can drive it: apsis:open-scene {id, full?}, apsis:open-panel {id}, apsis:close-all.
 */
const MS = 900;
type Layer = { id: string; anim: string }; // id = "world" or a scene id
const reduced = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

export function ModulesDock() {
  const scenes = useMemo(() => allScenes(), []);
  const panels = useMemo(() => allPanels(), []);
  const [entry, setEntry] = useState(() => typeof window === "undefined" ? null : projectEntry(window.location.search));
  const start = entry?.kind === "sandbox" ? "sandbox" :
    entry?.kind === "scene" && scenes.some((scene) => scene.id === entry.id) ? entry.id : "world";
  const [menu, setMenu] = useState(false);
  const [layers, setLayers] = useState<Layer[]>(() => start === "sandbox" ? [] : [{ id: start, anim: "" }]);
  const [panelId, setPanelId] = useState<string | null>(() => entry?.kind === "panel" && panels.some((p) => p.id === entry.id) ? entry.id : null);
  const [clean, setClean] = useState(true);
  const [jump, setJump] = useState({ rung: 0, n: 0 });
  const [toast, setToast] = useState<string | null>(null);
  const [fabric, setFabricUi] = useState(entry?.kind === "sandbox" ? entry.id === "fabric" : fabricState.on);
  const cur = useRef(start); // "world" | "sandbox" | scene id
  const worldRung = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handoffTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quests = useSyncExternalStore(subscribeQuests, getQuests, getQuests);

  useEffect(() => {
    window.__apsisIds = { scenes: scenes.map((s) => s.id), panels: panels.map((p) => p.id) };
  }, [scenes, panels]);

  useEffect(() => {
    if (entry?.kind === "sandbox") {
      setFabric(entry.id === "fabric");
      noteQuest({ type: "fabric", on: entry.id === "fabric" });
      setScale("sandbox");
    } else if (cur.current !== "world") {
      report("scene-open", { id: cur.current });
      setScale(SCALE_OF_SCENE[cur.current] ?? "calm");
    }
    window.__apsisSandboxActive = cur.current === "sandbox";
    window.dispatchEvent(new CustomEvent("apsis:sandbox-visibility", { detail: { active: window.__apsisSandboxActive } }));
  }, []);

  const openTo = useCallback((to: string, opts?: { full?: boolean }) => {
    if (handoffTimer.current) { clearTimeout(handoffTimer.current); handoffTimer.current = null; }
    const ri = rungOfScene(to);
    let target = to;
    if (ri >= 0 && !opts?.full) {
      target = "world";
      if (cur.current === "world") {
        setJump((j) => ({ rung: ri, n: j.n + 1 }));
        setMenu(false);
        setPanelId(null);
        return;
      }
      worldRung.current = ri;
    }
    if (target !== "world" && target !== "sandbox" && !scenes.some((s) => s.id === target)) return;
    const from = cur.current;
    if (from !== target) setEntry(null);
    if (from === target) { setMenu(false); setPanelId(null); return; }
    cur.current = target;
    window.__apsisSandboxActive = target === "sandbox";
    window.dispatchEvent(new CustomEvent("apsis:sandbox-visibility", { detail: { active: window.__apsisSandboxActive } }));
    const quick = reduced();
    const dir = target === "world" ? "out" : "in";
    const next: Layer[] = [];
    if (from !== "sandbox") next.push({ id: from, anim: quick ? "fade-leave" : `zoom-${dir}-leave` });
    if (target !== "sandbox") next.push({ id: target, anim: quick ? "fade-enter" : `zoom-${dir}-enter` });
    window.__apsisEntry = target === "world" || target === "sandbox" ? undefined : { id: target, from, direction: dir };
    setLayers(next);
    setPanelId(null);
    setMenu(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setLayers(target === "sandbox" ? [] : [{ id: target, anim: "" }]), quick ? 200 : MS + 60);
    if (target === "sandbox") setScale("sandbox");
    else if (target !== "world") {
      report("scene-open", { id: target });
      setScale(SCALE_OF_SCENE[target] ?? "calm");
    }
    play("click", 0.5);
  }, [scenes]);

  const onSettle = useCallback((rung: number) => {
    worldRung.current = rung;
    noteQuest({ type: "rung", rung });
    const id = SCALE_LADDER[rung]!.scene;
    report("scene-open", { id });
    setScale(SCALE_OF_SCENE[id] ?? "calm");
  }, []);

  useEffect(() => {
    const onScene = (e: Event) => {
      const d = (e as CustomEvent<{ id?: string; full?: boolean }>).detail;
      if (typeof d?.id === "string") openTo(d.id, { full: d.full });
    };
    const onPanel = (e: Event) => {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      if (typeof id === "string") setPanelId(id);
    };
    const onClose = () => {
      setPanelId(null);
      openTo("world");
    };
    const onOrbit = (e: Event) => {
      const handoff = (e as CustomEvent).detail;
      window.__apsisOrbitHandoff = handoff;
      play("launch", 0.6);
      if (cur.current === "launch-scene") {
        setToast("🛰️ Orbit reached! Heading to Earth orbit…");
        if (handoffTimer.current) clearTimeout(handoffTimer.current);
        handoffTimer.current = setTimeout(() => {
          handoffTimer.current = null;
          if (cur.current === "launch-scene" && window.__apsisOrbitHandoff === handoff) openTo("orbit:earth-orbit", { full: true });
        }, 5000);
      }
    };
    const onFabric = (e: Event) => setFabricUi(!!(e as CustomEvent<{ on: boolean }>).detail?.on);
    const onQuest = (e: Event) => {
      setToast(`✓ ${(e as CustomEvent<{ title: string }>).detail.title}`);
      play("discovery", 0.6);
    };
    const onJourney = (e: Event) => {
      const id = (e as CustomEvent<{ id?: unknown }>).detail?.id;
      if (typeof id === "string") noteQuest({ type: "journey", id });
    };
    window.addEventListener("apsis:open-scene", onScene);
    window.addEventListener("apsis:open-panel", onPanel);
    window.addEventListener("apsis:close-all", onClose);
    window.addEventListener("apsis:orbit-reached", onOrbit);
    window.addEventListener("apsis:fabric-changed", onFabric);
    window.addEventListener("apsis:quest-done", onQuest);
    window.addEventListener("apsis:journey", onJourney);
    return () => {
      window.removeEventListener("apsis:open-scene", onScene);
      window.removeEventListener("apsis:open-panel", onPanel);
      window.removeEventListener("apsis:close-all", onClose);
      window.removeEventListener("apsis:orbit-reached", onOrbit);
      window.removeEventListener("apsis:fabric-changed", onFabric);
      window.removeEventListener("apsis:quest-done", onQuest);
      window.removeEventListener("apsis:journey", onJourney);
    };
  }, [openTo]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Esc: panel -> menu -> back to the zoom
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.documentElement.dataset.apsisClassroom === "true" || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const t = e.target as HTMLElement | null;
      const textual = t && ((t.tagName === "INPUT" && /^(text|search|email|url|number|password|)$/i.test((t as HTMLInputElement).type)) || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (textual) return;
      if (panelId) setPanelId(null);
      else if (menu) setMenu(false);
      else if (cur.current !== "world") openTo("world");
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [panelId, menu, openTo]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
    if (handoffTimer.current) clearTimeout(handoffTimer.current);
  }, []);

  if (scenes.length + panels.length === 0) return null;
  const panel = panels.find((p) => p.id === panelId);
  const here = cur.current;
  const doneCount = QUESTS.filter((q) => quests.done[q.id]).length;
  const row = "flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2.5 text-left text-sm hover:bg-surface-2";
  const toggleFabric = () => {
    const on = !fabricState.on;
    setFabric(on);
    noteQuest({ type: "fabric", on });
    if (on && cur.current !== "sandbox") openTo("sandbox");
  };
  const groups = EXPLORE_GROUPS.filter((g) => g.id !== "more")
    .map((g) => ({ ...g, scenes: scenes.filter((s) => groupOf(s.id) === g.id), panels: panels.filter((p) => groupOf(p.id) === g.id && !HIDDEN_PANELS.has(p.id)) }))
    .filter((g) => g.scenes.length + g.panels.length > 0);
  const showMenuButton = here === "world" || here === "sandbox";

  return (
    <>
      {layers.length > 0 ? (
        <div className={`${here === "sandbox" ? "" : "apsis-stars bg-black"} pointer-events-none fixed inset-0 z-50 ${here === "sandbox" ? "bg-black/0" : ""}`} data-apsis-scenes>
          {layers.map((l) => {
            const leaving = l.anim.includes("leave");
            if (l.id === "world") {
              return (
                <div key="world" className="apsis-layer absolute inset-0 bg-black" data-anim={l.anim || undefined} data-apsis-paused={leaving ? "true" : "false"} data-world style={{ pointerEvents: leaving ? "none" : "auto" }}>
                  <ZoomWorld clean={clean} startRung={worldRung.current} jump={jump} onSettle={onSettle} onMenu={() => setMenu(true)} />
                </div>
              );
            }
            const s = scenes.find((x) => x.id === l.id);
            if (!s) return null;
            return (
              <div key={l.id} className="apsis-layer absolute inset-0 bg-black" data-anim={l.anim || undefined} data-apsis-paused={leaving ? "true" : "false"} data-scene={l.id} style={{ pointerEvents: leaving ? "none" : "auto" }}>
                <s.Component onExit={() => openTo("world")} entry={entry?.kind === "scene" && entry.id === l.id ? entry : undefined} />
              </div>
            );
          })}
        </div>
      ) : null}

      {showMenuButton ? (
        <div className={`pointer-events-auto fixed z-[60] flex gap-2 ${here === "sandbox" ? "left-3 top-[42%] flex-row-reverse items-start" : "bottom-3 left-3 flex-col items-start"}`} data-apsis-explore>
          {menu ? (
            <div role="menu" aria-label="Menu" className="flex max-h-[72vh] w-[min(300px,calc(100vw-1.5rem))] flex-col gap-0.5 overflow-y-auto rounded-2xl border border-border bg-surface/95 p-1.5 backdrop-blur" style={here === "sandbox" ? { maxHeight: "calc(58vh - 1.5rem)" } : undefined}>
              {here === "sandbox" ? <button type="button" className={row} onClick={() => openTo("world")}>← Back to the zoom</button> : null}
              <button type="button" className={row} onClick={() => openTo("launch-scene", { full: true })}>
                <span>Starships</span><span className="text-xs text-muted">pick one, pick a mission, watch</span>
              </button>
              <button type="button" className={row} onClick={() => openTo("journeys:scene", { full: true })}>
                <span>Journeys</span><span className="text-xs text-muted">reach the Moon and planets</span>
              </button>
              <button type="button" className={row} onClick={() => { if (here !== "sandbox") openTo("sandbox"); else setMenu(false); }}>
                <span>Drop things</span><span className="text-xs text-muted">stars, planets, holes</span>
              </button>
              <button type="button" className={row} onClick={toggleFabric} aria-pressed={fabric}>
                <span>Spacetime fabric</span><span className={`text-xs ${fabric ? "text-primary" : "text-muted"}`}>{fabric ? "on" : "off"}</span>
              </button>
              <details className="rounded-lg">
                <summary className={`${row} cursor-pointer list-none`}><span>Missions</span><span className="text-xs text-muted">{doneCount}/{QUESTS.length}</span></summary>
                <ul className="mb-1 flex flex-col gap-0.5 px-2.5 text-sm">
                  {QUESTS.map((q) => (
                    <li key={q.id} className={quests.done[q.id] ? "text-muted line-through" : ""}>
                      {quests.done[q.id] ? "✓ " : "○ "}{q.title}
                      {quests.done[q.id] ? null : <span className="block ps-4 text-xs text-muted">{q.hint}</span>}
                    </li>
                  ))}
                </ul>
              </details>
              <div className="flex flex-wrap gap-1 px-1.5 py-1">
                {SCALE_LADDER.map((r) => (
                  <button key={r.id} type="button" className="min-h-11 rounded-full border border-border px-3 text-xs hover:bg-surface-2" onClick={() => openTo(r.scene)}>{r.label}</button>
                ))}
              </div>
              {here === "world" ? (
                <button type="button" className={row} onClick={() => setClean((v) => !v)} aria-pressed={!clean}>
                  <span>Scene controls</span><span className="text-xs text-muted">{clean ? "hidden" : "shown"}</span>
                </button>
              ) : null}
              <details className="rounded-lg">
                <summary className={`${row} cursor-pointer list-none`}><span>More</span><span className="text-xs text-muted">labs, codex, settings</span></summary>
                <div className="flex flex-col gap-1.5 px-1 pb-1">
                  {groups.map((g) => (
                    <section key={g.id} aria-label={g.label} className="flex flex-col">
                      <h3 className="px-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted" title={g.hint}>{g.label}</h3>
                      {g.scenes.map((s) => (
                        <button key={s.id} type="button" className={row} onClick={() => openTo(s.id, { full: true })}>{s.title}</button>
                      ))}
                      {g.panels.map((p) => (
                        <button key={p.id} type="button" className={row} onClick={() => { setPanelId(p.id); setMenu(false); }}>{p.title}</button>
                      ))}
                    </section>
                  ))}
                </div>
              </details>
            </div>
          ) : null}
          <div className="flex flex-col gap-2">
            <button type="button" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)} className="size-11 rounded-full border border-border bg-surface/70 text-xl leading-none backdrop-blur hover:bg-surface-2">
              {menu ? "×" : "⋯"}
            </button>
            {here === "sandbox" ? (
              <button type="button" aria-label="Back to the zoom" title="Back to the zoom" onClick={() => openTo("world")} className="size-11 rounded-full border border-border bg-surface/70 text-lg leading-none backdrop-blur hover:bg-surface-2">←</button>
            ) : null}
          </div>
        </div>
      ) : null}

      {toast ? <div role="status" className="pointer-events-none fixed inset-x-0 bottom-20 z-[70] flex justify-center"><span className="rounded-full border border-primary/40 bg-surface/90 px-4 py-2 text-sm backdrop-blur">{toast}</span></div> : null}

      {panel ? (
        <aside className="fixed right-0 top-0 z-[68] h-full w-[min(400px,100vw)] overflow-y-auto border-l border-border bg-surface p-3" data-apsis-panel={panel.id}>
          <panel.Component onClose={() => setPanelId(null)} />
        </aside>
      ) : null}
    </>
  );
}

declare global {
  interface Window {
    __apsisOrbitHandoff?: unknown;
    __apsisZ?: number;
    __apsisCosmos?: { l: number; ox: number; oy: number; hit: (id: string) => { x: number; y: number } | undefined; ids?: () => string[] };
    __apsisIds?: { scenes: string[]; panels: string[] };
    __apsisEntry?: { id: string; from: string | null; direction: "in" | "out" | "none" };
  }
}
