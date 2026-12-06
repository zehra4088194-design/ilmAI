/**
 * Playable-spaceship helper for OTHER parts of Apsis (e.g. the main sandbox).
 *
 *   import { SandboxShip } from "@/modules/orbit/ship-helper";
 *   const ship = new SandboxShip({ x, y, vx, vy }, { thrustAccel, dvBudget, turnRate });
 *   // each frame:
 *   ship.step(dt, input, () => bodies.map(b => ({ x: b.x, y: b.y, gm: G * b.mass, radius: b.radius })));
 *   const path = ship.predict(bodies, 600, dt);   // dashed trajectory line
 *
 * It is unit-agnostic: use the sandbox's own world units for positions/velocities and G*M for `gm`.
 */
import {
  applySas,
  createShip,
  dvRemaining,
  makeAttractors,
  predictTrajectory,
  rotateShip,
  stepShip,
  type Attractor,
  type Prediction,
  type Ship,
  type ShipConfig,
  type ShipInput,
  type World,
} from "./ship-core.ts";

export type { Attractor, Prediction, Ship, ShipConfig, ShipInput } from "./ship-core.ts";
export { createShip, dvRemaining, stepShip, rotateShip, predictTrajectory, applySas } from "./ship-core.ts";
export { createEarthMoonWorld, DEFAULT_SHIP } from "./earth-moon.ts";

export type SimpleBody = { x: number; y: number; gm: number; radius?: number; vx?: number; vy?: number; soft?: number };

/** Wrap a list of sandbox bodies as a World whose attractors are re-read each step. */
export function worldFromBodies(get: () => readonly SimpleBody[], max = 64): World {
  return {
    maxAttractors: max,
    attractors(_t: number, out: Attractor[]) {
      const b = get();
      const n = Math.min(b.length, max, out.length);
      for (let i = 0; i < n; i++) {
        const o = out[i];
        o.x = b[i].x;
        o.y = b[i].y;
        o.gm = b[i].gm;
        o.radius = b[i].radius ?? 0;
        o.atmo = 0;
        o.soft = b[i].soft ?? 0;
        o.vx = b[i].vx ?? 0;
        o.vy = b[i].vy ?? 0;
        o.ind = 0;
      }
      return n;
    },
  };
}

export class SandboxShip {
  ship: Ship;
  cfg: ShipConfig;
  private att: Attractor[];
  private pred: Prediction | undefined;

  constructor(
    state: { x: number; y: number; vx: number; vy: number; heading?: number },
    cfg: ShipConfig,
    maxBodies = 64,
  ) {
    this.ship = createShip(state.x, state.y, state.vx, state.vy, state.heading ?? 0);
    this.cfg = cfg;
    this.att = makeAttractors(maxBodies);
  }

  /** Advance by dt seconds of world time. Rotation uses dt too (pass real dt when warping and call rotate separately). */
  step(dt: number, input: ShipInput, bodies: () => readonly SimpleBody[]) {
    const world = worldFromBodies(bodies, this.att.length);
    rotateShip(this.ship, this.cfg, input.turn, dt);
    applySas(this.ship, this.cfg, dt);
    stepShip(this.ship, this.cfg, input.throttle, world, this.att, dt);
  }

  /** Coasting trajectory prediction (array of x,y pairs in `prediction.path`, `count` points). */
  predict(bodies: () => readonly SimpleBody[], maxSpan: number, maxPoints = 600): Prediction {
    const world = worldFromBodies(bodies, this.att.length);
    this.pred = predictTrajectory(this.ship, this.cfg, world, this.att, { maxSpan, maxPoints }, this.pred);
    return this.pred;
  }

  get fuelLeft() {
    return dvRemaining(this.ship, this.cfg);
  }
}

/** Keyboard controller: A/← turn left, D/→ turn right, W/↑/Space thrust, Q prograde hold, E retrograde hold. */
export function attachShipKeys(target: Window | HTMLElement, onSas?: (m: "prograde" | "retrograde") => void) {
  const input: ShipInput & { left: boolean; right: boolean } = { turn: 0, throttle: 0, left: false, right: false };
  const set = (e: KeyboardEvent, down: boolean) => {
    const k = e.key.toLowerCase();
    if (k === "a" || k === "arrowleft") input.left = down;
    else if (k === "d" || k === "arrowright") input.right = down;
    else if (k === "w" || k === "arrowup" || k === " ") input.throttle = down ? 1 : 0;
    else if (down && k === "q") onSas?.("prograde");
    else if (down && k === "e") onSas?.("retrograde");
    else return;
    input.turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    if ((e.target as HTMLElement)?.tagName !== "INPUT") e.preventDefault();
  };
  const kd = (e: Event) => set(e as KeyboardEvent, true);
  const ku = (e: Event) => set(e as KeyboardEvent, false);
  target.addEventListener("keydown", kd);
  target.addEventListener("keyup", ku);
  return {
    input,
    detach() {
      target.removeEventListener("keydown", kd);
      target.removeEventListener("keyup", ku);
    },
  };
}
