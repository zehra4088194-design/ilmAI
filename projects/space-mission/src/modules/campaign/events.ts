/**
 * Event bridge for the Campaign module.
 *
 * Any module can tell the campaign that something happened:
 *
 *   import { report } from "@/modules/campaign/events";
 *   report("launch", { craft: "voyager-1" });
 *
 * or, without importing anything:
 *
 *   window.dispatchEvent(new CustomEvent("apsis:campaign", { detail: { event: "launch", payload: { craft: "voyager-1" } } }));
 *
 * Every report bumps `counts[event]`. If the payload has a string under one of
 * `id | craft | target | to | name | kind | era` it also bumps `counts["<event>:<value>"]`
 * (value lower-cased, spaces -> "-"). Achievements read those counters.
 *
 * Vocabulary the achievements understand (others are still counted, just unused):
 *   launch        { craft }     a spacecraft left the pad ("voyager" in craft unlocks Grand Tour)
 *   find          { target }    the player located something ("sun" = found the Sun in the galaxy)
 *   merge-galaxies              two galaxies merged
 *   time-travel   { to }        a time jump ("heat-death" = reached the far future)
 *   scene-open    { id }        a scene was opened (distinct ids count towards Explorer)
 *   codex-open    { id }        a codex entry was read (distinct ids count towards Bookworm)
 *   relativity    { id }        a relativity experiment was run
 *   journey       { id }        a successful Moon or planet arrival (e.g. "mars")
 * Events emitted by the campaign itself: collision, supernova, nova, stage, spawn.
 */

export type CampaignPayload = Record<string, unknown> | undefined;
export type CampaignListener = (event: string, payload?: CampaignPayload) => void;

const BUFFER_MAX = 200;
const listeners = new Set<CampaignListener>();
let buffer: Array<[string, CampaignPayload]> = [];

const KEY_FIELDS = ["id", "craft", "target", "to", "name", "kind", "era"] as const;

/** Counter keys one report produces. Exported for tests and for the store. */
export function countKeys(event: string, payload?: CampaignPayload): string[] {
  const keys = [event];
  if (payload) {
    for (const field of KEY_FIELDS) {
      const value = payload[field];
      if (typeof value === "string" && value.length > 0 && value.length <= 64) {
        keys.push(`${event}:${value.toLowerCase().trim().replace(/\s+/g, "-")}`);
      }
    }
  }
  return keys;
}

/** Report something that happened. Safe to call from anywhere, any time (it is buffered until the campaign starts). */
export function report(event: string, payload?: CampaignPayload): void {
  if (typeof event !== "string" || event.length === 0 || event.length > 48) return;
  if (listeners.size === 0) {
    buffer.push([event, payload]);
    if (buffer.length > BUFFER_MAX) buffer = buffer.slice(-BUFFER_MAX);
    return;
  }
  for (const fn of [...listeners]) {
    try {
      fn(event, payload);
    } catch {
      /* a broken listener must not break the sim */
    }
  }
}

/** Subscribe. Buffered events from before the first subscriber are delivered right away. */
export function onEvent(fn: CampaignListener): () => void {
  listeners.add(fn);
  if (buffer.length > 0) {
    const pending = buffer;
    buffer = [];
    for (const [event, payload] of pending) {
      try {
        fn(event, payload);
      } catch {
        /* ignore */
      }
    }
  }
  return () => {
    listeners.delete(fn);
  };
}

/** Test helper. */
export function _resetEvents(): void {
  listeners.clear();
  buffer = [];
}
