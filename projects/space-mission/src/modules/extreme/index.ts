import type { ModuleDef } from "../types";
import { codex } from "./codex.ts";
import { ExtremePanelEntry, ExtremeSceneEntry } from "@/components/modules/extreme/entry";

/** "Extreme and speculative physics". Scene = toy visualisations + Hawking mission; Panel = atlas, dark-matter compare, quizzes. */
const def: ModuleDef = {
  id: "extreme",
  title: "Extreme physics",
  codex,
  scenes: [{ id: "extreme:lab", title: "Extreme physics lab", scaleLabel: "toy illustrations", Component: ExtremeSceneEntry }],
  panels: [{ id: "extreme:atlas", title: "Extreme physics atlas", Component: ExtremePanelEntry }],
};
export default def;
