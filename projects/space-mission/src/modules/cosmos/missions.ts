import { useSyncExternalStore } from "react";

export type Mission = { id: string; title: string; brief: string };
export const MISSIONS: Mission[] = [
  { id: "cosmos:m-tour", title: "Grand Tour", brief: "Visit all six scales, from the Milky Way to the observable universe." },
  { id: "cosmos:m-neighbour", title: "Meet the Neighbour", brief: "Tap Andromeda on the map." },
  { id: "cosmos:m-milkomeda", title: "Milkomeda", brief: "Scrub the collision past 6 billion years." },
  { id: "cosmos:m-chirp", title: "Hear the Chirp", brief: "Play the GW150914 gravitational-wave chirp." },
  { id: "cosmos:m-zoo", title: "Exotic Collector", brief: "Open all ten exotic objects in the Zoo." },
  { id: "cosmos:m-ladder", title: "Powers of Ten", brief: "Open ten rungs of the scale ladder." },
  { id: "cosmos:m-cmb", title: "First Light", brief: "Scrub the timeline to recombination (the CMB)." },
  { id: "cosmos:m-nodm", title: "No Dark Matter?", brief: "Switch dark matter off after galaxy formation starts and watch structure fail." },
  { id: "cosmos:m-heat", title: "The Long Dark", brief: "Scrub to the heat-death era." },
];

const KEY = "apsis:cosmos:missions";
let done = new Set<string>();
const counters = new Map<string, Set<string>>();
let version = 0;
const subs = new Set<() => void>();
let loaded = false;

function load() {
  if (loaded || typeof localStorage === "undefined") return;
  loaded = true;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) done = new Set(MISSIONS.filter((m) => parsed.includes(m.id)).map((m) => m.id));
    }
  } catch {
    /* storage unavailable: progress lasts for the session only */
  }
}
function emit() {
  version++;
  subs.forEach((f) => f());
}

export function completeMission(id: string) {
  if (!MISSIONS.some((m) => m.id === id)) return;
  load();
  if (done.has(id)) return;
  done.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...done]));
  } catch {
    /* ignore */
  }
  emit();
}

/** Count distinct items toward a mission; completes at `needed`. */
export function countMission(id: string, item: string, needed: number) {
  let s = counters.get(id);
  if (!s) counters.set(id, (s = new Set()));
  s.add(item);
  if (s.size >= needed) completeMission(id);
}

export function missionDone(id: string) {
  load();
  return done.has(id);
}

export function useMissionVersion() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => version,
    () => 0,
  );
}
