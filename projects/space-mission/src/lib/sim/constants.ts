import {
  BROWN_COLOR,
  BROWN_RADIUS,
  PLANET_COLOR,
  PROTO_COLOR,
  SOLAR,
  SPECTRAL,
  remnantRadius,
  type Form,
  type PlanetType,
  type SpectralClass,
} from "./stars.ts";

export { SOLAR };

/** Tuned so a star at ~250px has a ~12s circular orbit. Keep HUD copy in sync. */
export const G = 176;
export const SOFT = 10;
export const STEP = 1 / 200;
export const MAX_BODIES = 56;
export const TRAIL_CAP = 360;
/** World px/s imparted per screen pixel of drag. Zoom-independent feel. */
export const THROW_PER_PX = 1.22;
export const FLING_CAP = 1500;

export const STAR = "#e3a445";
export const INK = "#07090c";
export const BONE = "#e7e2d6";
export const CORAL = "#e36a4a";
export const MUTED = "#8d948c";

export const SWATCH = {
  mote: "#d5d0c4",
  moon: "#8eb6c6",
  world: "#d08a4c",
  giant: "#73967a",
  clay: "#c46b5a",
} as const;

export const ROCK_COLORS = [SWATCH.mote, SWATCH.moon, SWATCH.world, SWATCH.giant, SWATCH.clay];

export type BodyKind = "star" | "rock";

export type PresetGroup = "bodies" | "planets" | "stars" | "systems";
export type SystemId = "binary" | "triple" | "cluster";
export type BeltKind = "asteroid" | "kuiper";

export type PresetDef = {
  id: PresetId;
  label: string;
  mass: number;
  group: PresetGroup;
  kind: BodyKind;
  swatch: string;
  hint: string;
  form?: Form;
  cls?: SpectralClass;
  planet?: PlanetType;
  /** Fixed colour. Omitted = cycle the rock palette (legacy behaviour). */
  color?: string;
  system?: SystemId;
  belt?: BeltKind;
};

export type PresetId =
  | "comet"
  | "mote"
  | "moon"
  | "world"
  | "giant"
  | "star"
  | "neutron"
  | "hole"
  | "O"
  | "B"
  | "A"
  | "F"
  | "K"
  | "M"
  | "brown"
  | "proto"
  | "ocean"
  | "ice"
  | "dwarf"
  | "asteroid"
  | "kuiper"
  | "binary"
  | "triple"
  | "cluster";

const spec = (cls: SpectralClass, id: PresetId, label: string): PresetDef => ({
  id,
  label,
  mass: Math.round(SPECTRAL[cls].solar * SOLAR),
  group: "stars",
  kind: "star",
  form: "ms",
  cls,
  color: SPECTRAL[cls].color,
  swatch: SPECTRAL[cls].color,
  hint: `${cls}-class star, ${SPECTRAL[cls].solar} M☉, ${SPECTRAL[cls].name}`,
});

/** The first five entries keep their order: keys 1-5 select them. */
export const PRESETS: readonly PresetDef[] = [
  { id: "comet", label: "Comet", mass: 6, group: "bodies", kind: "rock", planet: "comet", swatch: "#bfe6ff", hint: "A light icy body" },
  { id: "mote", label: "Mote", mass: 22, group: "bodies", kind: "rock", planet: "debris", swatch: "#d5d0c4", hint: "A speck of rock" },
  { id: "moon", label: "Moon", mass: 110, group: "bodies", kind: "rock", planet: "moon", swatch: "#8eb6c6", hint: "A small moon" },
  { id: "world", label: "Rocky", mass: 480, group: "planets", kind: "rock", planet: "rocky", swatch: "#d08a4c", hint: "Rocky planet" },
  { id: "giant", label: "Gas giant", mass: 2600, group: "planets", kind: "rock", planet: "gas", color: PLANET_COLOR.gas, swatch: "#cfa26a", hint: "Gas giant with rings" },
  spec("O", "O", "O blue"),
  spec("B", "B", "B blue-white"),
  spec("A", "A", "A white"),
  spec("F", "F", "F cream"),
  { id: "star", label: "G Sun", mass: 18000, group: "stars", kind: "star", form: "ms", cls: "G", color: STAR, swatch: STAR, hint: "G-class star, 1 M☉, yellow" },
  spec("K", "K", "K orange"),
  spec("M", "M", "M red"),
  { id: "brown", label: "Brown dwarf", mass: 3800, group: "stars", kind: "rock", form: "brown", color: BROWN_COLOR, swatch: BROWN_COLOR, hint: "Failed star, ~60 Jupiters" },
  { id: "proto", label: "Protostar", mass: 18000, group: "stars", kind: "star", form: "protostar", cls: "G", color: PROTO_COLOR, swatch: PROTO_COLOR, hint: "Newborn 1 M☉ star. Raise the Epoch dial to watch it grow up" },
  { id: "neutron", label: "Neutron", mass: 60000, group: "stars", kind: "star", form: "neutron", swatch: "#9fd0ff", hint: "Neutron star, tiny and brutal" },
  { id: "hole", label: "Black hole", mass: 220000, group: "stars", kind: "star", form: "hole", swatch: "#000000", hint: "Black hole" },
  { id: "ocean", label: "Ocean", mass: 620, group: "planets", kind: "rock", planet: "ocean", color: PLANET_COLOR.ocean, swatch: "#3f86c9", hint: "Ocean world" },
  { id: "ice", label: "Ice giant", mass: 1400, group: "planets", kind: "rock", planet: "ice", color: PLANET_COLOR.ice, swatch: "#86d9e6", hint: "Ice giant" },
  { id: "dwarf", label: "Dwarf", mass: 40, group: "planets", kind: "rock", planet: "dwarf", color: PLANET_COLOR.dwarf, swatch: "#b9aea0", hint: "Dwarf planet" },
  { id: "asteroid", label: "Asteroid belt", mass: 0, group: "planets", kind: "rock", belt: "asteroid", swatch: "#a79b8a", hint: "Tap near a star: a ring of rubble forms at that distance" },
  { id: "kuiper", label: "Kuiper belt", mass: 0, group: "planets", kind: "rock", belt: "kuiper", swatch: "#9fc4d6", hint: "Tap far from a star: a wide ring of icy bodies" },
  { id: "binary", label: "Binary", mass: 30600, group: "systems", kind: "star", system: "binary", swatch: "#f0b660", hint: "Two stars circling each other" },
  { id: "triple", label: "Triple", mass: 36000, group: "systems", kind: "star", system: "triple", swatch: "#e08a5a", hint: "A close pair with a distant third star" },
  { id: "cluster", label: "Cluster", mass: 70000, group: "systems", kind: "star", system: "cluster", swatch: "#cfd8ff", hint: "A young cluster of nine stars" },
];

export const GROUPS: ReadonlyArray<{ id: PresetGroup; label: string }> = [
  { id: "bodies", label: "Small" },
  { id: "planets", label: "Planets" },
  { id: "stars", label: "Stars" },
  { id: "systems", label: "Systems" },
];

export const MAX_BELTS = 3;

// [merge:presets:start] presets contributed by modules (registered once by src/modules/sandbox.ts)
const EXTRA_PRESETS: PresetDef[] = [];

/** Replace the module-contributed presets. Ids already used by a built-in preset are ignored. */
export function registerExtraPresets(list: readonly PresetDef[]): void {
  EXTRA_PRESETS.length = 0;
  const seen = new Set<string>(PRESETS.map((p) => p.id));
  for (const def of list) {
    if (seen.has(def.id)) continue;
    seen.add(def.id);
    EXTRA_PRESETS.push(def);
  }
}

/** Built-in presets first (keys 1-5 keep working), then module presets. */
export const allSandboxPresets = (): readonly PresetDef[] => (EXTRA_PRESETS.length ? [...PRESETS, ...EXTRA_PRESETS] : PRESETS);

export function presetById(id: PresetId): PresetDef {
  return PRESETS.find((preset) => preset.id === id) ?? EXTRA_PRESETS.find((preset) => preset.id === id) ?? PRESETS[2]!;
}
// [merge:presets:end]

export const presetKind = (id: PresetId): BodyKind => presetById(id).kind;

export function radiusForMass(mass: number): number {
  if (mass >= 150000) return 22;
  if (mass >= 40000) return 11;
  const radius = 3.15 + Math.pow(Math.max(mass, 1), 0.36) * 0.7;
  return Math.min(54, Math.max(3.6, radius));
}

/** Size of the ghost shown while aiming. */
export function presetRadius(def: PresetDef): number {
  if (def.cls && def.form === "ms") return SPECTRAL[def.cls].radius;
  if (def.form === "protostar") return SPECTRAL.G.radius * 1.9;
  if (def.form === "brown") return BROWN_RADIUS;
  if (def.form === "hole") return remnantRadius("hole");
  if (def.form === "neutron") return remnantRadius("neutron");
  if (def.system === "binary" || def.system === "triple" || def.system === "cluster") return SPECTRAL.G.radius;
  if (def.belt) return 4;
  return radiusForMass(def.mass);
}

/** Circular speed for a softened two-body pair. `orbitMass` corrects reduced mass. */
export function circularSpeed(centralMass: number, radius: number, orbitMass = 0): number {
  const r2 = radius * radius;
  const denom = Math.pow(r2 + SOFT * SOFT, 1.5);
  return Math.sqrt((G * (centralMass + orbitMass) * r2) / denom);
}

/** Counter-clockwise tangent. `dx, dy` is the offset from the attractor. */
export function tangential(dx: number, dy: number, speed: number): { vx: number; vy: number } {
  const r = Math.hypot(dx, dy) || 1;
  return { vx: (-dy / r) * speed, vy: (dx / r) * speed };
}

export function flingVelocity(dxWorld: number, dyWorld: number, zoom: number) {
  let vx = dxWorld * zoom * THROW_PER_PX;
  let vy = dyWorld * zoom * THROW_PER_PX;
  const speed = Math.hypot(vx, vy);
  if (speed > FLING_CAP) {
    const scale = FLING_CAP / speed;
    vx *= scale;
    vy *= scale;
  }
  return { vx, vy, speed: Math.min(speed, FLING_CAP) };
}
