// Lessons -> full-screen scenes from every module (opened through the Explore host's apsis:open-scene event).
export const LESSON_SCENES: Readonly<Record<string, readonly string[]>> = {
  "classroom:grav": ["orbit:earth-orbit", "orbmech:lab", "launch-scene"],
  "classroom:kepler": ["orbmech:lab", "solar:scene", "craft:mission-map"],
  "classroom:newton": ["launch-scene", "orbit:earth-orbit", "orbmech:lab"],
  "classroom:circular": ["orbmech:lab", "orbit:earth-orbit"],
  "classroom:escape": ["orbmech:lab", "planetsci:scene", "launch-scene"],
  "classroom:solar": ["solar:scene", "craft:mission-map", "planetsci:scene", "deep:roche"],
  "classroom:stars": ["astro:scene", "deep:zoo", "deep:phenomena", "deep:atlas", "extreme:lab"],
  "classroom:galaxies": ["galaxy:milky-way", "cosmos:universe", "cosmos:timeline", "deep:formation"],
  "classroom:light": ["observe:how-we-know", "astro:scene", "deep:atlas"],
  "classroom:relativity": ["relativity:lab", "extreme:lab", "cosmos:timeline"],
};

export const openSceneFromLesson = (id: string) => window.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id, full: true } }));
