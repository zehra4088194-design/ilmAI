// FPS-driven quality scaler. Pure: feed it frame times, read the tier. Hysteresis avoids flapping.
import type { QualitySetting, QualityTier } from "./settings.ts";

export type Budget = {
  /** Nebula + star backdrop at all. It needs mix-blend-mode on the sandbox canvas, which is the costliest effect on weak GPUs. */
  backdrop: boolean;
  starLayers: number;
  twinkle: boolean;
  bloom: "off" | "lite" | "full";
  grain: boolean;
  /** Max trail points per body that the sim's trails and our trail styles may show (null = engine default). */
  trailCap: number | null;
  /** Total trail points the style overlay may draw per frame. */
  trailPointBudget: number;
  /** Overlay/backdrop canvas resolution multiplier vs CSS pixels (before DPR). */
  resScale: number;
  /** Redraw the animated backdrop every N frames. */
  backdropEvery: number;
  /** Audio noise bed etc. */
  audioLite: boolean;
};

export const BUDGETS: Record<QualityTier, Budget> = {
  high: { backdrop: true, starLayers: 3, twinkle: true, bloom: "full", grain: true, trailCap: null, trailPointBudget: 7000, resScale: 1, backdropEvery: 2, audioLite: false },
  med: { backdrop: true, starLayers: 2, twinkle: true, bloom: "lite", grain: false, trailCap: 200, trailPointBudget: 3000, resScale: 0.75, backdropEvery: 3, audioLite: false },
  low: { backdrop: false, starLayers: 1, twinkle: false, bloom: "off", grain: false, trailCap: 80, trailPointBudget: 1000, resScale: 0.5, backdropEvery: 3, audioLite: true },
};

const ORDER: QualityTier[] = ["low", "med", "high"];
export const tierRank = (t: QualityTier) => ORDER.indexOf(t);

export type ScalerConfig = {
  downBelowFps: number; // drop a tier when smoothed fps stays under this ...
  downAfterMs: number; // ... for this long
  upAboveFps: number; // raise a tier when smoothed fps stays over this ...
  upAfterMs: number; // ... for this long
  cooldownMs: number; // minimum gap between changes
};
export const DEFAULT_SCALER: ScalerConfig = { downBelowFps: 40, downAfterMs: 1200, upAboveFps: 56, upAfterMs: 8000, cooldownMs: 3000 };

export class QualityScaler {
  tier: QualityTier;
  fps = 60;
  private lowMs = 0;
  private highMs = 0;
  private sinceChange = 1e9;
  setting: QualitySetting;
  private readonly cfg: ScalerConfig;

  constructor(setting: QualitySetting = "auto", cfg: ScalerConfig = DEFAULT_SCALER, startTier: QualityTier = "high") {
    this.setting = setting;
    this.cfg = cfg;
    this.tier = setting === "auto" ? startTier : setting;
  }

  setSetting(setting: QualitySetting) {
    if (this.setting === setting) return;
    this.setting = setting;
    this.lowMs = this.highMs = 0;
    if (setting !== "auto") this.tier = setting;
  }

  /** Feed one frame's duration in ms. Returns true when the tier changed. */
  frame(dtMs: number): boolean {
    // Ignore long interruptions, but sustained 2–4 fps still needs a quality
    // reduction. The runtime resets its clock when the sandbox is hidden.
    if (!Number.isFinite(dtMs) || dtMs <= 0 || dtMs > 1000) return false;
    const inst = 1000 / dtMs;
    this.fps += (inst - this.fps) * 0.08;
    this.sinceChange += dtMs;
    if (this.setting !== "auto") return false;
    if (this.fps < this.cfg.downBelowFps) {
      this.lowMs += dtMs;
      this.highMs = 0;
    } else if (this.fps > this.cfg.upAboveFps) {
      this.highMs += dtMs;
      this.lowMs = 0;
    } else {
      this.lowMs = Math.max(0, this.lowMs - dtMs);
      this.highMs = Math.max(0, this.highMs - dtMs);
    }
    if (this.sinceChange < this.cfg.cooldownMs) return false;
    const rank = tierRank(this.tier);
    if (this.lowMs >= this.cfg.downAfterMs && rank > 0) return this.move(ORDER[rank - 1]!);
    if (this.highMs >= this.cfg.upAfterMs && rank < ORDER.length - 1) return this.move(ORDER[rank + 1]!);
    return false;
  }

  private move(next: QualityTier) {
    this.tier = next;
    this.lowMs = this.highMs = 0;
    this.sinceChange = 0;
    // after a drop, assume we are at the threshold so a sustained bad run is needed to drop again
    this.fps = Math.max(this.fps, this.cfg.downBelowFps + 2);
    return true;
  }

  get budget(): Budget {
    return BUDGETS[this.tier];
  }
}
