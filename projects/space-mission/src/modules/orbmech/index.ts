import type { ModuleDef } from "../types";
import { CODEX } from "./codex";
import { OrbmechScene } from "@/components/modules/orbmech/orbmech-scene";
import { OrbmechPanel } from "@/components/modules/orbmech/orbmech-panel";

const def: ModuleDef = {
  id: "orbmech",
  title: "Orbital mechanics lab",
  codex: CODEX,
  scenes: [{ id: "orbmech:lab", title: "Orbital mechanics lab", scaleLabel: "Kepler to chaos", Component: OrbmechScene }],
  panels: [{ id: "orbmech:formulas", title: "Orbital formulas", Component: OrbmechPanel }],
};
export default def;
