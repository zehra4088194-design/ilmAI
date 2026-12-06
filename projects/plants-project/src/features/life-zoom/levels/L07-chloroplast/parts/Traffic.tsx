'use client';
import { FlowParticles, useSimOutputs } from '../../../engine/kit';
import type { QualityTier, Vec3 } from '../../../core/types';
import { pick } from './shared';
import { P_ATP, P_G3P, P_NADPH } from './Stroma';

/* colour code: light gold · water blue · CO₂ grey-violet · O₂ pink-red · ATP amber · NADPH magenta */
const P_PHOTON_A: Vec3[] = [[-1.6, 3.6, 0.9], [-1.3, 2.2, 0.7], [-1.0, 0.9, 0.5]];
const P_PHOTON_B: Vec3[] = [[-0.6, 3.6, 1.0], [-0.7, 2.1, 0.7], [-0.85, 0.85, 0.5]];
const P_WATER: Vec3[] = [[-4.2, -1.5, 1.0], [-2.8, -0.9, 0.8], [-1.6, -0.2, 0.6], [-1.05, 0.1, 0.5]];
const P_CO2: Vec3[] = [[4.4, 0.8, 1.1], [3.2, 0.5, 0.8], [2.2, 0.2, 0.7], [1.75, 0.05, 0.7]];
const P_O2: Vec3[] = [[-1.0, 0.7, 0.5], [-1.9, 1.5, 0.8], [-2.8, 2.5, 1.0], [-3.4, 3.6, 1.0]];
const P_ADP: Vec3[] = [[1.5, -0.3, 0.6], [0.8, -0.05, 0.65], [-0.1, 0.0, 0.7], [-0.8, 0.05, 0.6]];
const P_NADP: Vec3[] = [[1.45, -0.5, 0.5], [0.8, -0.25, 0.55], [-0.1, -0.15, 0.6], [-0.85, -0.05, 0.55]];

/** Molecular traffic. Speeds follow useSimOutputs(): light stuff ∝ lightReactionActivity, carbon ∝ calvinTurnover. */
export function Traffic({ q }: { q: QualityTier }) {
  const sim = useSimOutputs();
  const L = sim.lightReactionActivity;
  const C = sim.calvinTurnover;
  const n = (lo: number, mid: number, hi: number) => pick(q, lo, mid, hi);
  const lightOn = L > 0.04;
  const calvinOn = C > 0.04;
  return (
    <group>
      {lightOn && (
        <>
          <FlowParticles points={P_PHOTON_A} count={n(8, 14, 22)} speed={0.12 + 0.3 * L} size={0.045} color="#fde047" />
          <FlowParticles points={P_PHOTON_B} count={n(6, 10, 16)} speed={0.12 + 0.3 * L} size={0.04} color="#fde047" />
          <FlowParticles points={P_WATER} count={n(8, 14, 20)} speed={0.04 + 0.12 * L} size={0.05} color="#38bdf8" />
          <FlowParticles points={P_O2} count={n(5, 9, 12)} speed={0.04 + 0.12 * sim.o2Evolution} size={0.05} color="#fb7185" />
          <FlowParticles points={P_ATP} count={n(5, 8, 11)} speed={0.03 + 0.1 * L} size={0.05} color="#fbbf24" />
          <FlowParticles points={P_NADPH} count={n(5, 8, 11)} speed={0.03 + 0.1 * L} size={0.05} color="#e879f9" />
        </>
      )}
      {(lightOn || calvinOn) && (
        <>
          <FlowParticles points={P_ADP} count={n(4, 7, 10)} speed={0.03 + 0.08 * C} size={0.035} color="#b45309" />
          <FlowParticles points={P_NADP} count={n(4, 7, 10)} speed={0.03 + 0.08 * C} size={0.035} color="#a21caf" />
        </>
      )}
      {calvinOn && (
        <>
          <FlowParticles points={P_CO2} count={n(6, 12, 18)} speed={0.04 + 0.12 * C} size={0.05} color="#a1a1c9" />
          <FlowParticles points={P_G3P} count={n(4, 8, 12)} speed={0.03 + 0.1 * C} size={0.05} color="#d9f99d" />
        </>
      )}
    </group>
  );
}
