import type { Craft } from "./types.ts";
import { EARTH_CRAFT } from "./data-earth.ts";
import { MOON_CRAFT } from "./data-moon.ts";
import { PLANET_CRAFT } from "./data-planets.ts";
import { OUTER_CRAFT } from "./data-outer.ts";
import { SMALL_CRAFT } from "./data-small.ts";

export const DATA_AS_OF = "30 Nov 2026";

export const CRAFTS: Craft[] = [...EARTH_CRAFT, ...MOON_CRAFT, ...PLANET_CRAFT, ...OUTER_CRAFT, ...SMALL_CRAFT].sort((a, b) =>
  a.launch < b.launch ? -1 : a.launch > b.launch ? 1 : a.name.localeCompare(b.name),
);
export const CRAFT_BY_ID: Record<string, Craft> = Object.fromEntries(CRAFTS.map((c) => [c.id, c]));
export const craftById = (id: string): Craft | undefined => CRAFT_BY_ID[id];
