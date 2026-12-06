// Tiny observable stores shared by the runtime (non-React) and the React overlays/panel.
import { advance, finished, initialTutorial, next, skip, type Signal, type TutorialState } from "./tutorial.ts";
import { updateSettings } from "./settings.ts";
import type { QualitySetting, QualityTier } from "./settings.ts";

export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next: T) {
      if (Object.is(next, value)) return;
      value = next;
      for (const l of [...listeners]) l();
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}

export type Stats = { fps: number; ms: number; tier: QualityTier; setting: QualitySetting; bodies: number; drops: number };
export const statsStore = createStore<Stats>({ fps: 60, ms: 16.7, tier: "high", setting: "auto", bodies: 0, drops: 0 });
export const shortcutsStore = createStore(false);
export const tutorialStore = createStore<TutorialState | null>(null);

function settle(state: TutorialState | null) {
  tutorialStore.set(state);
  if (state && finished(state)) updateSettings({ tutorialDone: true });
}
export const startTutorial = () => tutorialStore.set(initialTutorial());
export const signalTutorial = (signal: Signal) => {
  const s = tutorialStore.get();
  if (s) settle(advance(s, signal));
};
export const nextTutorial = () => {
  const s = tutorialStore.get();
  if (s) settle(next(s));
};
export const skipTutorial = () => {
  const s = tutorialStore.get();
  if (s) settle(skip(s));
};
export const closeTutorial = () => tutorialStore.set(null);
