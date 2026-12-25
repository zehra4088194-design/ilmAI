import type { ComponentType } from "react";
import type { PresetDef } from "@/lib/sim/constants";
import type { Level } from "@/lib/sim/levels";
import type { ProjectTarget } from "./project-entry";

export type CodexEntry = {
  id: string; // unique, prefixed with the module id, e.g. "solar:jupiter"
  title: string;
  category: string; // "Stars", "Planets", "Spacecraft", "Galaxies", "Physics", ...
  body: string;
  facts?: string[];
};

/** A full-screen, self-contained view with its own canvas/loop (galaxy, universe, relativity lab...). */
export type SceneDef = {
  id: string;
  title: string;
  scaleLabel: string; // e.g. "10^21 m"
  Component: ComponentType<{ onExit: () => void; entry?: ProjectTarget }>;
};

/** A side drawer panel (atlas, codex, settings...). */
export type PanelDef = {
  id: string;
  title: string;
  Component: ComponentType<{ onClose: () => void }>;
};

export type ModuleDef = {
  id: string;
  title: string;
  codex?: CodexEntry[];
  presets?: PresetDef[]; // ids must be prefixed with the module id
  levels?: Level[]; // ids must be prefixed with the module id
  scenes?: SceneDef[];
  panels?: PanelDef[];
};
