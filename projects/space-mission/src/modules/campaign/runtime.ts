import type { Level } from "../../lib/sim/levels.ts";
import { onEvent, report, type CampaignPayload } from "./events.ts";
import { createStore, readBaseCompleted, type StorageLike } from "./store.ts";
import { Tracker } from "./tracker.ts";

declare global {
  interface Window {
    __apsisCampaign?: { report: typeof report; tracker: Tracker };
  }
}

let tracker: Tracker | null = null;
let extraLevels: () => Level[] = () => [];

function safeStorage(): StorageLike | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/** Open after the caller closes its panel or Welcome scene, whose exit can return to the zoom. */
export function openSandbox(): void {
  if (typeof window === "undefined") return;
  const target = window;
  queueMicrotask(() => target.dispatchEvent(new CustomEvent("apsis:open-scene", { detail: { id: "sandbox" } })));
}

/** The one Tracker for this page. Safe to call on the server (it just has an empty in-memory save there). */
export function getTracker(): Tracker {
  if (!tracker) {
    tracker = new Tracker({
      store: createStore(safeStorage()),
      getSim: () => (typeof window !== "undefined" ? (window.__apsis ?? null) : null),
      getLevels: () => extraLevels(),
      onLaunch: openSandbox,
    });
  }
  return tracker;
}

let started = false;

/** Start tracking. Idempotent and browser-only. Called once from the module's index.ts. */
export function startRuntime(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  const t = getTracker();
  const storage = safeStorage();
  let observedBase = new Set(readBaseCompleted(storage));

  // Levels added by other modules. Loaded lazily because the registry imports this module (import cycle otherwise).
  void import("../registry.ts")
    .then((m) => {
      extraLevels = () => m.allLevels();
    })
    .catch(() => {});

  if (!t.store.state.settings.baseImported) {
    t.store.mutate((s) => {
      s.settings.baseImported = true;
    });
    t.syncBase([...observedBase]);
  }
  t.startSession();

  onEvent((event, payload) => t.onReport(event, payload));
  window.addEventListener("apsis:campaign", (e) => {
    const detail = (e as CustomEvent<{ event?: unknown; payload?: CampaignPayload }>).detail;
    if (detail && typeof detail.event === "string") report(detail.event, detail.payload);
  });

  let ticks = 0;
  window.setInterval(() => {
    const sim = window.__apsis;
    if (sim) t.attach(sim);
    // Reuse this lightweight runtime poll; notification expiry must continue
    // when the sandbox's simulation and drawing loops are suspended.
    t.expireToasts();
    ticks += 1;
    if (ticks % 4 === 0) {
      // base missions finished through the base mission chips
      const completed = readBaseCompleted(storage);
      const done = completed.filter((id) => !observedBase.has(id));
      observedBase = new Set(completed);
      if (done.length > 0) t.syncBase(done);
    }
  }, 500);

  const flush = () => t.store.flush();
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
    else t.expireToasts();
  });

  window.__apsisCampaign = { report, tracker: t };
}
