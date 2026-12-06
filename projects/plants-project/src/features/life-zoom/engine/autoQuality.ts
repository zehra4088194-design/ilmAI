import type { QualityTier } from '../core/types';

const TIERS: QualityTier[] = ['low', 'medium', 'high'];
export const frameRateBounds = (refreshRate: number): [number, number] => refreshRate > 100 ? [60, 100] : [40, 60];

export interface QualitySample {
  now: number;
  fps: number;
  factor: number;
  refreshRate: number;
  tier: QualityTier;
  ceiling: QualityTier;
  automatic: boolean;
  eligible: boolean;
  scene: string;
}

/** Geometry changes need longer evidence than resolution changes, and never exceed the boot ceiling. */
export class AutoQualityGovernor {
  private scene = '';
  private expected: QualityTier | null = null;
  private ceiling: QualityTier | null = null;
  private lastSample: number | null = null;
  private changedAt = 0;
  private readyAt = 0;
  private goodMs = 0;
  private badMs = 0;
  private trial = false;
  private failures = 0;
  private recoverAfter = 0;

  reset() {
    this.scene = ''; this.expected = null; this.ceiling = null; this.lastSample = null;
    this.changedAt = 0; this.readyAt = 0; this.goodMs = 0; this.badMs = 0;
    this.trial = false; this.failures = 0; this.recoverAfter = 0;
  }

  sample(s: QualitySample): QualityTier | null {
    if (!s.automatic) { this.reset(); return null; }
    if (!Number.isFinite(s.now)) return null;
    if (this.expected !== s.tier || this.ceiling !== s.ceiling || this.scene !== s.scene) {
      const externalTier = this.expected !== s.tier || this.ceiling !== s.ceiling;
      this.expected = s.tier; this.ceiling = s.ceiling; this.scene = s.scene;
      this.lastSample = s.now; this.readyAt = s.now + 4000;
      this.goodMs = 0; this.badMs = 0;
      if (externalTier) { this.changedAt = s.now; this.trial = false; }
      return null;
    }
    const elapsed = this.lastSample === null ? 0 : s.now - this.lastSample;
    this.lastSample = s.now;
    // Background/resume gaps, scene transitions and invalid samples cannot count as stable headroom.
    if (!s.eligible || !Number.isFinite(s.fps) || s.fps <= 0 || !Number.isFinite(s.factor)
        || elapsed < 0 || elapsed > 6000 || s.now < this.readyAt) {
      this.goodMs = 0; this.badMs = 0;
      return null;
    }
    const [lower, upper] = frameRateBounds(s.refreshRate);
    this.goodMs = s.fps >= upper && s.factor >= 0.95 ? this.goodMs + elapsed : 0;
    this.badMs = s.fps < lower ? this.badMs + elapsed : 0;
    if (this.trial && s.now - this.changedAt > 20000) this.trial = false;
    const index = TIERS.indexOf(s.tier), ceiling = TIERS.indexOf(s.ceiling);
    const downDelay = this.trial ? 4000 : 8000;
    if (index > 0 && this.badMs >= (this.trial ? 4000 : 6000)
        && s.now - this.changedAt >= downDelay && (s.factor <= 0.02 || this.trial)) {
      if (this.trial) {
        this.failures++;
        this.recoverAfter = s.now + Math.min(600000, 120000 * 2 ** (this.failures - 1));
      }
      return this.change(TIERS[index - 1], s.now, false);
    }
    if (index < ceiling && this.goodMs >= 30000 && s.now - this.changedAt >= 45000 && s.now >= this.recoverAfter) {
      return this.change(TIERS[index + 1], s.now, true);
    }
    return null;
  }

  private change(tier: QualityTier, now: number, trial: boolean): QualityTier {
    this.expected = tier; this.changedAt = now; this.readyAt = now + 2500;
    this.goodMs = 0; this.badMs = 0; this.trial = trial;
    return tier;
  }
}
