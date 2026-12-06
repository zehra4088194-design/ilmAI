import { STAR_ENTRIES } from "./entries-stars.ts";
import { BODY_ENTRIES } from "./entries-bodies.ts";
import { PHYSICS_ENTRIES } from "./entries-physics.ts";
import { DISCOVERY_ENTRIES, MISSION_ENTRIES } from "./entries-history.ts";
import type { CodexItem } from "./types.ts";

export const CODEX_ENTRIES: CodexItem[] = [...STAR_ENTRIES, ...BODY_ENTRIES, ...PHYSICS_ENTRIES, ...MISSION_ENTRIES, ...DISCOVERY_ENTRIES];

/** Preferred category order. Categories from other modules follow alphabetically. */
export const CATEGORY_ORDER = ["Stars", "Life cycle", "Remnants", "Planets", "Small bodies", "Systems", "Physics", "Missions", "Discoveries"];
