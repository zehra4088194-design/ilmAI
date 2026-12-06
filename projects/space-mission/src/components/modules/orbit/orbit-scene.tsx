import { useState } from "react";
import { MU_EARTH, R_EARTH } from "@/modules/orbit/constants";
import { report } from "@/modules/campaign/events";
import ExploreView from "./explore-view";
import FlyView, { type FlyInit } from "./fly-view";
import LaunchView from "./launch-view";
import ReentryView from "./reentry-view";

type Mode = "explore" | "fly" | "launch" | "reentry";
const TABS: { id: Mode; label: string }[] = [
  { id: "explore", label: "Explore" },
  { id: "fly", label: "Fly" },
  { id: "launch", label: "Launch" },
  { id: "reentry", label: "Re-entry" },
];

// [merge:launch] The Rocket Launch scene broadcasts apsis:orbit-reached; the dock opens this scene and leaves the detail here.
type Handoff = { altKm: number; incDeg?: number; ecc?: number; vehicle?: string };
function takeHandoff(): FlyInit {
  if (typeof window === "undefined") return null;
  const h = window.__apsisOrbitHandoff as Handoff | undefined;
  window.__apsisOrbitHandoff = undefined;
  if (!h || !Number.isFinite(h.altKm)) return null;
  const r = R_EARTH + Math.max(150, h.altKm); // circular-orbit state at the reported altitude (km, km/s)
  report("launch", { craft: h.vehicle ?? "rocket" });
  return { x: r, y: 0, vx: 0, vy: Math.sqrt(MU_EARTH / r) };
}

/** Earth orbit and playable spaceship: full-screen scene with four linked views. */
export default function OrbitScene({ onExit }: { onExit: () => void }) {
  const [handoff] = useState<FlyInit>(takeHandoff);
  const [mode, setMode] = useState<Mode>(handoff ? "fly" : "explore");
  const [flyInit, setFlyInit] = useState<FlyInit>(handoff);
  const [entryInit, setEntryInit] = useState<FlyInit>(null);
  const [key, setKey] = useState(0); // remount fly/reentry views when handed new state

  return (
    <div className="fixed inset-0 z-40 bg-bg text-fg">
      {mode === "explore" && <ExploreView />}
      {mode === "fly" && (
        <FlyView
          key={`fly${key}`}
          init={flyInit}
          onSwitch={(_m, s) => {
            setEntryInit(s);
            setKey((k) => k + 1);
            setMode("reentry");
          }}
        />
      )}
      {mode === "launch" && (
        <LaunchView
          onOrbit={(s) => {
            setFlyInit(s);
            setKey((k) => k + 1);
            setMode("fly");
          }}
        />
      )}
      {mode === "reentry" && <ReentryView key={`re${key}`} init={entryInit} />}

      <div data-hud="1" className="absolute inset-x-0 top-0 flex items-center gap-2 border-b border-border bg-surface/85 px-2 py-1.5 backdrop-blur">
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit Earth orbit"
          className="min-h-11 rounded-md border border-border bg-surface-2 px-3 text-xs font-medium hover:border-primary"
        >
          ← Exit
        </button>
        <div className="flex flex-1 gap-1 overflow-x-auto">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                if (t.id === mode) return;
                if (t.id === "reentry") setEntryInit(null);
                if (t.id === "fly" && mode !== "fly") setFlyInit(null);
                setKey((k) => k + 1);
                setMode(t.id);
              }}
              className={`min-h-11 min-w-11 shrink-0 rounded-md px-3 text-xs font-semibold ${mode === t.id ? "bg-primary text-primary-fg" : "text-muted hover:text-fg"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
