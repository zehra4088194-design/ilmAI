// PresetDef list + spawn helper for the main sandbox (wired in by the merge session via the "solar:" id prefix).
import type { PresetDef, PresetId } from "../../lib/sim/constants.ts";
import type { Engine, Body } from "../../lib/sim/engine.ts";
import { BODIES, BODY_BY_ID } from "./data.ts";
import { spawnRealSolarSystem } from "./sim.ts";

export const REAL_SYSTEM_PRESET_ID = "solar:real-system";

const pid = (s: string) => s as PresetId;

export const PRESETS: PresetDef[] = [
  {
    id: pid(REAL_SYSTEM_PRESET_ID), label: "Real Solar System", mass: 18000, group: "systems", kind: "star", swatch: "#ffc857",
    hint: "Sun, 8 planets, 11 moons, 5 dwarf planets, belts, Halley (scaled)", form: "ms", cls: "G", color: "#ffc857",
  },
  ...BODIES.filter((b) => b.cls !== "star").map<PresetDef>((b) => ({
    id: pid(`solar:${b.id}`), label: b.name, mass: b.mass,
    group: b.cls === "planet" || b.cls === "dwarf" ? "planets" : "bodies",
    kind: "rock", swatch: b.color, hint: b.hint, form: "rock", planet: b.planet ?? "debris", color: b.color,
  })),
];

/** Spawn a solar preset at (x, y) with the player's fling velocity. Returns the new bodies. */
export function spawnPreset(engine: Engine, id: string, x: number, y: number, vx = 0, vy = 0): Body[] {
  if (id === REAL_SYSTEM_PRESET_ID) {
    return spawnRealSolarSystem(engine, { x, y, vx, vy }).bodies;
  }
  const def = BODY_BY_ID.get(id.replace(/^solar:/, ""));
  if (!def) return [];
  const b = engine.spawn({
    x, y, vx, vy, mass: def.mass, color: def.color, kind: def.cls === "star" ? "star" : "rock", form: "rock", planet: def.planet,
  });
  if (!b) return [];
  b.radius = def.radius;
  return [b];
}
