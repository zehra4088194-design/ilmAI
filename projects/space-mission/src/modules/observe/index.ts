import { createElement, lazy, Suspense, type ComponentType } from "react";
import type { ModuleDef } from "../types";
import { CODEX } from "./codex";

// The scene/panel UIs are lazy so the module adds almost nothing to the initial bundle.
// The dock does not provide a Suspense boundary, so each wrapper brings its own.
const LazyScene = lazy(() => import("@/components/modules/observe/observe-scene"));
const LazyPanel = lazy(() => import("@/components/modules/observe/observe-panel"));
const loading = createElement("div", { className: "p-4 text-sm text-muted" }, "Loading…");

const Scene: ComponentType<{ onExit: () => void }> = (props) =>
  createElement(Suspense, { fallback: loading }, createElement(LazyScene, props));
const Panel: ComponentType<{ onClose: () => void }> = (props) =>
  createElement(Suspense, { fallback: loading }, createElement(LazyPanel, props));

const def: ModuleDef = {
  id: "observe",
  title: "How we know: light, waves and observation",
  codex: CODEX,
  scenes: [{ id: "observe:how-we-know", title: "How we know: light & observation", scaleLabel: "γ-rays → radio", Component: Scene }],
  panels: [{ id: "observe:toolkit", title: "Observer's toolkit (calculators)", Component: Panel }],
};
export default def;
