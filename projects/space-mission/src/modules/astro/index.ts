import type { ModuleDef } from "../types";
import { ASTRO_CODEX } from "./codex";
import AstroScene from "@/components/modules/astro/astro-scene";
import AstroPanel from "@/components/modules/astro/astro-panel";

// Module "astro": stellar astrophysics and the Sun. Missions are scene-internal (see missions.ts), so no engine `levels` are exported.
const def: ModuleDef = {
  id: "astro",
  title: "Stellar astrophysics and the Sun",
  codex: ASTRO_CODEX,
  scenes: [{ id: "astro:scene", title: "Stars & the Sun (HR, fusion, limits)", scaleLabel: "10⁹–10¹³ m", Component: AstroScene }],
  panels: [{ id: "astro:codex-panel", title: "Stellar codex & limits", Component: AstroPanel }],
};
export default def;
