import { useSyncExternalStore } from "react";
import { getTracker } from "@/modules/campaign/runtime";
import type { TrackerView } from "@/modules/campaign/tracker";
import type { Save } from "@/modules/campaign/store";

/** Live tracker state: the active mission, toasts, and which overlays are open. */
export function useView(): TrackerView {
  const tracker = getTracker();
  return useSyncExternalStore(tracker.subscribe, tracker.getView, tracker.getView);
}

/** The save game. Re-renders about once a second while something is changing, immediately on unlocks. */
export function useSave(): Save {
  const store = getTracker().store;
  return useSyncExternalStore(store.subscribe, () => store.snapshot, () => store.snapshot);
}

export const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
