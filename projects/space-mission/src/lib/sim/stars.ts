import type { Body } from "./engine.ts";

/** 1 solar mass in sim units. The legacy "Star" preset (18000) is exactly 1 M☉. */
export const SOLAR = 18000;

export type SpectralClass = "O" | "B" | "A" | "F" | "G" | "K" | "M";
export type Form =
  | "rock"
  | "brown"
  | "protostar"
  | "ms"
  | "giant"
  | "supergiant"
  | "wd"
  | "neutron"
  | "hole";
export type PlanetType = "comet" | "debris" | "moon" | "dwarf" | "rocky" | "ocean" | "gas" | "ice";

export const EVOLVING: ReadonlySet<Form> = new Set<Form>(["protostar", "ms", "giant", "supergiant"]);
export const isStarForm = (form: Form) => form !== "rock" && form !== "brown";
export const isRemnant = (form: Form) => form === "wd" || form === "neutron" || form === "hole";

/** Colours are slightly more saturated than real blackbody tints so they read on a dark UI. */
export const SPECTRAL: Record<
  SpectralClass,
  { color: string; solar: number; radius: number; glow: number; temp: string; name: string }
> = {
  O: { color: "#8aa4ff", solar: 25, radius: 52, glow: 5.2, temp: "30,000–50,000 K", name: "blue" },
  B: { color: "#a8bcff", solar: 9, radius: 42, glow: 4.6, temp: "10,000–30,000 K", name: "blue-white" },
  A: { color: "#d6e0ff", solar: 2, radius: 34, glow: 4, temp: "7,500–10,000 K", name: "white" },
  F: { color: "#fff3d0", solar: 1.3, radius: 30, glow: 3.6, temp: "6,000–7,500 K", name: "yellow-white" },
  G: { color: "#e3a445", solar: 1, radius: 27, glow: 3.4, temp: "5,200–6,000 K", name: "yellow" },
  K: { color: "#f08a4b", solar: 0.7, radius: 23, glow: 3, temp: "3,700–5,200 K", name: "orange" },
  M: { color: "#e5533d", solar: 0.3, radius: 17, glow: 2.6, temp: "2,400–3,700 K", name: "red" },
};

export const CLASS_ORDER: SpectralClass[] = ["O", "B", "A", "F", "G", "K", "M"];
export const PROTO_COLOR = "#ff6a3a";
export const GIANT_COLOR = "#ff5a3c";
export const WD_COLOR = "#dfeaff";
export const NEUTRON_COLOR = "#9fd0ff";
export const HOLE_COLOR = "#e3a445";
export const BROWN_COLOR = "#8a4a52";
/** Below this a ball of gas is a brown dwarf; above it hydrogen fusion ignites. */
export const BROWN_LIMIT = 5000;
export const BROWN_RADIUS = 11;

export const PROTO_FRAC = 0.06;
export const GIANT_FRAC = 0.12;
export const MAX_RADIUS = 200;

export function classForSolar(solar: number): SpectralClass {
  if (solar >= 16) return "O";
  if (solar >= 2.1) return "B";
  if (solar >= 1.4) return "A";
  if (solar >= 1.04) return "F";
  if (solar >= 0.8) return "G";
  if (solar >= 0.45) return "K";
  return "M";
}

/** Main-sequence lifetime in Myr. The Sun gets 10 Gyr. */
export function lifetimeMyr(solar: number): number {
  return 10000 * Math.pow(Math.max(solar, 0.08), -2.5);
}

export type Fate = "wd" | "neutron" | "hole";
export const fateFor = (solar: number): Fate => (solar < 8 ? "wd" : solar < 20 ? "neutron" : "hole");

export function remnantSolar(solar: number): number {
  const fate = fateFor(solar);
  if (fate === "wd") return Math.min(1.3, 0.45 + 0.1 * solar);
  if (fate === "neutron") return 1.4 + 0.03 * (solar - 8);
  return Math.max(5, 0.3 * solar);
}

export type Stage = "protostar" | "ms" | "giant" | "supergiant" | "end";
export function stageAt(frac: number, solar: number): Stage {
  if (frac < PROTO_FRAC) return "protostar";
  if (frac < 1) return "ms";
  if (frac < 1 + GIANT_FRAC) return solar >= 8 ? "supergiant" : "giant";
  return "end";
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

export function hexToRgb(hex: string): [number, number, number] {
  const num = Number.parseInt(hex.replace("#", ""), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function lerpHex(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const k = Math.min(1, Math.max(0, t));
  const h = (x: number) => Math.round(x).toString(16).padStart(2, "0");
  return `#${h(ar + (br - ar) * k)}${h(ag + (bg - ag) * k)}${h(ab + (bb - ab) * k)}`;
}

/** Radius in world px for a star in a given stage. `frac` is age / main-sequence lifetime. */
export function starRadius(form: Form, cls: SpectralClass, frac: number, solar: number): number {
  const base = SPECTRAL[cls].radius;
  if (form === "protostar") return base * (1 + 0.9 * (1 - frac / PROTO_FRAC));
  if (form === "ms") return base * (1 + 0.25 * frac * frac);
  const g = smooth((frac - 1) / GIANT_FRAC);
  const peak = form === "supergiant" || solar >= 8 ? 3.8 : 5.5;
  return Math.min(MAX_RADIUS, base * 1.25 * (1 + (peak - 1) * g));
}

export function starColor(form: Form, cls: SpectralClass, frac: number): string {
  const base = SPECTRAL[cls].color;
  if (form === "protostar") return lerpHex(PROTO_COLOR, base, frac / PROTO_FRAC);
  if (form === "ms") return base;
  return lerpHex(base, GIANT_COLOR, smooth((frac - 1) / (GIANT_FRAC * 0.7)));
}

export function remnantRadius(form: Form): number {
  if (form === "hole") return 22;
  if (form === "neutron") return 11;
  return 6;
}

export function remnantColor(form: Form): string {
  return form === "hole" ? HOLE_COLOR : form === "neutron" ? NEUTRON_COLOR : WD_COLOR;
}

export const PLANET_COLOR: Partial<Record<PlanetType, string>> = {
  ocean: "#3f86c9",
  ice: "#86d9e6",
  dwarf: "#b9aea0",
  gas: "#cfa26a",
};

const PLANET_LABEL: Record<PlanetType, string> = {
  comet: "Comet",
  debris: "Debris",
  moon: "Moon",
  dwarf: "Dwarf planet",
  rocky: "Rocky planet",
  ocean: "Ocean world",
  gas: "Gas giant",
  ice: "Ice giant",
};

const PLANET_REAL: Record<PlanetType, string> = {
  comet: "a few km of ice and dust",
  debris: "a small rocky fragment",
  moon: "like Earth's Moon (0.01 M⊕)",
  dwarf: "like Pluto (0.002 M⊕)",
  rocky: "Earth-like (0.1–5 M⊕)",
  ocean: "a water world (1–10 M⊕)",
  gas: "like Jupiter (300 M⊕)",
  ice: "like Neptune (17 M⊕)",
};

export function formatMyr(myr: number): string {
  if (myr < 1) return "<1 Myr";
  if (myr < 1000) return `${myr.toFixed(myr < 10 ? 1 : 0)} Myr`;
  const gyr = myr / 1000;
  return `${gyr.toFixed(gyr < 10 ? 2 : 1)} Gyr`;
}

export type BodyInfo = {
  title: string;
  type: string;
  color: string;
  rows: Array<[string, string]>;
  fate: string;
};

const FORM_TITLE: Record<Form, string> = {
  rock: "Body",
  brown: "Brown dwarf",
  protostar: "Protostar",
  ms: "Main-sequence star",
  giant: "Red giant",
  supergiant: "Red supergiant",
  wd: "White dwarf",
  neutron: "Neutron star",
  hole: "Black hole",
};

export function fateText(solar: number): string {
  const f = fateFor(solar);
  if (f === "wd") return "Swells into a red giant, puffs off a planetary nebula, and leaves a white dwarf.";
  if (f === "neutron") return "Swells into a supergiant, explodes as a supernova, and leaves a neutron star.";
  return "Swells into a supergiant, explodes as a supernova, and collapses into a black hole.";
}

/** The star that pulls hardest on `body`, or null. */
function dominantStar(body: Body, bodies: Body[]): Body | null {
  let best: Body | null = null;
  let bestPull = 0;
  for (const other of bodies) {
    if (other === body || other.form === "rock" || other.form === "brown") continue;
    const r = Math.hypot(other.x - body.x, other.y - body.y);
    const pull = other.mass / (r * r + 100);
    if (pull > bestPull) {
      bestPull = pull;
      best = other;
    }
  }
  return best;
}

export function bodyInfo(body: Body, bodies: Body[]): BodyInfo {
  const rows: Array<[string, string]> = [];
  let title = FORM_TITLE[body.form];
  let type = title;
  let fate = "";
  const solar = body.mass / SOLAR;

  if (isStarForm(body.form)) {
    const cls = body.cls || classForSolar(solar);
    const spec = SPECTRAL[cls as SpectralClass];
    if (body.form === "ms" || body.form === "protostar") title = `${cls}-type star`;
    else if (body.form === "giant" || body.form === "supergiant") title = `${cls}-type ${FORM_TITLE[body.form].toLowerCase()}`;
    type = FORM_TITLE[body.form];
    rows.push(["Mass", `${solar.toFixed(solar < 10 ? 2 : 1)} M☉`]);
    if (spec && !isRemnant(body.form)) {
      rows.push(["Colour", `${spec.name}, ${spec.temp}`]);
      const life = lifetimeMyr(body.msMass);
      rows.push(["Age", `${formatMyr(body.age)} of ${formatMyr(life)}`]);
      rows.push(["Stage", body.age / life < PROTO_FRAC ? "Forming" : body.age / life < 1 ? "Burning hydrogen" : "Dying"]);
      fate = fateText(body.msMass);
    } else {
      rows.push(["Age", formatMyr(body.age)]);
      if (body.form === "wd") fate = "Slowly cools over trillions of years. Nothing left to burn.";
      else if (body.form === "neutron") fate = "A city-sized ball of neutrons that spins and cools forever, unless fed past the limit.";
      else fate = "Nothing escapes. It only grows, unless it evaporates over unimaginable time.";
    }
  } else if (body.form === "brown") {
    rows.push(["Mass", "~0.06 M☉ (about 60 Jupiters)"]);
    rows.push(["Age", formatMyr(body.age)]);
    fate = "Too light to fuse hydrogen. It glows from leftover heat and slowly fades to black.";
  } else {
    const kind = body.planet ?? "rocky";
    title = PLANET_LABEL[kind];
    type = title;
    rows.push(["Mass", `${Math.round(body.mass)} sim units`]);
    rows.push(["Real analogue", PLANET_REAL[kind]]);
    rows.push(["Age", formatMyr(body.age)]);
    const star = dominantStar(body, bodies);
    if (!star) {
      fate = "Drifting with no star to keep it warm.";
    } else if (!isRemnant(star.form) && EVOLVING.has(star.form)) {
      const cls = (star.cls || "G") as SpectralClass;
      const reach = starRadius(star.msMass >= 8 ? "supergiant" : "giant", cls, 1 + GIANT_FRAC, star.msMass);
      const dist = Math.hypot(star.x - body.x, star.y - body.y);
      fate =
        dist < reach
          ? "Too close. It will be swallowed when its star swells."
          : "Survives its star's swelling. Its orbit widens as the star sheds mass.";
    } else if (star.form === "wd") {
      fate = "Orbits a white dwarf, a dim ember of a dead star.";
    } else {
      fate = "Orbits a stellar corpse. Radiation and tides keep working on it.";
    }
  }
  return { title, type, color: body.color, rows, fate };
}
