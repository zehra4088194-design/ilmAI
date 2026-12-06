import type { Live } from "./live.ts";
import type { Stats } from "./store.ts";

export type AchievementGroup = "Sandbox" | "Stars" | "Missions" | "Explorer" | "Daily" | "Meta";

/** Hold counters: seconds (simulated) the condition has been continuously true. */
export type Holds = { bound1: number; bound3: number; bound5: number; bound10: number; binary: number };
export const emptyHolds = (): Holds => ({ bound1: 0, bound3: 0, bound5: 0, bound10: 0, binary: 0 });

export type AchievementContext = {
  stats: Stats;
  counts: Record<string, number>;
  live: Live;
  holds: Holds;
  /** Collisions in the last ~15 real seconds. */
  collisionsRecent: number;
  missions: { completed: number; stars: number; threeStars: number; maxPlays: number; done: Record<string, boolean> };
  chaptersDone: Record<string, boolean>;
  streak: { current: number; best: number };
  unlockedCount: number;
};

export type Achievement = {
  id: string;
  title: string;
  desc: string;
  icon: string;
  group: AchievementGroup;
  /** Unlocked when value(ctx) >= target. */
  target: number;
  value: (c: AchievementContext) => number;
  /** True for yes/no achievements: no progress bar. */
  flag?: boolean;
  /** Hidden description until unlocked. */
  secret?: boolean;
};

const count = (c: AchievementContext, key: string) => c.counts[key] ?? 0;
const distinct = (c: AchievementContext, prefix: string) => Object.keys(c.counts).filter((k) => k.startsWith(prefix) && (c.counts[k] ?? 0) > 0).length;
const sumPrefix = (c: AchievementContext, prefix: string) => Object.entries(c.counts).reduce((n, [k, v]) => (k.startsWith(prefix) ? n + v : n), 0);

function num(id: string, title: string, desc: string, icon: string, group: AchievementGroup, target: number, value: Achievement["value"], extra: Partial<Achievement> = {}): Achievement {
  return { id, title, desc, icon, group, target, value, ...extra };
}
function flag(id: string, title: string, desc: string, icon: string, group: AchievementGroup, test: (c: AchievementContext) => boolean, extra: Partial<Achievement> = {}): Achievement {
  return { id, title, desc, icon, group, target: 1, value: (c) => (test(c) ? 1 : 0), flag: true, ...extra };
}

const chapter = (id: string, title: string, label: string, icon: string) =>
  flag(`chapter-${id}`, title, `Finish every mission in the ${label} chapter.`, icon, "Missions", (c) => c.chaptersDone[id] === true);

export const ACHIEVEMENTS: readonly Achievement[] = [
  // Sandbox
  num("first-spawn", "Let There Be Something", "Drop your first body into the field.", "✨", "Sandbox", 1, (c) => c.stats.spawned),
  num("spawn-25", "Tinkerer", "Add 25 bodies.", "🔧", "Sandbox", 25, (c) => c.stats.spawned),
  num("spawn-100", "Demiurge", "Add 100 bodies.", "🛠️", "Sandbox", 100, (c) => c.stats.spawned),
  num("spawn-500", "World Factory", "Add 500 bodies.", "🏭", "Sandbox", 500, (c) => c.stats.spawned),
  num("first-orbit", "First Orbit", "Keep a world bound to a star for 8 seconds.", "🛰️", "Sandbox", 8, (c) => c.holds.bound1),
  num("orbit-3", "Small Family", "Keep 3 bodies in orbit around one star for 10 seconds.", "👨‍👩‍👧", "Sandbox", 10, (c) => c.holds.bound3),
  num("orbit-5", "Crowded Sky", "Keep 5 bodies in orbit for 10 seconds.", "🌠", "Sandbox", 10, (c) => c.holds.bound5),
  num("orbit-10", "Ten in Orbit", "Keep 10 bodies in orbit around one star for 10 seconds.", "🎠", "Sandbox", 10, (c) => c.holds.bound10),
  num("first-collision", "Contact", "Watch two bodies collide and merge.", "💥", "Sandbox", 1, (c) => c.stats.collisions),
  num("collisions-10", "Fender Bender", "See 10 collisions.", "🚗", "Sandbox", 10, (c) => c.stats.collisions),
  num("collisions-100", "Demolition Derby", "See 100 collisions.", "🏁", "Sandbox", 100, (c) => c.stats.collisions),
  num("collisions-500", "Cosmic Pileup", "See 500 collisions.", "🌪️", "Sandbox", 500, (c) => c.stats.collisions),
  num("kessler", "Kessler Syndrome", "Set off a chain reaction: 10 collisions within 15 seconds.", "☄️", "Sandbox", 10, (c) => c.collisionsRecent),
  num("escape-velocity", "Escape Velocity", "Fling a world fast enough to leave a star for good, out past 700.", "🚀", "Sandbox", 700, (c) => c.live.escapeDist),
  num("interstellar", "Interstellar", "Send a world on an escape trajectory past 2000.", "🌌", "Sandbox", 2000, (c) => c.stats.maxEscape),
  num("heavyweight", "Heavyweight", "Grow a single rock to 5000 mass by merging.", "🪨", "Sandbox", 5000, (c) => c.live.topRockMass),
  num("standing-room", "Standing Room Only", "Have 50 bodies in the field at once.", "🧍", "Sandbox", 50, (c) => c.stats.maxBodies),
  flag("two-belts", "Belts and Braces", "Have an asteroid belt and a Kuiper belt around the same sky.", "💍", "Sandbox", (c) => c.live.asteroidBelts > 0 && c.live.kuiperBelts > 0),
  // Stars
  num("first-supernova", "Supernova!", "Watch a star die in a supernova.", "🎆", "Stars", 1, (c) => c.stats.supernovae),
  num("supernova-5", "Stellar Undertaker", "Cause 5 supernovae.", "⚰️", "Stars", 5, (c) => c.stats.supernovae),
  num("supernova-25", "Fireworks Season", "Cause 25 supernovae.", "🎇", "Stars", 25, (c) => c.stats.supernovae),
  num("first-nova", "Fade Like the Sun", "Let a Sun-like star shed its nebula and leave a white dwarf.", "🌫️", "Stars", 1, (c) => c.stats.novae),
  num("make-black-hole", "Event Horizon", "Make a black hole from a dying star.", "🕳️", "Stars", 1, (c) => c.stats.holes),
  num("neutron-born", "Dense Matter", "Leave behind a neutron star.", "🧲", "Stars", 1, (c) => c.stats.neutrons),
  flag("binary-star", "Binary Star", "Keep two stars in orbit around each other for 10 seconds.", "👯", "Stars", (c) => c.holds.binary >= 10),
  num("cluster-founder", "Cluster Founder", "Gather 9 stars in the field at once.", "🎇", "Stars", 9, (c) => c.live.stars),
  num("red-giant", "Swelling Up", "Watch a star swell into a red giant.", "🔴", "Stars", 1, (c) => count(c, "stage:giant")),
  num("supergiant", "Supergiant Sighting", "Watch a massive star swell into a supergiant.", "🟥", "Stars", 1, (c) => count(c, "stage:supergiant")),
  num("gravitys-appetite", "Gravity's Appetite", "Grow something past 300000 mass.", "🍽️", "Stars", 300000, (c) => c.live.topMass),
  // Missions
  num("mission-1", "Mission Control", "Complete your first mission.", "🎯", "Missions", 1, (c) => c.missions.completed),
  num("mission-5", "Flight Plan", "Complete 5 missions.", "🗺️", "Missions", 5, (c) => c.missions.completed),
  num("mission-12", "Campaign Veteran", "Complete 12 missions.", "🎖️", "Missions", 12, (c) => c.missions.completed),
  num("stars-10", "Star Collector", "Earn 10 mission stars.", "⭐", "Missions", 10, (c) => c.missions.stars),
  num("stars-25", "Constellation", "Earn 25 mission stars.", "✴️", "Missions", 25, (c) => c.missions.stars),
  flag("three-stars", "Perfectionist", "Earn 3 stars on a mission.", "🏅", "Missions", (c) => c.missions.threeStars >= 1),
  num("three-stars-10", "Flawless", "Earn 3 stars on 10 missions.", "💎", "Missions", 10, (c) => c.missions.threeStars),
  num("replay", "Practice Makes Perfect", "Play the same mission 3 times.", "🔁", "Missions", 3, (c) => c.missions.maxPlays),
  chapter("basics", "Basics Complete", "Basics", "🪐"),
  chapter("stars", "Starstruck", "Stars", "⭐"),
  chapter("solar", "System Architect", "Solar System", "☀️"),
  chapter("craft", "Mission Specialist", "Spacecraft", "🚀"),
  chapter("galaxy", "Galactic Citizen", "Galaxy", "🌌"),
  chapter("universe", "Cosmologist", "Universe", "🔭"),
  chapter("relativity", "Spacetime Surfer", "Relativity", "⏳"),
  chapter("challenges", "Challenge Accepted", "Challenges", "🏆"),
  // Explorer (other modules report these through events.ts)
  num("liftoff", "Liftoff", "Launch a spacecraft.", "🛫", "Explorer", 1, (c) => count(c, "launch")),
  num("grand-tour", "Grand Tour", "Launch Voyager.", "📡", "Explorer", 1, (c) => sumPrefix(c, "launch:voyager")),
  num("find-sun", "Where Am I?", "Find the Sun in the Milky Way.", "📍", "Explorer", 1, (c) => count(c, "find:sun")),
  num("merge-galaxies", "Cosmic Collision", "Merge two galaxies.", "🌀", "Explorer", 1, (c) => count(c, "merge-galaxies")),
  num("heat-death", "The Last Light", "Time-travel to the heat death of the universe.", "🕯️", "Explorer", 1, (c) => count(c, "time-travel:heat-death"), { secret: true }),
  num("time-dilation", "Time Dilated", "Run a relativity experiment.", "⌛", "Explorer", 1, (c) => count(c, "relativity")),
  num("explorer-3", "Explorer", "Open 3 different scenes.", "🧭", "Explorer", 3, (c) => distinct(c, "scene-open:")),
  num("lab-rat", "Lab Rat", "Open all five Physics Lab scenes.", "🧪", "Explorer", 5, (c) =>
    ["orbmech:lab", "astro:scene", "observe:how-we-know", "extreme:lab", "planetsci:scene"].filter((id) => count(c, `scene-open:${id}`) > 0).length),
  num("scale-hopper", "Powers of Ten", "Visit Earth orbit, the Solar System, the Milky Way and the Universe.", "🔟", "Explorer", 4, (c) =>
    ["orbit:earth-orbit", "solar:scene", "galaxy:milky-way", "cosmos:universe"].filter((id) => count(c, `scene-open:${id}`) > 0).length),
  num("bookworm", "Bookworm", "Read 10 Codex entries.", "📚", "Explorer", 10, (c) => distinct(c, "codex-open:")),
  // Daily
  num("daily-1", "Daily Driver", "Complete a daily challenge.", "📅", "Daily", 1, (c) => c.streak.best),
  num("daily-3", "On a Roll", "Complete the daily challenge 3 days in a row.", "🔥", "Daily", 3, (c) => c.streak.best),
  num("daily-7", "Creature of Habit", "Complete the daily challenge 7 days in a row.", "🗓️", "Daily", 7, (c) => c.streak.best),
  // Meta
  num("playtime-10m", "Settling In", "Spend 10 minutes in the simulation.", "🕙", "Meta", 600, (c) => c.stats.playSeconds),
  num("playtime-1h", "Stargazer", "Spend an hour in the simulation.", "🔭", "Meta", 3600, (c) => c.stats.playSeconds),
  num("sessions-5", "Regular", "Come back for 5 sessions.", "🔄", "Meta", 5, (c) => c.stats.sessions),
  num("trophy-hunter", "Trophy Hunter", "Unlock 20 achievements.", "🏆", "Meta", 20, (c) => c.unlockedCount),
  num("save-export", "Backed Up", "Export your campaign save.", "💾", "Meta", 1, (c) => count(c, "save-export")),
];

export const ACHIEVEMENT_BY_ID: ReadonlyMap<string, Achievement> = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));
export const GROUPS: readonly AchievementGroup[] = ["Sandbox", "Stars", "Missions", "Explorer", "Daily", "Meta"];

/** Ids that newly pass their target. Counts achievements unlocked in the same pass so Trophy Hunter can fire. */
export function newlyUnlocked(ctx: AchievementContext, unlocked: Record<string, number>): string[] {
  const out: string[] = [];
  const have = new Set(Object.keys(unlocked));
  let again = true;
  let guard = 0;
  while (again && guard++ < 3) {
    again = false;
    const c: AchievementContext = { ...ctx, unlockedCount: have.size };
    for (const a of ACHIEVEMENTS) {
      if (have.has(a.id)) continue;
      if (a.value(c) >= a.target) {
        have.add(a.id);
        out.push(a.id);
        again = true;
      }
    }
  }
  return out;
}

export function progressOf(a: Achievement, ctx: AchievementContext): number {
  return Math.max(0, Math.min(1, a.value(ctx) / a.target));
}
