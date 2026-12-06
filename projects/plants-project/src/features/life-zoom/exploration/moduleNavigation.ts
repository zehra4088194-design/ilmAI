'use client';
import { create } from 'zustand';
import type { LabId } from '../simulation/labs/catalog';

export type SimulationTab = 'controls' | 'graphs' | 'compare';
interface ModuleNavigation {
  lab: { id: LabId | null; key: number } | null;
  simulation: { tab: SimulationTab; key: number } | null;
  requestLab: (id: LabId | null) => void;
  requestSimulation: (tab: SimulationTab) => void;
  consumeLab: (key: number) => void;
  consumeSimulation: (key: number) => void;
}
let nextRequest = 0;

/** One-shot destinations, consumed by the existing workspace after it becomes visible.
 * This preserves each module's own experiment/clock state and avoids synthetic DOM clicks. */
export const useModuleNavigation = create<ModuleNavigation>((set) => ({
  lab: null,
  simulation: null,
  requestLab: (id) => set({ lab: { id, key: ++nextRequest } }),
  requestSimulation: (tab) => set({ simulation: { tab, key: ++nextRequest } }),
  consumeLab: (key) => set((s) => s.lab?.key === key ? { lab: null } : s),
  consumeSimulation: (key) => set((s) => s.simulation?.key === key ? { simulation: null } : s),
}));
