'use client';
/** FROZEN CONTRACT. Scenes read live simulation values through this hook. Model lives in ../simulation/model.ts */
import { useMemo } from 'react';
import { useLZ } from './store';
import { computeSim } from '../simulation/model';
import type { SimOutputs } from './types';

export function useSimOutputs(): SimOutputs {
  const sim = useLZ((s) => s.sim);
  return useMemo(() => computeSim(sim), [sim]);
}
