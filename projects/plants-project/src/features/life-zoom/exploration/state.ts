'use client';
import { create } from 'zustand';
import type { Bi, Vec3 } from '../core/types';
import type { ElementSymbol, MaterialId, MoleculeId } from './catalog';

export interface ExploreContext {
  material: MaterialId;
  molecule: MoleculeId;
  element: ElementSymbol;
  sourceLabel: Bi | null;
  sourceNode: string | null;
  entryPoint: Vec3 | null;
}
export const DEFAULT_CONTEXT: ExploreContext = {
  material: 'plant', molecule: 'water', element: 'O', sourceLabel: null, sourceNode: null, entryPoint: null,
};
interface ExploreState extends ExploreContext {
  mapOpen: boolean;
  contextTrail: ExploreContext[];
  setContext: (context: Partial<ExploreContext>) => void;
  setMapOpen: (open: boolean) => void;
  pushContext: () => void;
  restoreContext: (index: number) => void;
  seedTrail: (contexts: ExploreContext[]) => void;
}
export function snapshotContext(s: ExploreContext): ExploreContext {
  return { material: s.material, molecule: s.molecule, element: s.element, sourceLabel: s.sourceLabel, sourceNode: s.sourceNode, entryPoint: s.entryPoint ? [...s.entryPoint] as Vec3 : null };
}
export const useExplore = create<ExploreState>((set, get) => ({
  ...DEFAULT_CONTEXT,
  mapOpen: false,
  contextTrail: [],
  setContext: (context) => set(context),
  setMapOpen: (mapOpen) => set({ mapOpen }),
  pushContext: () => set((s) => ({ contextTrail: [...s.contextTrail, snapshotContext(s)] })),
  restoreContext: (index) => {
    const context = get().contextTrail[index];
    set((s) => ({ ...(context ?? DEFAULT_CONTEXT), contextTrail: s.contextTrail.slice(0, Math.max(0, index)) }));
  },
  seedTrail: (contextTrail) => set({ contextTrail: contextTrail.map(snapshotContext) }),
}));
