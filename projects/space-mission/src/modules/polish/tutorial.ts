// First-run tutorial state machine (5 steps). Pure.
export type Signal = "placed" | "flung" | "navigated" | "inspected" | "explored";

export type TutorialStep = { id: Signal; title: string; body: { touch: string; pointer: string } };

export const STEPS: TutorialStep[] = [
  { id: "placed", title: "Place a world", body: { touch: "Tap an empty spot in space to drop the selected body.", pointer: "Click an empty spot in space to drop the selected body." } },
  { id: "flung", title: "Fling it", body: { touch: "Press on empty space, drag away and release. The longer the drag, the faster it flies.", pointer: "Press on empty space, drag away and release. The longer the drag, the faster it flies." } },
  { id: "navigated", title: "Zoom and pan", body: { touch: "Pinch with two fingers to zoom. Turn on Pan to drag the view.", pointer: "Scroll to zoom. Right-drag or middle-drag to pan." } },
  { id: "inspected", title: "Inspect a body", body: { touch: "Tap a world to open its info card.", pointer: "Click a world (without dragging) to open its info card." } },
  { id: "explored", title: "Bend time", body: { touch: "Move the Time or Epoch slider, or start a mission from the top bar.", pointer: "Move the Time or Epoch slider (or press , and .), or start a mission from the top bar." } },
];

export type TutorialState = { index: number; status: "active" | "done" | "skipped" };
export const initialTutorial = (): TutorialState => ({ index: 0, status: "active" });

/** A signal advances only if it matches the current step. */
export function advance(state: TutorialState, signal: Signal): TutorialState {
  if (state.status !== "active") return state;
  if (STEPS[state.index]?.id !== signal) return state;
  return next(state);
}

/** Manual "Next" button: always allowed. */
export function next(state: TutorialState): TutorialState {
  if (state.status !== "active") return state;
  const index = state.index + 1;
  return index >= STEPS.length ? { index: STEPS.length - 1, status: "done" } : { index, status: "active" };
}

export const skip = (state: TutorialState): TutorialState => (state.status === "active" ? { ...state, status: "skipped" } : state);
export const finished = (state: TutorialState) => state.status !== "active";
