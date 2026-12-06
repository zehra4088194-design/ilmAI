// Explore menu taxonomy + the scale ladder. Pure data: no React, testable in node.

export type GroupId =
  | "sandbox" | "solar" | "spacecraft" | "galaxy" | "universe" | "relativity"
  | "physics" | "codex" | "campaign" | "classroom" | "settings" | "more";

export const EXPLORE_GROUPS: ReadonlyArray<{ id: GroupId; label: string; hint: string }> = [
  { id: "sandbox", label: "Sandbox", hint: "Back to the star sandbox, plus tools for it" },
  { id: "solar", label: "Solar System", hint: "Real planets, moons and small bodies" },
  { id: "spacecraft", label: "Spacecraft", hint: "Earth orbit, rocket launch, mission atlas" },
  { id: "galaxy", label: "Galaxy", hint: "Milky Way, stars, exoplanets, nebulae" },
  { id: "universe", label: "Universe", hint: "Local Group to the observable universe" },
  { id: "relativity", label: "Relativity", hint: "Spacetime, lensing, black holes" },
  { id: "physics", label: "Physics Lab", hint: "Orbital mechanics, astrophysics, observation, extreme physics, planetary science" },
  { id: "codex", label: "Codex", hint: "Encyclopedia of everything in Apsis" },
  { id: "campaign", label: "Campaign", hint: "Missions, trophies, daily challenge" },
  { id: "classroom", label: "Teacher / Student", hint: "Lessons, present mode, worksheets" },
  { id: "settings", label: "Settings", hint: "Sound, look, access, performance" },
  { id: "more", label: "More", hint: "" },
];

/** Every scene / panel id -> group. Anything missing lands in "more" and the registry test fails. */
export const GROUP_OF: Readonly<Record<string, GroupId>> = {
  "solar:scene": "solar", "local:scene": "solar",
  "orbit:earth-orbit": "spacecraft", "launch-scene": "spacecraft", "launch-panel": "spacecraft", "journeys:scene": "spacecraft",
  "craft:mission-map": "spacecraft", "craft:atlas": "spacecraft",
  "galaxy:milky-way": "galaxy",
  "deep:atlas": "galaxy", "deep:formation": "galaxy", "deep:roche": "galaxy", "deep:zoo": "galaxy",
  "deep:phenomena": "galaxy", "deep:missions": "galaxy", "deep:drake": "galaxy",
  "deep:sandbox": "sandbox",
  "cosmos:universe": "universe", "cosmos:timeline": "universe",
  "relativity:lab": "relativity",
  "orbmech:lab": "physics", "orbmech:formulas": "physics",
  "astro:scene": "physics", "astro:codex-panel": "physics",
  "observe:how-we-know": "physics", "observe:toolkit": "physics",
  "extreme:lab": "physics", "extreme:atlas": "physics",
  "planetsci:scene": "physics", "planetsci:panel": "physics",
  "codex:panel": "codex",
  "campaign:panel": "campaign", "campaign:welcome": "campaign",
  "classroom:panel": "classroom", "classroom:present": "classroom",
  "settings:panel": "settings",
  "polish-look": "settings", // hidden: reachable from the Settings panel
};

export const groupOf = (id: string): GroupId => GROUP_OF[id] ?? "more";

/**
 * The scale ladder. The zoom world is one number z (0..Z_MAX). A scene is fully shown while z is inside [at, to] (a "hold"),
 * and cross-fades with its neighbour in the gaps between holds. Zooming inside a scene is the scene's own job: it registers
 * window.__apsisScroll[sceneId](d, x, y) (d > 0 zoom out, anchored at pixel x, y) and returns true while it can still zoom;
 * when it returns false the world moves on to the next scale. So scroll zooms toward the cursor everywhere.
 */
export type Rung = { id: string; label: string; scene: string; log10m: number; at: number; to: number };
export const SCALE_LADDER: readonly Rung[] = [
  { id: "earth", label: "Earth", scene: "orbit:earth-orbit", log10m: 7, at: 0, to: 0 },
  { id: "solar", label: "Solar System", scene: "solar:scene", log10m: 13, at: 1, to: 1 },
  { id: "local", label: "Voyager & stars", scene: "local:scene", log10m: 15, at: 2, to: 2 },
  { id: "galaxy", label: "Milky Way", scene: "galaxy:milky-way", log10m: 21, at: 3, to: 3 },
  { id: "universe", label: "Universe", scene: "cosmos:universe", log10m: 26, at: 4, to: 4 },
];
export const Z_MAX = 4;
export const rungOfScene = (sceneId: string | null): number => (sceneId ? SCALE_LADDER.findIndex((r) => r.scene === sceneId) : -1);
/** Which rung z is resting on (within tol of its hold), or -1 while in a gap. */
export function rungAtZ(z: number, tol = 0.02): number {
  return SCALE_LADDER.findIndex((r) => z >= r.at - tol && z <= r.to + tol);
}
/** Where to settle when input stops: stay if inside a hold, else the nearest hold edge. */
export function restZ(z: number): number {
  let best = z, bd = Infinity;
  for (const r of SCALE_LADDER) {
    if (z >= r.at && z <= r.to) return z;
    for (const e of [r.at, r.to]) { const d = Math.abs(z - e); if (d < bd) { bd = d; best = e; } }
  }
  return best;
}
/** Layer look at z: scale (3^p when entering, 3^-p when leaving) and opacity. null = not mounted. */
export function layerAt(i: number, z: number): { scale: number; opacity: number; p: number } | null {
  const r = SCALE_LADDER[i]!;
  if (z >= r.at && z <= r.to) return { scale: 1, opacity: 1, p: 0 };
  const smooth = (t: number) => { const u = Math.min(1, Math.max(0, (t - 0.15) / 0.7)); return u * u * (3 - 2 * u); };
  if (z < r.at) {
    const prev = SCALE_LADDER[i - 1];
    if (!prev) return { scale: 1, opacity: 1, p: 0 };
    const p = (r.at - z) / (r.at - prev.to);
    return p >= 1 ? null : { scale: Math.pow(3, p), opacity: 1 - smooth(p), p };
  }
  const next = SCALE_LADDER[i + 1];
  if (!next) return { scale: 1, opacity: 1, p: 0 };
  const p = (z - r.to) / (next.at - r.to);
  return p >= 1 ? null : { scale: Math.pow(3, -p), opacity: 1 - smooth(p), p };
}

/** Soundtrack mood per scene (see polish/audio setScale). */
export const SCALE_OF_SCENE: Readonly<Record<string, string>> = {
  "solar:scene": "solar", "local:scene": "galaxy", "orbit:earth-orbit": "solar", "launch-scene": "solar", "journeys:scene": "solar", "craft:mission-map": "solar",
  "galaxy:milky-way": "galaxy", "deep:atlas": "stellar", "deep:zoo": "stellar", "deep:formation": "solar",
  "deep:roche": "solar", "deep:phenomena": "stellar", "deep:missions": "stellar",
  "cosmos:universe": "universe", "cosmos:timeline": "universe",
  "relativity:lab": "blackhole", "extreme:lab": "universe",
  "astro:scene": "stellar", "orbmech:lab": "solar", "observe:how-we-know": "galaxy", "planetsci:scene": "solar",
};

/** Panels that exist but are not listed in the menu (they live inside another panel). */
export const HIDDEN_PANELS: ReadonlySet<string> = new Set(["polish-look"]);
