// Polls the sandbox (window.__apsis) at 2 Hz and unlocks Codex entries for what the player has met.
import { allCodex } from "../registry.ts";
import { scan } from "./detect.ts";
import { discover, discoverMany, getState, onUnlock } from "./events.ts";
import { showToast } from "./toast.ts";

let started = false;

export function startWatcher() {
  if (started || typeof window === "undefined") return;
  started = true;
  discover("codex:start");

  let pending: string[] = [];
  let timer = 0;
  onUnlock((ids) => {
    if (getState().revealAll) return;
    pending.push(...ids);
    if (timer) return;
    timer = window.setTimeout(() => {
      timer = 0;
      const titles = new Map(allCodex().map((e) => [e.id, e.title]));
      const names = pending.map((id) => titles.get(id)).filter((t): t is string => !!t);
      pending = [];
      if (names.length === 1) showToast(`Codex: discovered ${names[0]}`);
      else if (names.length > 1) showToast(`Codex: ${names.length} new entries (${names.slice(0, 2).join(", ")}${names.length > 2 ? "…" : ""})`);
    }, 350);
  });

  const tick = () => {
    if (document.hidden || window.__apsisSandboxActive !== true || document.documentElement.dataset.apsisClassroom === "true") return;
    const engine = window.__apsis?.engine;
    if (!engine) return;
    const unlocked = getState().unlocked;
    const ids = scan(engine).filter((id) => !(id in unlocked));
    if (ids.length) discoverMany(ids);
  };
  window.setInterval(tick, 500);
}
