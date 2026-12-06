import type { PresetDef, PresetId } from "../../lib/sim/constants.ts";

/**
 * Single-body presets for exoplanet archetypes and a few special stars.
 * ids are prefixed "deep:". The core UI reads PRESETS only until the merge session wires allPresets();
 * ids are cast because PresetId is a closed union in the shared file (see MODULE_deep.md).
 */
const id = (s: string) => `deep:${s}` as unknown as PresetId;

export const DEEP_PRESETS: PresetDef[] = [
  { id: id("hot-jupiter"), label: "Hot Jupiter", mass: 2600, group: "planets", kind: "rock", planet: "gas", color: "#e8a35a", swatch: "#e8a35a", hint: "Gas giant. Park it very close to a star, like 51 Pegasi b" },
  { id: id("super-earth"), label: "Super-Earth", mass: 900, group: "planets", kind: "rock", planet: "rocky", color: "#7fb8a4", swatch: "#7fb8a4", hint: "Rocky world bigger than Earth, the most common kind found" },
  { id: id("mini-neptune"), label: "Mini-Neptune", mass: 1100, group: "planets", kind: "rock", planet: "ice", color: "#7aa6e0", swatch: "#7aa6e0", hint: "Small gas world with a thick envelope" },
  { id: id("lava-world"), label: "Lava world", mass: 700, group: "planets", kind: "rock", planet: "rocky", color: "#ff6a2a", swatch: "#ff6a2a", hint: "Molten rock like 55 Cancri e. Orbit it close to a star" },
  { id: id("rogue-planet"), label: "Rogue planet", mass: 1800, group: "planets", kind: "rock", planet: "gas", color: "#a8554b", swatch: "#a8554b", hint: "A planet with no star. Throw it into the dark" },
  { id: id("trappist-star"), label: "TRAPPIST-1 star", mass: 1616, group: "stars", kind: "star", form: "ms", cls: "M", color: "#ff7a4a", swatch: "#ff7a4a", hint: "Ultracool dwarf, 0.09 M☉. Seven Earth-size worlds orbit the real one" },
  { id: id("proxima"), label: "Proxima-like", mass: 2196, group: "stars", kind: "star", form: "ms", cls: "M", color: "#ff7a4a", swatch: "#ff6a3c", hint: "Red dwarf, 0.12 M☉, a flare star" },
  { id: id("white-dwarf"), label: "White dwarf", mass: 10000, group: "stars", kind: "star", form: "wd", color: "#dfe9ff", swatch: "#dfe9ff", hint: "Earth-sized stellar ember, like the host of WD 1856 b" },
];
