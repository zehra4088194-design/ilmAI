import type { ModuleDef } from "../types";
import OrbitScene from "@/components/modules/orbit/orbit-scene";
import { ORBIT_CODEX } from "./codex.ts";

const def: ModuleDef = {
  id: "orbit",
  title: "Earth orbit & spaceship",
  codex: ORBIT_CODEX,
  scenes: [
    {
      id: "orbit:earth-orbit",
      title: "Earth orbit & playable spaceship",
      scaleLabel: "10^4 – 10^8 m",
      Component: OrbitScene,
    },
  ],
};

export default def;
