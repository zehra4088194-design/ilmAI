import { splitComponent } from "@/components/modules/deep/lazy";
import type { ModuleDef } from "../types";
import { DEEP_CODEX } from "./codex";
import { DEEP_PRESETS } from "./presets";
import { DEEP_LEVELS } from "./levels";

// Heavy scenes are code-split, each with its own Suspense boundary (the shared dock has none).
const AtlasScene = splitComponent<{ onExit: () => void }>(() => import("@/components/modules/deep/atlas-scene"), "Exoplanet Atlas");
const FormationScene = splitComponent<{ onExit: () => void }>(() => import("@/components/modules/deep/formation-scene"), "Planet Formation Lab");
const RocheScene = splitComponent<{ onExit: () => void }>(() => import("@/components/modules/deep/roche-scene"), "Roche Limit Lab");
const ZooScene = splitComponent<{ onExit: () => void }>(() => import("@/components/modules/deep/zoo-scene"), "Stellar Zoo");
const PhenomenaScene = splitComponent<{ onExit: () => void }>(() => import("@/components/modules/deep/phenomena-scene"), "Phenomena Theatre");
const MissionsScene = splitComponent<{ onExit: () => void }>(() => import("@/components/modules/deep/missions-scene"), "Exoplanet Missions");
const DrakePanel = splitComponent<{ onClose: () => void }>(() => import("@/components/modules/deep/drake-panel"), "Drake, Fermi and SETI");
const SandboxPanel = splitComponent<{ onClose: () => void }>(() => import("@/components/modules/deep/sandbox-panel"), "sandbox tools");

const def: ModuleDef = {
  id: "deep",
  title: "Exoplanets, stellar phenomena and famous objects",
  codex: DEEP_CODEX,
  presets: DEEP_PRESETS,
  levels: DEEP_LEVELS,
  scenes: [
    { id: "deep:atlas", title: "Exoplanet Atlas", scaleLabel: "0.01 to 6 AU", Component: AtlasScene },
    { id: "deep:formation", title: "Planet Formation Lab", scaleLabel: "0.03 to 120 AU", Component: FormationScene },
    { id: "deep:roche", title: "Roche Limit Lab", scaleLabel: "planet radii", Component: RocheScene },
    { id: "deep:zoo", title: "Stellar Zoo", scaleLabel: "0.01 to 1,400 R☉", Component: ZooScene },
    { id: "deep:phenomena", title: "Phenomena Theatre", scaleLabel: "ms to Gyr", Component: PhenomenaScene },
    { id: "deep:missions", title: "Exoplanet Missions", scaleLabel: "orbits", Component: MissionsScene },
  ],
  panels: [
    { id: "deep:drake", title: "Drake, Fermi and SETI", Component: DrakePanel },
    { id: "deep:sandbox", title: "Real systems in the sandbox", Component: SandboxPanel },
  ],
};

export default def;
