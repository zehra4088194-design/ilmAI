import { useState } from "react";
import { Chips } from "./ui";
import { WorldsView } from "./worlds-view";
import { EarthView } from "./earth-view";
import { ClimateView } from "./climate-view";
import { ImpactsView } from "./impacts-view";
import { DefenceView } from "./defence-view";
import { MoonView } from "./moon-view";
import { SkyView } from "./sky-view";
import { MissionsView } from "./missions-view";

const TABS = [
  { id: "worlds", label: "Worlds" }, { id: "earth", label: "Earth" }, { id: "climate", label: "Climate" }, { id: "impacts", label: "Impacts" },
  { id: "defence", label: "Defence" }, { id: "moon", label: "Moon" }, { id: "sky", label: "Sky & life" }, { id: "missions", label: "Missions" },
];
/** Full-screen Planet Lab: cutaways, climate, impacts, defence, Moon, small bodies, astrobiology and four missions. */
export function PlanetSciScene({ onExit }: { onExit: () => void }) {
  const [tab, setTab] = useState("worlds");
  return (
    <div className="flex h-full flex-col bg-bg text-fg">
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-2 py-2">
        <button type="button" onClick={onExit} className="min-h-11 min-w-11 rounded-lg border border-border bg-surface-2 px-3 text-sm hover:border-primary/40" aria-label="Exit Planet Lab">✕ Exit</button>
        <div className="min-w-0 flex-1"><Chips value={tab} onChange={setTab} items={TABS} /></div>
      </div>
      <div className="min-h-0 flex-1">
        {tab === "worlds" ? <WorldsView /> : tab === "earth" ? <EarthView /> : tab === "climate" ? <ClimateView /> : tab === "impacts" ? <ImpactsView /> : tab === "defence" ? <DefenceView /> : tab === "moon" ? <MoonView /> : tab === "sky" ? <SkyView /> : <MissionsView go={setTab} />}
      </div>
    </div>
  );
}
