import { MISSIONS, HR_REQUIRED, type MissionId, type MissionState } from "@/modules/astro/missions";
import { BURN_STAGES } from "@/modules/astro/physics";

export type TabId = "hr" | "fusion" | "limits" | "sun" | "birth" | "missions";

export function MissionsView({ state, done, go }: { state: MissionState; done: Partial<Record<MissionId, boolean>>; go: (tab: TabId) => void }) {
  const progress: Record<MissionId, string> = {
    "astro:hr-walk": `${HR_REQUIRED.filter((p) => state.hrPhases.includes(p)).length}/${HR_REQUIRED.length} phases (${HR_REQUIRED.join(", ")})`,
    "astro:make-iron": `${Math.min(state.ironStage, BURN_STAGES.length)}/${BURN_STAGES.length} stages ignited at ${state.ironMass.toPrecision(2)} M☉`,
    "astro:chandrasekhar": `white dwarf at ${state.wdMass.toFixed(2)} M☉ ${state.wdExploded ? "(detonated)" : ""}`,
    "astro:predict-flare": `${state.flareCorrect}/${state.flareAnswered} correct (need 3 of 5)`,
  };
  const count = Object.values(done).filter(Boolean).length;
  return (
    <div className="h-full space-y-2 overflow-y-auto p-3">
      <p className="text-sm text-muted">{count}/{MISSIONS.length} complete. Each mission is played in its own tab.</p>
      {MISSIONS.map((m) => (
        <div key={m.id} className={`rounded-xl border p-3 ${done[m.id] ? "border-primary/60 bg-primary/10" : "border-border bg-surface"}`}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-sm font-semibold">{done[m.id] ? "✓ " : ""}{m.title}</h3>
            <button type="button" className="min-h-11 min-w-11 shrink-0 rounded-lg border border-border bg-surface-2 px-2.5 text-sm hover:border-primary/40" onClick={() => go(m.tab)}>{done[m.id] ? "Replay" : "Go"}</button>
          </div>
          <p className="mt-1 text-xs leading-snug">{m.brief}</p>
          <p className="mt-1 text-xs text-muted">{m.hint}</p>
          <p className="mt-1 text-xs text-primary">Progress: {progress[m.id]}</p>
        </div>
      ))}
    </div>
  );
}
