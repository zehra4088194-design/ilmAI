import { useState } from "react";
import { Btn, Chips, useReducedMotion } from "./ui";
import { OrbitTab } from "./orbit-tab";
import { TransfersTab } from "./transfers-tab";
import { LagrangeTab } from "./lagrange-tab";
import { TidesTab } from "./tides-tab";
import { ResonanceTab } from "./resonance-tab";
import { ChaosTab } from "./chaos-tab";
import { MissionsTab } from "./missions-tab";

type Tab = "orbit" | "transfer" | "lagrange" | "tides" | "resonance" | "chaos" | "missions";
const TABS: { id: Tab; label: string }[] = [
  { id: "orbit", label: "Kepler & conics" },
  { id: "transfer", label: "Transfers" },
  { id: "lagrange", label: "Lagrange & Roche" },
  { id: "tides", label: "Tides & Kozai" },
  { id: "resonance", label: "Resonances" },
  { id: "chaos", label: "Chaos & N-body" },
  { id: "missions", label: "Missions" },
];

/** Full-screen orbital mechanics and classical physics lab. */
export function OrbmechScene({ onExit }: { onExit: () => void }) {
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>("orbit");
  const [paused, setPaused] = useState<boolean | null>(null);
  const playing = paused === null ? !reduced : !paused;
  return (
    <div className="flex h-full w-full flex-col bg-bg text-fg">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-2 py-1.5">
        <h1 className="text-sm font-medium">Orbital mechanics lab</h1>
        <div className="ml-auto flex gap-1.5">
          <Btn onClick={() => setPaused(playing)}>{playing ? "Pause" : "Play"}</Btn>
          <Btn onClick={onExit}>Exit</Btn>
        </div>
        <div className="w-full">
          <Chips value={tab} options={TABS} onChange={setTab} />
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-y-auto p-2">
        {tab === "orbit" ? <OrbitTab playing={playing} /> : null}
        {tab === "transfer" ? <TransfersTab playing={playing} /> : null}
        {tab === "lagrange" ? <LagrangeTab playing={playing} /> : null}
        {tab === "tides" ? <TidesTab playing={playing} /> : null}
        {tab === "resonance" ? <ResonanceTab playing={playing} /> : null}
        {tab === "chaos" ? <ChaosTab playing={playing} /> : null}
        {tab === "missions" ? <MissionsTab playing={playing} /> : null}
        <p className="mt-3 text-[11px] text-muted">Simplified two- and three-body models (point masses, planar, coplanar circular orbits unless stated). Values are standard published constants, rounded; they are approximate as of 2026.</p>
      </main>
    </div>
  );
}
