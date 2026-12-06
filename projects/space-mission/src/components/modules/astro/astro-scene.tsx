import { useCallback, useEffect, useState } from "react";
import { evaluateMissions, initialMissionState, MISSIONS, readMissionProgress, type MissionId, type MissionState } from "@/modules/astro/missions";
import type { PhaseId } from "@/modules/astro/physics";
import { HrView } from "./hr-view";
import { FusionView } from "./fusion-view";
import { LimitsView } from "./limits-view";
import { SunView } from "./sun-view";
import { BirthView } from "./birth-view";
import { MissionsView, type TabId } from "./missions-view";

const TABS: Array<[TabId, string]> = [["hr", "HR diagram"], ["fusion", "Fusion & elements"], ["limits", "Limits"], ["sun", "The Sun"], ["birth", "Star birth"], ["missions", "Missions"]];
const STORE = "astro:missions-done";

function loadDone(): Partial<Record<MissionId, boolean>> {
  try { return readMissionProgress(window.localStorage.getItem(STORE)); } catch { return {}; }
}

/** Full-screen "Stellar astrophysics and the Sun" scene (module id: astro). Each tab owns its own canvas and loop. */
export default function AstroScene({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState<TabId>("hr");
  const [ms, setMs] = useState<MissionState>(initialMissionState);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => { const d = loadDone(); setMs((s) => ({ ...s, done: d })); }, []);

  const onPhase = useCallback((phase: PhaseId, mass: number) => {
    setMs((s) => {
      if (s.hrMass !== mass) return { ...s, hrMass: mass, hrPhases: [phase] };
      return s.hrPhases.includes(phase) ? s : { ...s, hrPhases: [...s.hrPhases, phase] };
    });
  }, []);
  const onIron = useCallback((mass: number, stages: number) => setMs((s) => (s.ironMass === mass && s.ironStage === stages ? s : { ...s, ironMass: mass, ironStage: stages })), []);
  const onWd = useCallback((mass: number, exploded: boolean) => setMs((s) => (s.wdMass === mass && s.wdExploded === exploded ? s : { ...s, wdMass: mass, wdExploded: exploded })), []);
  const onFlare = useCallback((c: number, a: number) => setMs((s) => (s.flareCorrect === c && s.flareAnswered === a ? s : { ...s, flareCorrect: c, flareAnswered: a })), []);

  useEffect(() => {
    const ev = evaluateMissions(ms);
    const fresh = MISSIONS.filter((m) => ev[m.id] && !ms.done[m.id]);
    if (fresh.length === 0) return;
    const done = { ...ms.done };
    for (const m of fresh) done[m.id] = true;
    setMs((s) => ({ ...s, done }));
    setToast(`Mission complete: ${fresh[0].title}`);
    try { window.localStorage.setItem(STORE, JSON.stringify(done)); } catch { /* storage unavailable */ }
  }, [ms]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const doneCount = MISSIONS.filter((m) => ms.done[m.id]).length;
  return (
    <div className="relative flex h-full flex-col bg-bg text-fg">
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 pb-1.5 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button type="button" className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm hover:border-primary/40" onClick={onExit} aria-label="Exit stellar astrophysics">← Exit</button>
        <h1 className="min-w-0 flex-1 truncate text-sm font-semibold" style={{ fontFamily: "var(--font-display)" }}>Stars &amp; the Sun</h1>
        <span className="text-xs text-muted">{doneCount}/{MISSIONS.length} ✓</span>
      </header>
      <nav className="chip-row shrink-0 gap-1.5 border-b border-border bg-surface px-3 py-1.5" aria-label="Sections">
        {TABS.map(([id, name]) => (
          <button key={id} type="button" aria-current={tab === id} className={`min-h-11 min-w-11 shrink-0 rounded-lg border px-2.5 text-sm ${tab === id ? "border-primary bg-primary/10 text-primary" : "border-border bg-surface-2 hover:border-primary/40"}`} onClick={() => setTab(id)}>{name}</button>
        ))}
      </nav>
      <main className="min-h-0 flex-1">
        {tab === "hr" ? <HrView onPhase={onPhase} /> : null}
        {tab === "fusion" ? <FusionView onIron={onIron} /> : null}
        {tab === "limits" ? <LimitsView onWd={onWd} /> : null}
        {tab === "sun" ? <SunView onFlare={onFlare} /> : null}
        {tab === "birth" ? <BirthView /> : null}
        {tab === "missions" ? <MissionsView state={ms} done={ms.done} go={setTab} /> : null}
      </main>
      {toast ? <div role="status" className="pointer-events-none absolute left-1/2 top-24 z-10 -translate-x-1/2 rounded-xl border border-primary/60 bg-surface px-4 py-2 text-sm text-primary shadow-lg">{toast}</div> : null}
    </div>
  );
}
