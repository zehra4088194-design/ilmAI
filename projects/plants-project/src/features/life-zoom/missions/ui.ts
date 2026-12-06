'use client';
/**
 * Session 7 — small UI-only zustand store for the mission player. It never touches the shared `useLZ` store's shape
 * (mission progress itself lives in useLZ.mission); this only holds transient presentation state that the DOM panels
 * and the canvas tracer both need (React context is not bridged into <Canvas>, a store is).
 */
import { create } from 'zustand';

export type Speed = 0.75 | 1 | 1.5;
export const SPEEDS: readonly Speed[] = [0.75, 1, 1.5];
/** idle = no mission · settling = waiting for the level transition/camera · running = the step's narration clock is ticking */
export type Phase = 'idle' | 'settling' | 'running';

interface MissionUI {
  pickerOpen: boolean;
  speed: Speed;
  /** Web Speech narration. Default OFF, session-only. */
  narrate: boolean;
  phase: Phase;
  /** Incremented every time a step enters its running phase (the tracer restarts its path on change). */
  stepKey: number;
  /** 0..1 progress of the current step's narration clock (published ~10×/s). */
  progress: number;
  /** Pixels the bottom slot occupies, so the HUD columns can be lifted above it. */
  bottomInset: number;
  /** The learner navigated away from the step's scene; the mission is paused until they resume or exit. */
  strayed: boolean;
  /** Bump to make the runner restart the current step (used by "Resume"). */
  restartToken: number;
  recap: { missionId: string; run: number } | null;

  setPickerOpen: (b: boolean) => void;
  setSpeed: (s: Speed) => void;
  cycleSpeed: () => void;
  setNarrate: (b: boolean) => void;
  setPhase: (p: Phase) => void;
  bumpStep: () => void;
  setProgress: (n: number) => void;
  setBottomInset: (n: number) => void;
  setStrayed: (b: boolean) => void;
  restart: () => void;
  openRecap: (missionId: string) => void;
  closeRecap: () => void;
}

export const useMissionUI = create<MissionUI>()((set) => ({
  pickerOpen: false,
  speed: 1,
  narrate: false,
  phase: 'idle',
  stepKey: 0,
  progress: 0,
  bottomInset: 0,
  strayed: false,
  restartToken: 0,
  recap: null,

  setPickerOpen: (pickerOpen) => set({ pickerOpen }),
  setSpeed: (speed) => set({ speed }),
  cycleSpeed: () => set((s) => ({ speed: SPEEDS[(SPEEDS.indexOf(s.speed) + 1) % SPEEDS.length] })),
  setNarrate: (narrate) => set({ narrate }),
  setPhase: (phase) => set({ phase }),
  bumpStep: () => set((s) => ({ stepKey: s.stepKey + 1 })),
  setProgress: (progress) => set({ progress }),
  setBottomInset: (bottomInset) => set((s) => (s.bottomInset === bottomInset ? s : { bottomInset })),
  setStrayed: (strayed) => set({ strayed }),
  restart: () => set((s) => ({ restartToken: s.restartToken + 1, strayed: false })),
  openRecap: (missionId) => set((s) => ({ recap: { missionId, run: (s.recap?.run ?? 0) + 1 } })),
  closeRecap: () => set({ recap: null }),
}));
