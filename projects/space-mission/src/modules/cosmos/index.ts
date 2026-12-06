import type { ModuleDef } from "../types";
import { CODEX } from "./codex.ts";
import { CosmosScene } from "@/components/modules/cosmos/cosmos-scene";
import { TimelineScene } from "@/components/modules/cosmos/timeline-scene";

const def: ModuleDef = {
  id: "cosmos",
  title: "Local Group to Observable Universe",
  codex: CODEX,
  scenes: [
    { id: "cosmos:universe", title: "Universe Atlas", scaleLabel: "10^22 – 10^27 m", Component: CosmosScene },
    { id: "cosmos:timeline", title: "Cosmic Timeline", scaleLabel: "10^-44 s – 10^108 s", Component: TimelineScene },
  ],
};
export default def;
