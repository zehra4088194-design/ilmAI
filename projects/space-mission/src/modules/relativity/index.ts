import { lazy, createElement, Suspense, type ComponentType } from "react";
import type { ModuleDef } from "../types";
import type { ProjectTarget } from "../project-entry";
import { CODEX } from "./codex";

const Lab = lazy(() => import("@/components/modules/relativity/relativity-lab"));
const Scene: ComponentType<{ onExit: () => void; entry?: ProjectTarget }> = ({ onExit, entry }) =>
  createElement(Suspense, { fallback: createElement("div", { className: "p-4 text-sm text-muted" }, "Loading Relativity Lab…") }, createElement(Lab, { onExit, entry }));

const def: ModuleDef = {
  id: "relativity",
  title: "Relativity Lab",
  codex: CODEX,
  scenes: [{ id: "relativity:lab", title: "Relativity Lab", scaleLabel: "spacetime", Component: Scene }],
};
export default def;
