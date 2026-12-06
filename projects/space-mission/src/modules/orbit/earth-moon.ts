import { A_MOON, ATMO_TOP, MU_EARTH, MU_MOON, N_MOON, R_EARTH, R_MOON } from "./constants.ts";
import { circularSpeed, orbit2D, type Orbit2D } from "./kepler.ts";
import { makeAttractors, type Attractor, type Ship, type ShipConfig, type World } from "./ship-core.ts";

/**
 * Flattened Earth–Moon world: everything in the equatorial plane, Earth fixed at the origin,
 * Moon on a circular orbit with the real sidereal period. Game simplifications (documented in
 * MODULE_orbit.md): coplanar Moon, circular lunar orbit, Earth does not wobble around the barycentre.
 */
export type EarthMoonWorld = World & {
  moonPhase0: number;
  moonAngle(t: number): number;
  moonPos(t: number, out: { x: number; y: number }): void;
};

export function createEarthMoonWorld(moonPhase0 = 0): EarthMoonWorld {
  const vMoon = A_MOON * N_MOON;
  return {
    maxAttractors: 2,
    moonPhase0,
    moonAngle: (t) => moonPhase0 + N_MOON * t,
    moonPos(t, out) {
      const a = moonPhase0 + N_MOON * t;
      out.x = A_MOON * Math.cos(a);
      out.y = A_MOON * Math.sin(a);
    },
    attractors(t: number, out: Attractor[]) {
      const e = out[0];
      e.x = 0;
      e.y = 0;
      e.gm = MU_EARTH;
      e.radius = R_EARTH;
      e.atmo = ATMO_TOP;
      e.soft = 0;
      e.vx = 0;
      e.vy = 0;
      e.ind = 0;
      const m = out[1];
      const a = moonPhase0 + N_MOON * t;
      const c = Math.cos(a),
        s = Math.sin(a);
      m.x = A_MOON * c;
      m.y = A_MOON * s;
      m.gm = MU_MOON;
      m.radius = R_MOON;
      m.atmo = 0;
      m.soft = 0;
      m.vx = -vMoon * s;
      m.vy = vMoon * c;
      m.ind = 1;
      return 2;
    },
  };
}

export const newEarthMoonAttractors = () => makeAttractors(2);

/** Default ship: game-scale 10 m/s² thrust so burns finish in minutes of sim time. */
export const DEFAULT_SHIP: ShipConfig = { thrustAccel: 0.01, dvBudget: 6, turnRate: 1.6 };

/** State of a circular orbit around Earth at polar angle `angle`; dir +1 = counter-clockwise. */
export function circularState(r: number, angle: number, dir = 1) {
  const v = circularSpeed(r) * dir;
  return {
    x: r * Math.cos(angle),
    y: r * Math.sin(angle),
    vx: -v * Math.sin(angle),
    vy: v * Math.cos(angle),
  };
}

export const orbitAboutEarth = (s: Pick<Ship, "x" | "y" | "vx" | "vy">): Orbit2D =>
  orbit2D(s.x, s.y, s.vx, s.vy, MU_EARTH);

/** Altitude above Earth's equatorial radius, km. */
export const altitude = (s: Pick<Ship, "x" | "y">) => Math.hypot(s.x, s.y) - R_EARTH;

export function distToMoon(s: Pick<Ship, "x" | "y">, w: EarthMoonWorld, t: number) {
  const m = { x: 0, y: 0 };
  w.moonPos(t, m);
  return Math.hypot(s.x - m.x, s.y - m.y);
}

/** A kinematic object on a circular orbit around Earth (ISS, debris, GEO slot). */
export type CircularBody = {
  id: string;
  name: string;
  r: number;
  angle0: number;
  dir: 1 | -1;
};

export function circularBodyAt(b: CircularBody, t: number, out: { x: number; y: number; vx: number; vy: number }) {
  const w = (b.dir * Math.sqrt(MU_EARTH / (b.r * b.r * b.r))) as number;
  const a = b.angle0 + w * t;
  const v = Math.abs(w) * b.r * b.dir;
  out.x = b.r * Math.cos(a);
  out.y = b.r * Math.sin(a);
  out.vx = -v * Math.sin(a);
  out.vy = v * Math.cos(a);
}
