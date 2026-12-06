// Discovery store + helper. Any module can `import { discover } from "@/modules/codex/events"`,
// or (without importing) dispatch: window.dispatchEvent(new CustomEvent("apsis:discover", { detail: { id } })).
import type { CodexState } from "./types.ts";

export const STORAGE_KEY = "apsis:codex:v1";

const empty = (): CodexState => ({ unlocked: {}, favourites: [], revealAll: false, fresh: [], quizBest: 0, quizPlayed: 0 });
const validId = (id: unknown): id is string => typeof id === "string" && id.length > 0 && id.length <= 160 && !["__proto__", "prototype", "constructor"].includes(id);
const ids = (value: unknown): string[] => Array.isArray(value) ? [...new Set(value.filter(validId))] : [];
const count = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;

let state: CodexState = empty();
let loaded = false;
const listeners = new Set<() => void>();
/** Entries from other modules start open unless their module declares them lockable. */
const lockable = new Set<string>();
let storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null = null;

function getStorage() {
  if (storage) return storage;
  try {
    if (typeof localStorage !== "undefined") storage = localStorage;
  } catch {
    storage = null;
  }
  return storage;
}

/** Test hook: inject a storage implementation and reset state. */
export function __resetForTests(s: typeof storage = null) {
  storage = s;
  state = empty();
  loaded = false;
  lockable.clear();
  listeners.clear();
}

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const raw = getStorage()?.getItem(STORAGE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<CodexState>;
    const unlocked: CodexState["unlocked"] = {};
    if (p?.unlocked && typeof p.unlocked === "object" && !Array.isArray(p.unlocked)) {
      for (const [id, at] of Object.entries(p.unlocked)) {
        if (validId(id) && typeof at === "number" && Number.isFinite(at) && at >= 0) unlocked[id] = at;
      }
    }
    state = {
      unlocked,
      favourites: ids(p.favourites),
      revealAll: p.revealAll === true,
      fresh: ids(p.fresh).filter((id) => Object.hasOwn(unlocked, id)),
      quizBest: count(p.quizBest, 10),
      quizPlayed: count(p.quizPlayed, Number.MAX_SAFE_INTEGER),
    };
  } catch {
    state = empty();
  }
}

function commit(next: CodexState) {
  state = next;
  try {
    getStorage()?.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode / quota: keep in memory */
  }
  for (const l of listeners) l();
}

export function getState(): CodexState {
  load();
  return state;
}

export function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

type UnlockListener = (ids: string[]) => void;
const unlockListeners = new Set<UnlockListener>();
export const onUnlock = (l: UnlockListener) => {
  unlockListeners.add(l);
  return () => unlockListeners.delete(l);
};

/** Unlock one entry. Returns true when it was new. */
export function discover(id: string): boolean {
  return discoverMany([id]) > 0;
}

/** Unlock several entries in one write. Returns how many were new. */
export function discoverMany(ids: readonly string[]): number {
  load();
  const fresh: string[] = [];
  if (!Array.isArray(ids)) return 0;
  for (const id of ids) if (validId(id) && !Object.hasOwn(state.unlocked, id) && !fresh.includes(id)) fresh.push(id);
  if (fresh.length === 0) return 0;
  const now = Date.now();
  const unlocked = { ...state.unlocked };
  for (const id of fresh) unlocked[id] = now;
  commit({ ...state, unlocked, fresh: [...state.fresh, ...fresh] });
  for (const l of unlockListeners) l(fresh);
  return fresh.length;
}

/** Declare ids that should start locked (modules that call discover() themselves). */
export function declareLockable(ids: readonly string[]) {
  let changed = false;
  for (const id of ids) {
    if (!validId(id)) continue;
    if (lockable.has(id)) continue;
    lockable.add(id);
    changed = true;
  }
  if (changed) for (const l of listeners) l();
}

export const isLockable = (id: string) => lockable.has(id);

export function isUnlocked(id: string, native: boolean): boolean {
  load();
  if (state.revealAll) return true;
  if (id in state.unlocked) return true;
  return !native && !lockable.has(id);
}

export function toggleFavourite(id: string) {
  if (!validId(id)) return;
  load();
  const has = state.favourites.includes(id);
  commit({ ...state, favourites: has ? state.favourites.filter((x) => x !== id) : [...state.favourites, id] });
}

export function setRevealAll(value: boolean) {
  load();
  commit({ ...state, revealAll: value });
}

export function markSeen(id: string) {
  load();
  if (!state.fresh.includes(id)) return;
  commit({ ...state, fresh: state.fresh.filter((x) => x !== id) });
}

export function resetProgress() {
  load();
  commit({ ...empty(), favourites: state.favourites, revealAll: state.revealAll, quizBest: state.quizBest, quizPlayed: state.quizPlayed });
}

export function recordQuiz(score: number) {
  load();
  if (!Number.isFinite(score)) return;
  commit({ ...state, quizPlayed: state.quizPlayed + 1, quizBest: Math.max(state.quizBest, count(score, 10)) });
}

// Decoupled hooks for modules that do not import this file.
if (typeof window !== "undefined") {
  window.addEventListener("apsis:discover", (e) => {
    const d = (e as CustomEvent<{ id?: string; ids?: string[] }>).detail;
    if (Array.isArray(d?.ids)) discoverMany(d.ids);
    else if (validId(d?.id)) discover(d.id);
  });
  window.addEventListener("apsis:codex-lockable", (e) => {
    const d = (e as CustomEvent<{ ids?: string[] }>).detail;
    if (Array.isArray(d?.ids)) declareLockable(d.ids);
  });
}
