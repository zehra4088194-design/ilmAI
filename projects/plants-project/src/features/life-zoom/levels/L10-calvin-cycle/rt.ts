/**
 * Module-level "runtime rates" shared by the scene parts (one L10 scene is mounted at a time).
 * Written once per render by <Scene/> from useSimOutputs(); READ inside useFrame (no re-renders).
 */
import type { PlantType } from '../../core/types';

export interface Rates {
  type: PlantType;
  /** effective Calvin-cycle turnover 0–1 (CAM: night = 0, day = light-driven) */
  T: number;
  /** light-reaction activity 0–1 = ATP/NADPH supply */
  L: number;
  /** stomatal openness 0–1 */
  S: number;
  /** photorespiration visual intensity 0–1 */
  v: number;
  /** raw sim photorespirationFrac */
  frac: number;
  night: boolean;
  reduced: boolean;
  /** 0–1 CO₂ stream strength reaching RuBisCO */
  co2: number;
}

export const RT: Rates = { type: 'c3', T: 0.6, L: 0.6, S: 0.8, v: 0.1, frac: 0.05, night: false, reduced: false, co2: 0.6 };
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
/** damped mode weights (0–1) updated by <ModeDriver/> */
export const MODE = { c3: 1, c4: 0, cam: 0 };
