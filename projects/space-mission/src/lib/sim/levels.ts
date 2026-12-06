import { G, SOFT, STAR, SWATCH, circularSpeed, tangential } from "./constants.ts";
import { SOLAR, SPECTRAL, type SpectralClass } from "./stars.ts";
import type { Body, Engine } from "./engine.ts";

export type Goal =
  | { type: "orbit"; count: number; seconds: number }
  | { type: "mass"; mass: number }
  | { type: "core"; mass: number }
  | { type: "escape"; distance: number }
  | { type: "event"; name: "supernova" | "nova"; count: number }
  | { type: "binary"; seconds: number }
  | { type: "belts"; asteroid: number; kuiper: number };

export type Level = {
  id: string;
  title: string;
  brief: string;
  goal: Goal;
  setup: (engine: Engine) => void;
  /** Epoch time-lapse (Myr per sim second) the mission starts at. Defaults to 0 (frozen). */
  epoch?: number;
};

function addStar(engine: Engine) {
  return engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass: 18000, color: STAR, kind: "star" });
}

function addOrbiter(engine: Engine, star: Body, r: number, angle: number, mass: number, color: string) {
  const dx = Math.cos(angle) * r;
  const dy = Math.sin(angle) * r;
  const v = tangential(dx, dy, circularSpeed(star.mass, r, mass));
  engine.spawn({ x: star.x + dx, y: star.y + dy, vx: v.vx, vy: v.vy, mass, color, kind: "rock" });
}

export const LEVELS: Level[] = [
  {
    id: "first-light",
    title: "First Light",
    brief: "Fling a world sideways so it circles the star for 8 seconds.",
    goal: { type: "orbit", count: 1, seconds: 8 },
    setup: (engine) => void addStar(engine),
  },
  {
    id: "pile-up",
    title: "Pile-up",
    brief: "Let the debris collide until one body reaches 440 mass.",
    goal: { type: "mass", mass: 440 },
    setup: (engine) => {
      const star = addStar(engine);
      if (!star) return;
      for (let i = 0; i < 9; i++) {
        const mass = i % 3 === 0 ? 110 : 22;
        addOrbiter(engine, star, 130 + (i % 3) * 22 + i * 3, i * 0.7, mass, engine.nextColor("rock"));
      }
    },
  },
  {
    id: "great-escape",
    title: "Great Escape",
    brief: "Throw a world fast enough to break free and drift 800 away.",
    goal: { type: "escape", distance: 800 },
    setup: (engine) => {
      const star = addStar(engine);
      if (star) addOrbiter(engine, star, 180, 0.4, 480, SWATCH.world);
    },
  },
  {
    id: "full-house",
    title: "Full House",
    brief: "Keep 4 worlds in orbit together for 12 seconds.",
    goal: { type: "orbit", count: 4, seconds: 12 },
    setup: (engine) => {
      const star = addStar(engine);
      if (star) addOrbiter(engine, star, 240, 2, 2600, SWATCH.giant);
    },
  },
  {
    id: "comet-run",
    title: "Comet Run",
    brief: "Pick Comet and sling it out past 1100. Light things fly far.",
    goal: { type: "escape", distance: 1100 },
    setup: (engine) => void addStar(engine),
  },
  {
    id: "solar-system",
    title: "Solar System",
    brief: "Add worlds until 6 bodies orbit the star together for 20 seconds.",
    goal: { type: "orbit", count: 6, seconds: 20 },
    setup: (engine) => {
      const star = addStar(engine);
      if (!star) return;
      [110, 170, 240, 320].forEach((r, i) => addOrbiter(engine, star, r, i * 1.6, i === 2 ? 2600 : 320, engine.nextColor("rock")));
    },
  },
  {
    id: "neutron-waltz",
    title: "Neutron Waltz",
    brief: "A neutron star is tiny but brutal. Hold 2 worlds in orbit for 10 seconds.",
    goal: { type: "orbit", count: 2, seconds: 10 },
    setup: (engine) => {
      const star = engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass: 60000, color: STAR, kind: "star" });
      if (star) addOrbiter(engine, star, 220, 1, 480, SWATCH.world);
    },
  },
  {
    id: "feed-the-void",
    title: "Feed the Void",
    brief: "Throw everything into the black hole until it passes 232000 mass.",
    goal: { type: "core", mass: 232000 },
    setup: (engine) => {
      const hole = engine.spawn({ x: 0, y: 0, vx: 0, vy: 0, mass: 220000, color: STAR, kind: "star" });
      if (!hole) return;
      for (let i = 0; i < 7; i++) addOrbiter(engine, hole, 150 + i * 28, i * 0.9, i % 2 ? 2600 : 480, engine.nextColor("rock"));
    },
  },
];

function addClass(engine: Engine, cls: SpectralClass, x = 0, y = 0, age?: number) {
  return engine.spawn({
    x,
    y,
    vx: 0,
    vy: 0,
    mass: Math.round(SPECTRAL[cls].solar * SOLAR),
    color: SPECTRAL[cls].color,
    kind: "star",
    form: "ms",
    cls,
    age,
  });
}

LEVELS.push(
  {
    id: "make-a-supernova",
    title: "Make a Supernova",
    brief: "Turn the Epoch dial up and let this blue-white star burn out. Big stars die in a blast.",
    goal: { type: "event", name: "supernova", count: 1 },
    setup: (engine) => {
      const star = addClass(engine, "B", 0, 0);
      if (!star) return;
      addOrbiter(engine, star, 330, 0.5, 2600, SWATCH.giant);
      addOrbiter(engine, star, 460, 3.1, 1400, "#86d9e6");
    },
  },
  {
    id: "build-a-binary",
    title: "Build a Binary",
    brief: "Drop a second star near this one and fling it sideways so the two circle each other for 10 seconds.",
    goal: { type: "binary", seconds: 10 },
    setup: (engine) => void addClass(engine, "G"),
  },
  {
    id: "fade-like-the-sun",
    title: "Fade Like the Sun",
    brief: "Age a Sun-like star. It swells, then sheds a nebula and leaves a white dwarf.",
    goal: { type: "event", name: "nova", count: 1 },
    epoch: 300,
    setup: (engine) => {
      const star = addClass(engine, "G", 0, 0);
      if (star) addOrbiter(engine, star, 420, 1.2, 480, engine.nextColor("rock"));
    },
  },
  {
    id: "belt-builder",
    title: "Belt Builder",
    brief: "Pick Asteroid belt and Kuiper belt, then tap around the star to lay one of each.",
    goal: { type: "belts", asteroid: 1, kuiper: 1 },
    setup: (engine) => {
      const star = addClass(engine, "K");
      if (star) addOrbiter(engine, star, 150, 0.8, 480, "#3f86c9");
    },
  },
);

export type MissionState = { hold: number; progress: number; done: boolean };

export const freshMission = (): MissionState => ({ hold: 0, progress: 0, done: false });

/** Advance a mission by `dt` sim-seconds. Mutates and returns `state`. */
export function evaluate(engine: Engine, level: Level, state: MissionState, dt: number): MissionState {
  if (state.done) return state;
  const star = engine.bodies.reduce<Body | null>(
    (best, b) => (b.kind === "star" && (!best || b.mass > best.mass) ? b : best),
    null,
  );
  const rocks = engine.bodies.filter((b) => b.kind === "rock");
  const goal = level.goal;

  if (goal.type === "event") {
    state.progress = Math.min(1, engine.stats[goal.name] / goal.count);
  } else if (goal.type === "belts") {
    const a = engine.belts.filter((b) => b.kind === "asteroid").length;
    const k = engine.belts.filter((b) => b.kind === "kuiper").length;
    state.progress = (Math.min(a, goal.asteroid) + Math.min(k, goal.kuiper)) / (goal.asteroid + goal.kuiper);
  } else if (goal.type === "binary") {
    const stars = engine.bodies.filter((b) => b.kind === "star" && b.form !== "hole" && b.mass >= 5000);
    let paired = false;
    for (let i = 0; i < stars.length && !paired; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const a = stars[i]!;
        const b = stars[j]!;
        const r = Math.hypot(a.x - b.x, a.y - b.y);
        const v2 = (a.vx - b.vx) ** 2 + (a.vy - b.vy) ** 2;
        const energy = 0.5 * v2 - (G * (a.mass + b.mass)) / Math.sqrt(r * r + SOFT * SOFT);
        if (energy < 0 && r > a.radius + b.radius + 6 && r < 520) {
          paired = true;
          break;
        }
      }
    }
    state.hold = paired ? state.hold + dt : 0;
    state.progress = Math.min(1, state.hold / goal.seconds);
  } else if (goal.type === "mass" || goal.type === "core") {
    const pool = goal.type === "mass" ? rocks : engine.bodies;
    const top = pool.reduce((m, b) => Math.max(m, b.mass), 0);
    state.progress = Math.min(1, top / goal.mass);
  } else if (!star) {
    state.hold = 0;
    state.progress = 0;
  } else {
    const rel = rocks.map((b) => {
      const r = Math.hypot(b.x - star.x, b.y - star.y);
      const v2 = (b.vx - star.vx) ** 2 + (b.vy - star.vy) ** 2;
      const energy = 0.5 * v2 - (G * star.mass) / Math.sqrt(r * r + SOFT * SOFT);
      return { r, energy };
    });
    if (goal.type === "orbit") {
      const bound = rel.filter((b) => b.energy < 0 && b.r > 45 && b.r < 600).length;
      state.hold = bound >= goal.count ? state.hold + dt : 0;
      state.progress = Math.min(1, state.hold / goal.seconds);
    } else {
      const far = rel.reduce((m, b) => (b.energy > 0 ? Math.max(m, b.r) : m), 0);
      state.progress = Math.min(1, far / goal.distance);
    }
  }
  if (state.progress >= 1) state.done = true;
  return state;
}
