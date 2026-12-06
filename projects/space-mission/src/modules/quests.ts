// Simple missions for the zoom world and Journeys. Pure logic + tiny storage.
export type QuestEvent =
  | { type: "rung"; rung: number } // the zoom settled on a scale (0 Earth, 1 Solar System, 2 Voyager & stars, 3 Milky Way, 4 Universe)
  | { type: "spawn"; fabric: boolean } // something was dropped in the sandbox
  | { type: "fabric"; on: boolean }
  | { type: "journey"; id: string }; // a successful arrival, never just a launch

export type QuestState = { maxRung: number; reachedTop: boolean; home: boolean; spawns: number; fabricSpawn: boolean; fabricOn: boolean; journeys: Record<string, true>; done: Record<string, true> };
export type Quest = { id: string; title: string; hint: string; check: (s: QuestState) => boolean };

export const QUESTS: readonly Quest[] = [
  { id: "quest:solar", title: "Zoom out to the Solar System", hint: "Scroll down, or pinch in", check: (s) => s.maxRung >= 1 },
  { id: "quest:voyager", title: "Find Voyager 1", hint: "Zoom out past the planets", check: (s) => s.maxRung >= 2 },
  { id: "quest:galaxy", title: "Zoom out to the Milky Way", hint: "Keep scrolling", check: (s) => s.maxRung >= 3 },
  { id: "quest:universe", title: "Reach the Universe", hint: "One more scale, then keep going to its edge", check: (s) => s.maxRung >= 4 },
  { id: "quest:home", title: "Zoom all the way back to Earth", hint: "Scroll up, or pinch out", check: (s) => s.home },
  { id: "quest:drop", title: "Drop 3 things in the sandbox", hint: "Menu → Drop things", check: (s) => s.spawns >= 3 },
  { id: "quest:fabric", title: "Bend spacetime", hint: "Menu → Spacetime fabric, then drop a star", check: (s) => s.fabricSpawn },
  { id: "quest:moon", title: "Reach the Moon", hint: "Menu → Journeys → Moon", check: (s) => s.journeys.moon === true },
  { id: "quest:mars", title: "Reach Mars", hint: "Menu → Journeys → Mars", check: (s) => s.journeys.mars === true },
];

export const freshQuests = (): QuestState => ({ maxRung: 0, reachedTop: false, home: false, spawns: 0, fabricSpawn: false, fabricOn: false, journeys: {}, done: {} });

/** Pure reducer. Returns the new state and the ids that just became done. */
export function stepQuests(prev: QuestState, ev: QuestEvent): { state: QuestState; fresh: string[] } {
  const s: QuestState = { ...prev, journeys: { ...prev.journeys }, done: { ...prev.done } };
  if (ev.type === "rung") {
    s.maxRung = Math.max(s.maxRung, ev.rung);
    if (ev.rung >= 4) s.reachedTop = true;
    if (ev.rung === 0 && s.reachedTop) s.home = true;
  } else if (ev.type === "spawn") {
    s.spawns += 1;
    if (ev.fabric) s.fabricSpawn = true;
  } else if (ev.type === "fabric") s.fabricOn = ev.on;
  else if (/^[a-z]+$/.test(ev.id)) s.journeys[ev.id] = true;
  const fresh: string[] = [];
  for (const q of QUESTS) if (!s.done[q.id] && q.check(s)) { s.done[q.id] = true; fresh.push(q.id); }
  return { state: s, fresh };
}

const KEY = "apsis:quests:v1";
let state: QuestState | null = null;
const listeners = new Set<() => void>();
function load(): QuestState {
  if (state) return state;
  try { state = restoreQuests(JSON.parse(localStorage.getItem(KEY) ?? "null")); } catch { state = freshQuests(); }
  return state;
}

/** Preserve earlier progress while safely adding fields to the original v1 save. */
export function restoreQuests(raw: unknown): QuestState {
  const next = freshQuests();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return next;
  const saved = raw as Record<string, unknown>;
  for (const key of ["maxRung", "spawns"] as const) {
    if (typeof saved[key] === "number" && Number.isFinite(saved[key])) next[key] = Math.max(0, Math.floor(saved[key]));
  }
  next.maxRung = Math.min(4, next.maxRung);
  for (const key of ["reachedTop", "home", "fabricSpawn", "fabricOn"] as const) next[key] = saved[key] === true;
  for (const key of ["done", "journeys"] as const) {
    const value = saved[key];
    if (value && typeof value === "object" && !Array.isArray(value)) {
      for (const [id, done] of Object.entries(value)) {
        const valid = key === "done" ? QUESTS.some((q) => q.id === id) : /^[a-z]+$/.test(id);
        if (done === true && valid) Object.defineProperty(next[key], id, { value: true, enumerable: true, configurable: true, writable: true });
      }
    }
  }
  return next;
}
export const getQuests = (): QuestState => load();
export const subscribeQuests = (fn: () => void) => (listeners.add(fn), () => void listeners.delete(fn));
export function noteQuest(ev: QuestEvent): void {
  const { state: next, fresh } = stepQuests(load(), ev);
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  listeners.forEach((l) => l());
  if (fresh.length && typeof window !== "undefined") for (const id of fresh) window.dispatchEvent(new CustomEvent("apsis:quest-done", { detail: { id, title: QUESTS.find((q) => q.id === id)!.title } }));
}
export function resetQuests(): void {
  state = freshQuests();
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
