/** Experience-local, in-memory UI state (no localStorage — see REPORT contract request for persisted prefs). */
import { create } from 'zustand';

export type CaptionSize = 'sm' | 'md' | 'lg';
export type MotionPref = 'auto' | 'on' | 'off';
export type InputMode = 'touch' | 'mouse';

/** Modal ids written to useLZ.openModal so other modules' modals and ours never stack. */
export const MODAL = { menu: 'exp-menu', help: 'exp-help', settings: 'exp-settings', photo: 'exp-photo' } as const;

interface ExpState {
  muted: boolean;
  volume: number; // 0..1
  captionSize: CaptionSize;
  motionPref: MotionPref;
  inputMode: InputMode;
  introOpen: boolean;
  coachOpen: boolean;
  tourOpen: boolean;
  fullscreen: boolean;
  set: (p: Partial<Omit<ExpState, 'set'>>) => void;
}

const coarse = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;

export const useExp = create<ExpState>((set) => ({
  muted: true,
  volume: 0.6,
  captionSize: 'md',
  motionPref: 'auto',
  inputMode: coarse() ? 'touch' : 'mouse',
  introOpen: false,
  coachOpen: false,
  tourOpen: false,
  fullscreen: false,
  set: (p) => set(p),
}));

export const CAPTION_PX: Record<CaptionSize, number> = { sm: 14, md: 17, lg: 21 };
