// Haptic patterns (ms on/off/on...). navigator.vibrate exists on Android Chrome/Firefox; iOS Safari has none.
export type HapticName = "tick" | "launch" | "merge" | "supernova" | "missionComplete" | "step" | "warning";

export const PATTERNS: Record<HapticName, number | number[]> = {
  tick: 8,
  launch: 14,
  merge: [12, 40, 18],
  supernova: [30, 40, 50, 40, 140],
  missionComplete: [40, 60, 40, 60, 120],
  step: 12,
  warning: [60, 50, 60],
};

type Nav = { vibrate?: (p: number | number[]) => boolean };

export function createHaptics(getNav: () => Nav | undefined, now: () => number = () => Date.now()) {
  let last = 0;
  return {
    supported: () => typeof getNav()?.vibrate === "function",
    /** Returns true if a vibration was requested. Throttled to one per 60 ms. */
    fire(name: HapticName, enabled: boolean, reducedMotion = false): boolean {
      const nav = getNav();
      if (!enabled || reducedMotion || typeof nav?.vibrate !== "function") return false;
      const t = now();
      if (t - last < 60) return false;
      last = t;
      try {
        return nav.vibrate(PATTERNS[name]);
      } catch {
        return false;
      }
    },
  };
}
