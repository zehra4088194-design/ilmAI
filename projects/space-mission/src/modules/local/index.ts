import type { ModuleDef } from "../types";
import LocalScene from "@/components/modules/local/local-scene";
import { CODEX } from "./codex";

// The missing rung between the Solar System and the Milky Way: heliosphere, the far-travelling probes (Voyager 1 and 2,
// Pioneers, New Horizons), the Oort cloud and the nearest stars.
const def: ModuleDef = {
  id: "local",
  title: "Beyond the planets",
  codex: CODEX,
  scenes: [{ id: "local:scene", title: "Beyond the planets: Voyager and the nearest stars", scaleLabel: "10^14 to 10^17 m", Component: LocalScene }],
};
export default def;
