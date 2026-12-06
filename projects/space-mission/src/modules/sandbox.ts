// Bridges module registry outputs into the main star sandbox (presets, missions, custom spawns, discovery).
import { registerExtraPresets, allSandboxPresets, type PresetDef } from "@/lib/sim/constants";
import { LEVELS as BASE_LEVELS, type Level } from "@/lib/sim/levels";
import type { Engine, Body } from "@/lib/sim/engine";
import { allCodex, allLevels, allPresets } from "./registry";
import { spawnPreset as spawnSolarPreset } from "./solar/presets";
import { discover } from "./codex/events";
import { report } from "./campaign/events";
import { noteQuest } from "./quests";
import { fabricState } from "@/lib/sim/fabric";

registerExtraPresets(allPresets());

export const sandboxPresets = (): readonly PresetDef[] => allSandboxPresets();

/** Base missions first, then module missions (ids unique; later duplicates dropped). */
export const SANDBOX_LEVELS: Level[] = (() => {
  const seen = new Set<string>();
  return [...BASE_LEVELS, ...allLevels()].filter((l) => (seen.has(l.id) ? false : (seen.add(l.id), true)));
})();

/** Presets that need more than a plain engine.spawn. Returns null when the preset is generic. */
export function customSpawn(id: string, engine: Engine, x: number, y: number, vx: number, vy: number): Body[] | null {
  if (id.startsWith("solar:")) return spawnSolarPreset(engine, id, x, y, vx, vy);
  return null;
}

let _ids: Set<string> | null = null;
const codexIds = () => (_ids ??= new Set(allCodex().map((c) => c.id)));

/** Every module reports a spawn the same way: Codex unlock + Campaign counter. */
export function noteSpawn(presetId: string): void {
  const mod = presetId.includes(":") ? presetId.split(":")[0]! : "sandbox";
  if (codexIds().has(presetId)) discover(presetId);
  report("spawn", { id: presetId, kind: mod });
  noteQuest({ type: "spawn", fabric: fabricState.on });
}
