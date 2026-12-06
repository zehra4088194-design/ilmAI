// Optional gamepad support: standard-mapping buttons -> the app's existing keyboard shortcuts.
export type PadAction = { key: string; code: string };

/** Standard Gamepad mapping button index -> keyboard event. */
export const PAD_MAP: Record<number, PadAction> = {
  0: { key: " ", code: "Space" }, // A: pause / play
  1: { key: "Escape", code: "Escape" }, // B: deselect / cancel
  3: { key: "t", code: "KeyT" }, // Y: trails
  4: { key: "[", code: "BracketLeft" }, // LB: slower
  5: { key: "]", code: "BracketRight" }, // RB: faster
  8: { key: "f", code: "KeyF" }, // Back: FPS meter
  9: { key: "?", code: "Slash" }, // Start: shortcuts
  14: { key: ",", code: "Comma" }, // D-pad left: epoch down
  15: { key: ".", code: "Period" }, // D-pad right: epoch up
};
export const PRESET_BUTTON = 2; // X: cycle presets 1..5

/** Edge detection: actions for buttons that went down since the previous poll. */
export function padActions(pressed: readonly boolean[], prev: readonly boolean[], presetCursor: number): { actions: PadAction[]; presetCursor: number } {
  const actions: PadAction[] = [];
  let cursor = presetCursor;
  for (let i = 0; i < pressed.length; i++) {
    if (!pressed[i] || prev[i]) continue;
    if (i === PRESET_BUTTON) {
      cursor = (cursor + 1) % 5;
      actions.push({ key: String(cursor + 1), code: `Digit${cursor + 1}` });
    } else if (PAD_MAP[i]) actions.push(PAD_MAP[i]!);
  }
  return { actions, presetCursor: cursor };
}
