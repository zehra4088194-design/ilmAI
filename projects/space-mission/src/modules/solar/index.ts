import type { ModuleDef } from "../types";
import SolarScene from "@/components/modules/solar/solar-scene";
import { CODEX } from "./codex";
import { PRESETS } from "./presets";
import { LEVELS } from "./levels";

const def: ModuleDef = {
  id: "solar",
  title: "Real Solar System",
  codex: CODEX,
  presets: PRESETS,
  levels: LEVELS,
  scenes: [{ id: "solar:scene", title: "Real Solar System", scaleLabel: "10^13 m", Component: SolarScene }],
};
export default def;

export { spawnRealSolarSystem, spawnBodyWithParents } from "./sim";
export { spawnPreset } from "./presets";
