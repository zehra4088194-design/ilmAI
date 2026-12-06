import type { Level } from "../../lib/sim/levels.ts";
import type { MissionRecord } from "./store.ts";

export type ChapterId = "basics" | "stars" | "solar" | "craft" | "galaxy" | "universe" | "relativity" | "physics" | "challenges";

export type ChapterDef = { id: ChapterId; title: string; blurb: string; scale: string; icon: string };

/** Display order = unlock order. */
export const CHAPTERS: readonly ChapterDef[] = [
  { id: "basics", title: "Basics", blurb: "Gravity, orbits and your first worlds.", scale: "10^2 m", icon: "🪐" },
  { id: "stars", title: "Stars", blurb: "Birth, life and death of suns.", scale: "10^9 m", icon: "⭐" },
  { id: "solar", title: "Solar System", blurb: "Planets, belts and whole systems.", scale: "10^12 m", icon: "☀️" },
  { id: "craft", title: "Spacecraft", blurb: "Launches, slingshots and probes.", scale: "10^12 m", icon: "🚀" },
  { id: "galaxy", title: "Galaxy", blurb: "Billions of stars held together.", scale: "10^21 m", icon: "🌌" },
  { id: "universe", title: "Universe", blurb: "Expansion and the far future.", scale: "10^26 m", icon: "🔭" },
  { id: "relativity", title: "Relativity", blurb: "Where Newton gives way to Einstein.", scale: "any", icon: "⏳" },
  { id: "physics", title: "Physics Lab", blurb: "Orbital mechanics, astrophysics, observation, extreme physics, planets.", scale: "any", icon: "🧪" },
  { id: "challenges", title: "Challenges", blurb: "Hard goals for steady hands.", scale: "any", icon: "🏆" },
];

export const CHAPTER_IDS: readonly ChapterId[] = CHAPTERS.map((c) => c.id);

/** Where the twelve base missions live. */
const BASE_CHAPTER: Record<string, ChapterId> = {
  "first-light": "basics",
  "great-escape": "basics",
  "comet-run": "basics",
  "pile-up": "basics",
  "full-house": "basics",
  "build-a-binary": "stars",
  "make-a-supernova": "stars",
  "fade-like-the-sun": "stars",
  "neutron-waltz": "stars",
  "solar-system": "solar",
  "belt-builder": "solar",
  "feed-the-void": "challenges",
};

/** Module id prefix -> chapter, for levels that do not say which chapter they belong to. */
const PREFIX_CHAPTER: Array<[RegExp, ChapterId]> = [
  [/^(stars?|stellar):/, "stars"],
  [/^(solar|planets?|system):/, "solar"],
  [/^(craft|spacecraft|probe|probes|mission|missions|launch|rocket):/, "craft"],
  [/^(galaxy|galaxies|galactic):/, "galaxy"],
  [/^(universe|cosmos|cosmo|cosmology):/, "universe"],
  [/^(relativity|gr|sr|einstein|spacetime):/, "relativity"],
  [/^(orbmech|astro|observe|extreme|planetsci):/, "physics"],
  [/^(deep|exo):/, "stars"],
  [/^(orbit):/, "craft"],
  [/^(challenge|challenges|campaign):/, "challenges"],
];

/** Last resort: look at the words in the id and title. */
const KEYWORD_CHAPTER: Array<[RegExp, ChapterId]> = [
  [/relativ|lorentz|spacetime|time dilation|schwarzschild|geodesic|light cone/i, "relativity"],
  [/voyager|spacecraft|probe|slingshot|launch|rocket|orbit insertion|transfer|lagrange/i, "craft"],
  [/galax|milky|andromeda|spiral|dark matter|halo/i, "galaxy"],
  [/universe|cosmic|expansion|big bang|heat death|dark energy|redshift/i, "universe"],
  [/supernova|binary|neutron|pulsar|white dwarf|black hole|star|nebula/i, "stars"],
  [/planet|asteroid|kuiper|belt|moon|solar|comet|jupiter|mars|earth/i, "solar"],
];

/** Pick a chapter. An explicit `chapter` field on the level wins. */
export function chapterOf(level: Level): ChapterId {
  const explicit = (level as Level & { chapter?: unknown }).chapter;
  if (typeof explicit === "string" && (CHAPTER_IDS as readonly string[]).includes(explicit)) return explicit as ChapterId;
  const known = BASE_CHAPTER[level.id];
  if (known) return known;
  for (const [re, chapter] of PREFIX_CHAPTER) if (re.test(level.id)) return chapter;
  const text = `${level.id} ${level.title}`;
  for (const [re, chapter] of KEYWORD_CHAPTER) if (re.test(text)) return chapter;
  return "challenges";
}

export type MissionEntry = { level: Level; chapter: ChapterId; order: number; indexInChapter: number };
export type ChapterView = { def: ChapterDef; missions: MissionEntry[] };
export type CampaignMap = { chapters: ChapterView[]; all: MissionEntry[]; byId: Map<string, MissionEntry> };

/** Merge level lists (base first), drop duplicate ids, group into chapters. Empty chapters disappear. Works for 0..N levels. */
export function buildCampaign(...lists: Level[][]): CampaignMap {
  const seen = new Set<string>();
  const levels: Level[] = [];
  for (const list of lists) {
    for (const level of list) {
      if (!level || typeof level.id !== "string" || seen.has(level.id)) continue;
      seen.add(level.id);
      levels.push(level);
    }
  }
  const groups = new Map<ChapterId, Level[]>();
  for (const level of levels) {
    const id = chapterOf(level);
    const arr = groups.get(id);
    if (arr) arr.push(level);
    else groups.set(id, [level]);
  }
  const chapters: ChapterView[] = [];
  const all: MissionEntry[] = [];
  const byId = new Map<string, MissionEntry>();
  for (const def of CHAPTERS) {
    const list = groups.get(def.id);
    if (!list || list.length === 0) continue;
    const missions = list.map((level, i): MissionEntry => ({ level, chapter: def.id, order: 0, indexInChapter: i }));
    for (const m of missions) {
      m.order = all.length;
      all.push(m);
      byId.set(m.level.id, m);
    }
    chapters.push({ def, missions });
  }
  return { chapters, all, byId };
}

export type Records = Record<string, MissionRecord | undefined>;

export const isDone = (records: Records, id: string) => (records[id]?.stars ?? 0) > 0;
/** After this many tries a mission no longer blocks the next one. */
export const SKIP_AFTER_PLAYS = 3;
/** Share of a chapter that must be finished to open the next chapter. */
export const CHAPTER_OPEN_SHARE = 0.6;

export type MissionLock = { unlocked: boolean; reason?: string };
export type ChapterLock = { unlocked: boolean; reason?: string; done: number; total: number; stars: number; maxStars: number };

export function chapterProgress(view: ChapterView, records: Records) {
  let done = 0;
  let stars = 0;
  for (const m of view.missions) {
    const r = records[m.level.id];
    if (r && r.stars > 0) {
      done += 1;
      stars += r.stars;
    }
  }
  return { done, total: view.missions.length, stars, maxStars: view.missions.length * 3 };
}

export function chapterLocks(map: CampaignMap, records: Records): Map<ChapterId, ChapterLock> {
  const out = new Map<ChapterId, ChapterLock>();
  let prev: ChapterView | null = null;
  for (const view of map.chapters) {
    const prog = chapterProgress(view, records);
    let unlocked = true;
    let reason: string | undefined;
    if (prev) {
      const need = Math.max(1, Math.ceil(prev.missions.length * CHAPTER_OPEN_SHARE));
      const have = chapterProgress(prev, records).done;
      if (have < need) {
        unlocked = false;
        reason = `Finish ${need - have} more ${need - have === 1 ? "mission" : "missions"} in ${prev.def.title}`;
      }
    }
    out.set(view.def.id, { unlocked, reason, ...prog });
    prev = view;
  }
  return out;
}

export function missionLocks(map: CampaignMap, records: Records): Map<string, MissionLock> {
  const chapters = chapterLocks(map, records);
  const out = new Map<string, MissionLock>();
  for (const view of map.chapters) {
    const chapter = chapters.get(view.def.id);
    view.missions.forEach((m, i) => {
      if (!chapter?.unlocked) {
        out.set(m.level.id, { unlocked: false, reason: chapter?.reason ?? "Locked" });
        return;
      }
      if (i === 0) {
        out.set(m.level.id, { unlocked: true });
        return;
      }
      const prev = view.missions[i - 1]!;
      const rec = records[prev.level.id];
      const open = (rec?.stars ?? 0) > 0 || (rec?.plays ?? 0) >= SKIP_AFTER_PLAYS;
      out.set(m.level.id, open ? { unlocked: true } : { unlocked: false, reason: `Finish "${prev.level.title}" (or try it ${SKIP_AFTER_PLAYS} times)` });
    });
  }
  return out;
}

/** First unlocked mission that has not been completed, in campaign order. */
export function nextMission(map: CampaignMap, records: Records): MissionEntry | null {
  const locks = missionLocks(map, records);
  for (const m of map.all) {
    if (!isDone(records, m.level.id) && locks.get(m.level.id)?.unlocked) return m;
  }
  return null;
}

/** The mission that follows `id` in campaign order, if it is unlocked (used by "Next mission"). */
export function followingMission(map: CampaignMap, records: Records, id: string): MissionEntry | null {
  const here = map.byId.get(id);
  if (!here) return null;
  const locks = missionLocks(map, records);
  for (let i = here.order + 1; i < map.all.length; i++) {
    const m = map.all[i]!;
    if (locks.get(m.level.id)?.unlocked) return m;
    break;
  }
  return null;
}

export function totalStars(records: Records, ids?: Iterable<string>): number {
  let n = 0;
  if (ids) for (const id of ids) n += records[id]?.stars ?? 0;
  else for (const r of Object.values(records)) n += r?.stars ?? 0;
  return n;
}
