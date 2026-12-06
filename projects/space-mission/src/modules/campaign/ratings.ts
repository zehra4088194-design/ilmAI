import type { Goal, Level } from "../../lib/sim/levels.ts";

/**
 * Star rules (shown to the player as three ticks):
 *   ★ Complete the goal.
 *   ★ Fast: finish within the par time (simulated seconds, so Time speed counts, pausing does not).
 *   ★ Efficient: add no more than the par number of bodies (belts count as one each).
 * Par values are tuned guesses, not physics. A level can override them with `par: { time, spawns }`
 * (an optional field the Campaign reads; the base Level type does not declare it).
 */
export type Par = { time: number; spawns: number };
export type ParContext = { rocks?: number };

export const MIN_PAR_TIME = 10;

export function parFor(goal: Goal | undefined, ctx: ParContext = {}): Par {
  const rocks = ctx.rocks ?? 0;
  if (!goal) return { time: 90, spawns: 6 };
  switch (goal.type) {
    case "orbit": {
      const need = Math.max(1, goal.count - rocks);
      return { time: Math.round(goal.seconds * 1.5 + 10 + need * 4), spawns: need + 2 };
    }
    case "mass":
      return { time: 45, spawns: 4 };
    case "core":
      return { time: 60, spawns: 6 };
    case "escape":
      return { time: Math.round(15 + goal.distance / 60), spawns: 3 };
    case "event":
      return { time: 45, spawns: 1 };
    case "binary":
      return { time: Math.round(goal.seconds * 1.5 + 15), spawns: 2 };
    case "belts":
      return { time: 30, spawns: 3 };
    default:
      return { time: 90, spawns: 6 };
  }
}

/** Par for a level, honouring an optional `par` override on the level object. */
export function levelPar(level: Level, ctx: ParContext = {}): Par {
  const override = (level as Level & { par?: Partial<Par> }).par;
  const base = parFor(level.goal, ctx);
  const time = typeof override?.time === "number" && override.time > 0 ? override.time : base.time;
  const spawns = typeof override?.spawns === "number" && override.spawns >= 0 ? override.spawns : base.spawns;
  return { time: Math.max(MIN_PAR_TIME, time), spawns };
}

export type Rating = { stars: 1 | 2 | 3; fast: boolean; efficient: boolean };

export function rate(par: Par, time: number, spawns: number): Rating {
  const fast = time <= par.time;
  const efficient = spawns <= par.spawns;
  return { stars: (1 + (fast ? 1 : 0) + (efficient ? 1 : 0)) as 1 | 2 | 3, fast, efficient };
}

export function formatTime(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return "-";
  const total = Math.max(0, Math.round(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${total % 60}s`;
  return `${total}s`;
}
