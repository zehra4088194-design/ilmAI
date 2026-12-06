// Decide which soundtrack scale the sandbox is "in" from what is on the field. Pure.
export type SituationBody = { kind: string; form: string };

export function sandboxScale(bodies: readonly SituationBody[]): "sandbox" | "solar" | "stellar" | "blackhole" {
  let stars = 0;
  let rocks = 0;
  let exotic = false;
  for (const b of bodies) {
    if (b.form === "hole") return "blackhole";
    if (b.kind === "star") {
      stars++;
      if (b.form === "giant" || b.form === "supergiant" || b.form === "wd" || b.form === "neutron" || b.form === "protostar") exotic = true;
    } else rocks++;
  }
  if (exotic || stars >= 2) return "stellar";
  if (stars >= 1 && rocks >= 1) return "solar";
  return "sandbox";
}

/** Debounce scale changes: a new scale must persist for `holdMs` before it is adopted. */
export class ScaleHold {
  current: string;
  private pending: string | null = null;
  private since = 0;
  private readonly holdMs: number;
  constructor(initial: string, holdMs = 1500) {
    this.current = initial;
    this.holdMs = holdMs;
  }
  /** Returns the new scale when it changes, otherwise null. */
  update(candidate: string, nowMs: number): string | null {
    if (candidate === this.current) {
      this.pending = null;
      return null;
    }
    if (this.pending !== candidate) {
      this.pending = candidate;
      this.since = nowMs;
      return null;
    }
    if (nowMs - this.since >= this.holdMs) {
      this.current = candidate;
      this.pending = null;
      return candidate;
    }
    return null;
  }
}
