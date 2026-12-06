import { isMassive } from "./sim.ts";
import type { Lab, ViewId } from "./lab.ts";

export type Mission = {
  id: string; // prefixed
  title: string;
  goal: string;
  hint: string;
  view: ViewId;
  setup: string | null; // handled by the views ("sun" | "mercury" | "bh" | "merger" | "lens" | "twin")
  progress: (lab: Lab) => { done: boolean; text: string };
};

/** Updates running bests from the live sim (called ~4x/s). */
export function updateBest(lab: Lab) {
  const s = lab.sim;
  const star = s.bodies.find((b) => b.alive && b.kind === "star");
  const hole = s.bodies.find((b) => b.alive && b.kind === "hole" && !b.scripted);
  for (const b of s.bodies) {
    if (!b.alive || isMassive(b.kind) || b.kind === "cloud" || b.kind === "gas") continue;
    const prim = s.bodies.find((q) => q.id === b.prim);
    if (!prim) continue;
    if (prim === star && b.kind === "planet" && b.bound && b.rMin > s.radiusOf(prim)) lab.best.earthRevs = Math.max(lab.best.earthRevs, b.revs);
    if (prim === star && b.precN >= 2 && Number.isFinite(b.precess)) lab.best.mercuryShift = Math.max(lab.best.mercuryShift, (b.precSum / b.precN));
    if (prim === hole && b.bound) {
      const rsU = s.rsOf(prim);
      if (b.revs >= lab.best.holeRevs && b.rMin / rsU <= 6.0 && b.rMin / rsU > 1.5) { lab.best.holeRevs = b.revs; lab.best.holeRmin = b.rMin / rsU; }
    }
  }
}

const deg = (r: number) => (r * 180) / Math.PI;
export const MISSIONS: Mission[] = [
  {
    id: "relativity:earth-in-well", title: "Drop Earth into the Sun's well", view: "fabric", setup: "sun",
    goal: "Put a planet into one full, stable orbit around the star in the spacetime fabric without crashing it.",
    hint: "Choose Drop → Planet. Tap = circular orbit, or drag to flick it sideways. Too slow and it falls in.",
    progress: (l) => ({ done: l.best.earthRevs >= 1, text: `orbits completed: ${Math.min(l.best.earthRevs, 1).toFixed(2)} / 1` }),
  },
  {
    id: "relativity:mercury", title: "Make Mercury precess", view: "fabric", setup: "mercury",
    goal: "Get an elliptical orbit to rotate by at least 12° per orbit (measured over 2+ orbits).",
    hint: "Real Mercury drifts only 43″ per century; here GR is exaggerated. Raise ‘GR strength’ in World, or use the Mercury preset.",
    progress: (l) => ({ done: deg(l.best.mercuryShift) >= 12, text: `best shift: ${deg(l.best.mercuryShift).toFixed(1)}° / orbit (goal 12°)` }),
  },
  {
    id: "relativity:bend-light", title: "Bend a star's light", view: "lens", setup: "lens",
    goal: "Line a background star up behind the lens until the two images merge into an Einstein ring (offset below 0.12 θE).",
    hint: "Drag the blue source toward the lens, or use the offset slider.",
    progress: (l) => ({ done: l.lens.bestU <= 0.12, text: `closest alignment: ${l.lens.bestU >= 9 ? "–" : l.lens.bestU.toFixed(2)} θE (goal ≤ 0.12)` }),
  },
  {
    id: "relativity:orbit-bh", title: "Orbit just outside a black hole", view: "fabric", setup: "bh",
    goal: "Complete 2 orbits around the hole that dip inside 6 r_s (the ISCO is at 3 r_s) without being swallowed.",
    hint: "Tap near the hole for a circular orbit (stable only beyond 3 r_s), or flick tangentially. Watch the rings on the funnel.",
    progress: (l) => ({ done: l.best.holeRevs >= 2, text: `orbits inside 6 r_s: ${Math.min(2, l.best.holeRevs).toFixed(2)} / 2` + (Number.isFinite(l.best.holeRmin) ? ` · closest ${l.best.holeRmin.toFixed(1)} r_s` : "") }),
  },
  {
    id: "relativity:twin", title: "Twin paradox", view: "special", setup: "twin",
    goal: "Fly a round trip so the travelling twin returns at least 10 years younger than the twin at home.",
    hint: "Pick a far star and a speed close to c (try 8 ly at 0.9c), then press Launch and let the trip finish.",
    progress: (l) => ({ done: l.special.twinDone && l.special.twinDiff >= 10, text: l.special.twinDone ? `age gap after the trip: ${l.special.twinDiff.toFixed(1)} yr (goal ≥ 10)` : "launch a trip and let it finish" }),
  },
  {
    id: "relativity:make-gw", title: "Create a gravitational wave", view: "fabric", setup: "merger",
    goal: "Merge two black holes and watch the ripples spread through the fabric.",
    hint: "Press ‘Merge two holes’ in Effects and wait for the final plunge (≈ 20 s at 1× speed).",
    progress: (l) => ({ done: l.sim.stats.mergerDone, text: l.sim.merger ? (l.sim.stats.mergerDone ? "merged!" : `separation ${l.sim.merger.a.toFixed(1)} LU → ${l.sim.merger.aIsco.toFixed(1)} LU (ISCO)`) : "start the merger" }),
  },
];

/** Accept only known, explicitly completed missions from browser storage. */
export function readMissionProgress(raw: string | null): Record<string, boolean> {
  try {
    const value: unknown = JSON.parse(raw ?? "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    const stored = value as Record<string, unknown>;
    return Object.fromEntries(MISSIONS.filter((m) => stored[m.id] === true).map((m) => [m.id, true]));
  } catch { return {}; }
}
