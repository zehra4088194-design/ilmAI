import type { BodyId } from "./types.ts";

export type BodyDef = {
  id: BodyId;
  name: string;
  radius: number; // km (mean)
  GM: number; // km^3/s^2 (approx)
  color: string;
  dark: string;
  parent: BodyId | null; // moons/asteroids attach visually to this planet (or sun)
  schematic?: string; // note when the heliocentric position is only schematic
  helio?: { a: number; e: number; w: number; M: number; ep: string }; // approximate Kepler orbit for small bodies
  features?: [lat: number, lon: number, size: number][]; // dark/light blobs for the globe
};

export const BODIES: Record<BodyId, BodyDef> = {
  sun: { id: "sun", name: "Sun", radius: 695700, GM: 1.327e11, color: "#ffd27a", dark: "#e3a445", parent: null },
  mercury: { id: "mercury", name: "Mercury", radius: 2439.7, GM: 22032, color: "#a39b92", dark: "#6e6862", parent: "sun", features: [[30, 60, 0.3], [-20, 200, 0.25], [50, 280, 0.2], [0, 330, 0.3]] },
  venus: { id: "venus", name: "Venus", radius: 6051.8, GM: 324859, color: "#e3c58b", dark: "#b79257", parent: "sun", features: [[20, 40, 0.5], [-30, 170, 0.45], [10, 260, 0.5]] },
  earth: { id: "earth", name: "Earth", radius: 6371, GM: 398600, color: "#4f8fbf", dark: "#1f4f7e", parent: "sun", features: [[45, -100, 0.6], [-10, -60, 0.45], [5, 20, 0.6], [55, 90, 0.7], [-25, 135, 0.35], [0, 100, 0.2]] },
  moon: { id: "moon", name: "Moon", radius: 1737.4, GM: 4902.8, color: "#bdbdb5", dark: "#74746f", parent: "earth", features: [[30, -20, 0.55], [10, 20, 0.3], [-5, -50, 0.35], [25, 55, 0.2], [-20, 160, 0.25], [30, 320, 0.15]] },
  mars: { id: "mars", name: "Mars", radius: 3389.5, GM: 42828, color: "#c4684a", dark: "#7f3b28", parent: "sun", features: [[-5, 300, 0.45], [20, 70, 0.3], [-30, 110, 0.35], [45, 240, 0.4], [10, 180, 0.3]] },
  jupiter: { id: "jupiter", name: "Jupiter", radius: 69911, GM: 1.2669e8, color: "#d4b08a", dark: "#9a6a4a", parent: "sun" },
  saturn: { id: "saturn", name: "Saturn", radius: 58232, GM: 3.7931e7, color: "#e2cb96", dark: "#b59a62", parent: "sun" },
  uranus: { id: "uranus", name: "Uranus", radius: 25362, GM: 5.794e6, color: "#9fd6dc", dark: "#6aa7b0", parent: "sun" },
  neptune: { id: "neptune", name: "Neptune", radius: 24622, GM: 6.8365e6, color: "#4f6ed1", dark: "#2f428f", parent: "sun" },
  titan: { id: "titan", name: "Titan", radius: 2574.7, GM: 8978, color: "#d9a35a", dark: "#a8742f", parent: "saturn", features: [[-10, 190, 0.5], [30, 90, 0.4]] },
  ceres: { id: "ceres", name: "Ceres", radius: 473, GM: 62.6, color: "#9a9690", dark: "#66625d", parent: "sun", schematic: "Asteroid-belt position is schematic.", helio: { a: 2.77, e: 0.08, w: 154, M: 40, ep: "2020-01-01" }, features: [[10, 240, 0.2], [-20, 30, 0.2]] },
  vesta: { id: "vesta", name: "Vesta", radius: 262.7, GM: 17.3, color: "#aaa59c", dark: "#76716a", parent: "sun", schematic: "Asteroid-belt position is schematic.", helio: { a: 2.36, e: 0.09, w: 256, M: 100, ep: "2020-01-01" } },
  eros: { id: "eros", name: "433 Eros", radius: 8.4, GM: 0.0004463, color: "#b09a82", dark: "#7c6a58", parent: "sun", schematic: "Orbital phase is schematic.", helio: { a: 1.458, e: 0.223, w: 123, M: 210, ep: "2020-01-01" } },
  itokawa: { id: "itokawa", name: "25143 Itokawa", radius: 0.16, GM: 2.1e-9, color: "#a58f78", dark: "#76624f", parent: "sun", schematic: "Orbital phase is schematic.", helio: { a: 1.324, e: 0.28, w: 163, M: 60, ep: "2020-01-01" } },
  ryugu: { id: "ryugu", name: "162173 Ryugu", radius: 0.45, GM: 3e-8, color: "#6f6b66", dark: "#47443f", parent: "sun", schematic: "Orbital phase is schematic.", helio: { a: 1.19, e: 0.19, w: 253, M: 300, ep: "2020-01-01" } },
  bennu: { id: "bennu", name: "101955 Bennu", radius: 0.245, GM: 4.9e-9, color: "#605d58", dark: "#3d3b37", parent: "sun", schematic: "Orbital phase is schematic.", helio: { a: 1.126, e: 0.204, w: 68, M: 120, ep: "2020-01-01" } },
  "67p": { id: "67p", name: "Comet 67P", radius: 1.65, GM: 6.67e-7, color: "#8a8378", dark: "#59534a", parent: "sun", schematic: "Orbital phase is schematic.", helio: { a: 3.46, e: 0.64, w: 12, M: 150, ep: "2020-01-01" } },
  dimorphos: { id: "dimorphos", name: "Dimorphos (Didymos)", radius: 0.08, GM: 3.5e-11, color: "#9a948b", dark: "#6a655e", parent: "sun", schematic: "Orbital phase is schematic.", helio: { a: 1.64, e: 0.38, w: 320, M: 20, ep: "2020-01-01" } },
  kamoo: { id: "kamoo", name: "Kamo\u02BBoalewa", radius: 0.02, GM: 1e-12, color: "#a39a8f", dark: "#6e675e", parent: "sun", schematic: "Shown near Earth's orbit.", helio: { a: 1.001, e: 0.1, w: 90, M: 0, ep: "2026-11-30" } },
};

/** Bodies shown on the Mission Map (planets); moons/small bodies are reached by tapping their host. */
export const MAP_BODIES: BodyId[] = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
/** Hosts a craft can be attached to; small bodies attach to the Sun-orbit region. */
export const hostOf = (b: BodyId): BodyId => (b === "moon" ? "earth" : b === "titan" ? "saturn" : b);
export const isSmallBody = (b: BodyId) => !!BODIES[b].helio;
