import type { ModuleDef } from "../types";
import { allCraftCodex } from "./codex.ts";
import { AtlasPanel } from "../../components/modules/craft/atlas-panel";
import { MissionMap } from "../../components/modules/craft/mission-map";

const def: ModuleDef = {
  id: "craft",
  title: "Spacecraft Atlas",
  codex: allCraftCodex,
  panels: [{ id: "craft:atlas", title: "Spacecraft Atlas", Component: AtlasPanel }],
  scenes: [{ id: "craft:mission-map", title: "Mission Map", scaleLabel: "0.4\u2013200 AU", Component: MissionMap }],
};
export default def;
export { drawCraft, SPRITE_FAMILIES } from "./draw-craft.ts";
