import { DESTINATION_IDS, type DestinationId } from "./physics.ts";

export const JOURNEY_SAVE_KEY = "apsis:journeys:v1";
export type Stars = Partial<Record<DestinationId, number>>;
type StorageLike = { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };

/** Accept only known destinations and whole earned ratings from this save version. */
export function parseStars(raw: string | null): Stars {
  try {
    const value: unknown = JSON.parse(raw ?? "null");
    if (!value || typeof value !== "object" || !("version" in value) || value.version !== 1 || !("stars" in value) || !value.stars || typeof value.stars !== "object") return {};
    const stars: Stars = {};
    for (const id of DESTINATION_IDS) {
      const n = (value.stars as Record<string, unknown>)[id];
      if (typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 3) stars[id] = n;
    }
    return stars;
  } catch { return {}; }
}

export function improveStars(previous: Stars, id: DestinationId, earned: number): Stars {
  if (!Number.isInteger(earned) || earned < 1 || earned > 3) return { ...previous };
  return { ...previous, [id]: Math.max(previous[id] ?? 0, earned) };
}

export function loadStars(storage?: StorageLike): Stars {
  try {
    const target = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    return parseStars(target?.getItem(JOURNEY_SAVE_KEY) ?? null);
  } catch { return {}; }
}

/** Small atomic write on arrival only; blocked storage never interrupts a trip. */
export function saveStars(stars: Stars, storage?: StorageLike): boolean {
  try {
    const target = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    if (!target) return false;
    const merged = loadStars(target);
    for (const id of DESTINATION_IDS) {
      const n = stars[id];
      if (n && Number.isInteger(n) && n >= 1 && n <= 3) merged[id] = Math.max(merged[id] ?? 0, n);
    }
    target.setItem(JOURNEY_SAVE_KEY, JSON.stringify({ version: 1, stars: merged }));
    return true;
  } catch { return false; }
}
