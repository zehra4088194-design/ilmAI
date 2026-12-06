'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { guardedStorage } from '../core/persistence';
import { asRecord } from '../core/stateValidation';

interface ViewState {
  labels: 'context' | 'all';
  showControls: boolean;
  setLabels: (labels: ViewState['labels']) => void;
  setShowControls: (showControls: boolean) => void;
}

/** Display choices survive reloads; progress and the actual simulation remain independent. */
export const useView = create<ViewState>()(persist((set) => ({
  labels: 'context',
  showControls: true,
  setLabels: (labels) => set({ labels }),
  setShowControls: (showControls) => set({ showControls }),
}), {
  name: 'life-zoom-view',
  storage: guardedStorage<Pick<ViewState, 'labels' | 'showControls'>>((a, b) => !!a && !!b && a.labels === b.labels && a.showControls === b.showControls),
  partialize: ({ labels, showControls }) => ({ labels, showControls }),
  merge: (persisted, current) => {
    const p = asRecord(persisted);
    return { ...current, labels: p.labels === 'all' || p.labels === 'context' ? p.labels : current.labels, showControls: typeof p.showControls === 'boolean' ? p.showControls : current.showControls };
  },
}));
