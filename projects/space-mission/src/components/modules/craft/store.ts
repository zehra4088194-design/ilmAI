import { create } from "zustand";
import { EMPTY_FILTERS, type Filters } from "../../../modules/craft/types";

export const DATA_EPOCH_MS = Date.UTC(2026, 10, 30, 12);
export const START_MS = Date.UTC(1957, 9, 4, 12);
/** Timeline end: today, but never earlier than the catalogue's as-of date. */
export const TODAY_MS = Math.max(Date.now(), DATA_EPOCH_MS);

type S = {
  filters: Filters;
  dateMs: number;
  selected: string | null;
  setFilters: (p: Partial<Filters>) => void;
  resetFilters: () => void;
  setDate: (ms: number) => void;
  select: (id: string | null) => void;
};
export const useAtlas = create<S>((set) => ({
  filters: EMPTY_FILTERS,
  dateMs: TODAY_MS,
  selected: null,
  setFilters: (p) => set((s) => ({ filters: { ...s.filters, ...p } })),
  resetFilters: () => set({ filters: EMPTY_FILTERS }),
  setDate: (ms) => set({ dateMs: Math.min(TODAY_MS, Math.max(START_MS, ms)) }),
  select: (id) => set({ selected: id }),
}));
