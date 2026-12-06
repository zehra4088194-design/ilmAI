import type { ModuleDef } from "../types.ts";
import { CODEX } from "./codex.ts";
import { PlanetSciScene } from "@/components/modules/planetsci/planetsci-scene";
import { PlanetSciPanel } from "@/components/modules/planetsci/planetsci-panel";

// Missions are self-contained inside the scene (they do not use the star-sandbox engine), so no `levels` are exported.
const def: ModuleDef = {
  id: "planetsci",
  title: "Planetary science, climate and impacts",
  codex: CODEX,
  scenes: [{ id: "planetsci:scene", title: "Planet Lab", scaleLabel: "10^6 - 10^8 m", Component: PlanetSciScene }],
  panels: [{ id: "planetsci:panel", title: "Planetary science tools", Component: PlanetSciPanel }],
};
export default def;
