import { lazy } from "react";
import type { ModuleDef } from "../types";
import { GALAXY_CODEX } from "./codex";

// Scene id and codex ids are all prefixed "galaxy:". The scene is lazy-loaded so the main app bundle stays small.
const GalaxyScene = lazy(() => import("@/components/modules/galaxy/galaxy-scene"));
import { Suspense, createElement } from "react";
const Component = ({ onExit }: { onExit: () => void }) =>
  createElement(
    Suspense,
    {
      fallback: createElement(
        "div",
        { className: "grid h-full place-items-center text-muted" },
        "Loading the galaxy…",
      ),
    },
    createElement(GalaxyScene, { onExit }),
  );

const def: ModuleDef = {
  id: "galaxy",
  title: "Milky Way",
  codex: GALAXY_CODEX,
  scenes: [{ id: "galaxy:milky-way", title: "Milky Way", scaleLabel: "10^21 m", Component }],
};
export default def;
