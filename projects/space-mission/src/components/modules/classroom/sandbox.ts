import { applyScenario, applySnapshot } from "@/modules/classroom/scenarios";
import type { Scenario, Snapshot } from "@/modules/classroom/types";

export type SandboxResult = "ok" | "no-sandbox";

/** Click the main sim's own toolbar button so its React state stays in sync (no shared-file edits needed). */
function setToggle(title: string, wantPressed: boolean) {
  const el = document.querySelector<HTMLButtonElement>(`button[title^="${title}"]`);
  if (!el) return;
  const pressed = el.getAttribute("aria-pressed") === "true";
  if (pressed !== wantPressed) el.click();
}

/** Load a scenario (or a snapshot) into the main sandbox via window.__apsis. */
export function loadIntoSandbox(src: { scenario?: Scenario; param?: number; snapshot?: Snapshot }): SandboxResult {
  const api = typeof window !== "undefined" ? window.__apsis : undefined;
  if (!api) return "no-sandbox";
  const engine = api.engine;
  let epoch = 0;
  let paused = false;
  let trails = true;
  if (src.scenario) {
    applyScenario(engine, src.scenario, src.param);
    epoch = src.scenario.epoch ?? 0;
    paused = !!src.scenario.paused;
    trails = src.scenario.trails ?? true;
  } else if (src.snapshot) {
    applySnapshot(engine, src.snapshot);
    epoch = src.snapshot.epoch ?? 0;
  } else return "no-sandbox";
  api.select(null);
  api.setEpoch(epoch);
  setToggle("Pause", paused);
  setToggle("Trails", trails);
  return "ok";
}
