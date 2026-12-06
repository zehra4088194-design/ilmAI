import type { ModuleDef } from "./types";
import { validateModules } from "./validate";

// Auto-discovers src/modules/<id>/index.ts (default export = ModuleDef). Just add a folder.
const found = import.meta.glob("./*/index.ts", { eager: true }) as Record<string, { default: ModuleDef }>;

export const MODULES: ModuleDef[] = Object.values(found).map((m) => m.default);

// Duplicate ids are a build-time bug: fail loudly (dev and prod) instead of silently shadowing.
const problems = validateModules(MODULES);
if (problems.length) throw new Error(`Apsis module registry invalid:\n${problems.join("\n")}`);

export const allCodex = () => MODULES.flatMap((m) => m.codex ?? []);
export const allPresets = () => MODULES.flatMap((m) => m.presets ?? []);
export const allLevels = () => MODULES.flatMap((m) => m.levels ?? []);
export const allScenes = () => MODULES.flatMap((m) => m.scenes ?? []);
export const allPanels = () => MODULES.flatMap((m) => m.panels ?? []);
