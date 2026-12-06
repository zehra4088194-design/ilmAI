import { create } from 'zustand';
import { LAST_STEP, LIVE_FIRST, LIVE_LAST } from './stoich';

/** Local (module-only) UI state for the stepper. NOT persisted. */
interface CycleUI {
  /** index into STEPS */
  step: number;
  /** 'live' = endless animated loop driven by the simulation; 'step' = the student drives it */
  mode: 'live' | 'step';
  playing: boolean;
  speed: 0.5 | 1 | 2;
  /** performance.now() of the last step change (animations key off this) */
  changedAt: number;
  tableOpen: boolean;
  panelOpen: boolean;
  next: () => void;
  prev: () => void;
  reset: () => void;
  goLive: () => void;
  enterStepMode: () => void;
  togglePlay: () => void;
  setSpeed: (s: 0.5 | 1 | 2) => void;
  advanceLive: () => void;
  setTableOpen: (b: boolean) => void;
  setPanelOpen: (b: boolean) => void;
}

const now = () => (typeof performance === 'undefined' ? 0 : performance.now());

export const useCycle = create<CycleUI>((set, get) => ({
  step: LIVE_FIRST, mode: 'live', playing: true, speed: 1, changedAt: 0, tableOpen: true, panelOpen: false,
  next: () => {
    const s = get();
    const step = Math.min(LAST_STEP, (s.mode === 'live' ? 0 : s.step) + 1);
    set({ mode: 'step', step, changedAt: now(), playing: s.mode === 'step' ? s.playing && step < LAST_STEP : false });
  },
  prev: () => {
    const s = get();
    set({ mode: 'step', step: Math.max(0, s.mode === 'live' ? 0 : s.step - 1), changedAt: now(), playing: false });
  },
  reset: () => set({ mode: 'step', step: 0, changedAt: now(), playing: false }),
  goLive: () => set({ mode: 'live', step: LIVE_FIRST, playing: true, changedAt: now() }),
  enterStepMode: () => set({ mode: 'step', step: 0, playing: false, panelOpen: true, changedAt: now() }),
  togglePlay: () => {
    const s = get();
    if (s.mode === 'step' && !s.playing && s.step >= LAST_STEP) set({ step: 0, playing: true, changedAt: now() });
    else set({ playing: !s.playing });
  },
  setSpeed: (speed) => set({ speed }),
  advanceLive: () => set((s) => ({ step: s.step >= LIVE_LAST ? LIVE_FIRST : s.step + 1, changedAt: now() })),
  setTableOpen: (tableOpen) => set({ tableOpen }),
  setPanelOpen: (panelOpen) => set({ panelOpen }),
}));
