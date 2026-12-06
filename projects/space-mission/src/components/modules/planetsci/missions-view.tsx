import { MISSIONS } from "@/modules/planetsci/missions";
import { resetMissions, useMissionsDone } from "./mission-store";
import { Btn, Note } from "./ui";

export function MissionsView({ go }: { go: (tab: string) => void }) {
  const done = useMissionsDone();
  return (
    <div className="h-full overflow-y-auto p-3">
      <div className="mx-auto max-w-2xl space-y-2">
        <div className="text-sm text-muted">{done.length} / {MISSIONS.length} complete</div>
        {MISSIONS.map((m) => {
          const ok = done.includes(m.id);
          return (
            <div key={m.id} className={`rounded-xl border p-3 ${ok ? "border-giant/60 bg-giant/10" : "border-border bg-surface-2"}`}>
              <div className="flex items-center justify-between gap-2"><div className="font-medium">{ok ? "✓ " : ""}{m.title}</div><Btn onClick={() => go(m.tab)}>Go</Btn></div>
              <p className="mt-1 text-xs">{m.brief}</p>
              <p className="mt-1 text-xs text-muted">Hint: {m.hint}</p>
            </div>
          );
        })}
        <Note>Progress is stored in this browser only.</Note>
        <Btn onClick={resetMissions}>Reset progress</Btn>
      </div>
    </div>
  );
}
