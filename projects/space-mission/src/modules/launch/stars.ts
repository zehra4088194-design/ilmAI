import { MISSIONS } from "./missions.ts";

export const MISSION_STARS_KEY = "launch:mission-stars";
export type MissionStars = Record<string, number>;
type StorageLike = Pick<Storage, "getItem" | "setItem">;
const missionIds = new Set(MISSIONS.map((mission) => mission.id));

/** Migrate the original plain map and validate saved ratings before rendering them. */
export function parseMissionStars(value: unknown): MissionStars {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  const raw = "version" in record ? record.version === 1 ? record.stars : null : record;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const stars: MissionStars = {};
  for (const [id, rating] of Object.entries(raw)) {
    if (missionIds.has(id) && typeof rating === "number" && Number.isInteger(rating) && rating >= 1 && rating <= 3) stars[id] = rating;
  }
  return stars;
}

export function mergeMissionStars(previous: MissionStars, incoming: MissionStars): MissionStars {
  const merged = parseMissionStars(previous);
  for (const [id, rating] of Object.entries(parseMissionStars(incoming))) merged[id] = Math.max(merged[id] ?? 0, rating);
  return merged;
}

export function loadMissionStars(storage?: StorageLike): MissionStars {
  try {
    const target = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    return parseMissionStars(JSON.parse(target?.getItem(MISSION_STARS_KEY) ?? "null"));
  } catch { return {}; }
}

export function saveMissionStars(stars: MissionStars, storage?: StorageLike): boolean {
  try {
    const target = storage ?? (typeof localStorage === "undefined" ? undefined : localStorage);
    if (!target) return false;
    const merged = mergeMissionStars(loadMissionStars(target), stars);
    target.setItem(MISSION_STARS_KEY, JSON.stringify({ version: 1, stars: merged }));
    return true;
  } catch { return false; }
}
