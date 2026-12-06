import { useEffect, useState } from "react";
import { BlackbodyTab } from "./tab-blackbody";
import { DetectTab } from "./tab-detect";
import { DistanceTab } from "./tab-distance";
import { InstrumentsTab } from "./tab-instruments";
import { LinesTab } from "./tab-lines";
import { MissionsTab } from "./tab-missions";
import { RedshiftTab } from "./tab-redshift";
import { SpectrumTab } from "./tab-spectrum";

const TABS = [
  { id: "spectrum", label: "Spectrum", C: SpectrumTab },
  { id: "heat", label: "Colour & heat", C: BlackbodyTab },
  { id: "lines", label: "Spectral lines", C: LinesTab },
  { id: "motion", label: "Redshift", C: RedshiftTab },
  { id: "distance", label: "Distances", C: DistanceTab },
  { id: "detect", label: "Exoplanets", C: DetectTab },
  { id: "tools", label: "Instruments", C: InstrumentsTab },
  { id: "missions", label: "Missions", C: MissionsTab },
] as const;

/** "How we know": full-screen scene. Everything astronomers learn comes from light and other messengers. */
export default function ObserveScene({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("spectrum");
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === "Escape") onExit(); };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onExit]);
  const Active = TABS.find((t) => t.id === tab)!.C;
  return (
    <div className="flex h-full flex-col bg-bg text-fg" style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)" }}>
      <header className="flex items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <button type="button" onClick={onExit} aria-label="Exit How we know" className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm hover:border-primary/40">← Exit</button>
        <div className="min-w-0">
          <h2 className="truncate font-display text-base font-semibold">How we know</h2>
          <p className="truncate text-xs text-muted">Light, waves and observation</p>
        </div>
      </header>
      <nav aria-label="Sections" className="flex gap-1 overflow-x-auto border-b border-border bg-surface px-2 py-1.5">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} aria-current={t.id === tab ? "page" : undefined}
            className={`min-h-11 min-w-11 shrink-0 rounded-lg px-3 text-sm ${t.id === tab ? "bg-primary font-medium text-primary-fg" : "text-muted hover:text-fg"}`}>
            {t.label}
          </button>
        ))}
      </nav>
      <main className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="mx-auto max-w-3xl pb-10"><Active /></div>
      </main>
    </div>
  );
}
