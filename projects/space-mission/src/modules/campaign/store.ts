/** Versioned, defensive save game for the Campaign module. Pure TS (no React, no DOM) so it can be unit tested. */

export const SAVE_KEY = "apsis-campaign-v1";
export const SAVE_VERSION = 1;
export const BASE_MISSIONS_KEY = "apsis-missions-v1";

export type MissionRecord = {
  stars: number; // 0 = never completed, 1-3
  bestTime: number | null; // sim seconds
  bestSpawns: number | null; // fewest bodies/belts the player added
  plays: number; // attempts started
  completions: number;
  firstAt: number; // epoch ms of the first completion, 0 if none
};

export type DailyRecord = { done: boolean; stars: number; bestTime: number | null; plays: number };

export type Stats = {
  playSeconds: number;
  spawned: number;
  collisions: number;
  supernovae: number;
  novae: number;
  holes: number;
  neutrons: number;
  sessions: number;
  maxBodies: number;
  maxBound: number;
  maxEscape: number;
};

export type Save = {
  v: number;
  created: number;
  updated: number;
  missions: Record<string, MissionRecord>;
  achievements: Record<string, number>; // id -> unlocked at (epoch ms)
  stats: Stats;
  counts: Record<string, number>;
  daily: Record<string, DailyRecord>; // key YYYY-MM-DD
  settings: { welcomeSeen: boolean; baseImported: boolean };
};

export const STAT_KEYS: Array<keyof Stats> = [
  "playSeconds",
  "spawned",
  "collisions",
  "supernovae",
  "novae",
  "holes",
  "neutrons",
  "sessions",
  "maxBodies",
  "maxBound",
  "maxEscape",
];

export const emptyStats = (): Stats => ({
  playSeconds: 0,
  spawned: 0,
  collisions: 0,
  supernovae: 0,
  novae: 0,
  holes: 0,
  neutrons: 0,
  sessions: 0,
  maxBodies: 0,
  maxBound: 0,
  maxEscape: 0,
});

export const freshSave = (now = Date.now()): Save => ({
  v: SAVE_VERSION,
  created: now,
  updated: now,
  missions: {},
  achievements: {},
  stats: emptyStats(),
  counts: {},
  daily: {},
  settings: { welcomeSeen: false, baseImported: false },
});

export const emptyMission = (): MissionRecord => ({
  stars: 0,
  bestTime: null,
  bestSpawns: null,
  plays: 0,
  completions: 0,
  firstAt: 0,
});

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const num = (x: unknown, fallback = 0, max = 1e12): number =>
  typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : fallback;
const nullableNum = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x >= 0 ? x : null);
const safeKey = (k: string) => k.length > 0 && k.length <= 96 && k !== "__proto__" && k !== "constructor" && k !== "prototype";

/**
 * Turn arbitrary parsed JSON into a valid Save, or null when it is not a campaign save at all.
 * Unknown fields are dropped, bad numbers clamped, so an imported file cannot corrupt the game.
 */
export function migrate(raw: unknown, now = Date.now()): Save | null {
  if (!isObj(raw)) return null;
  const version = raw.v;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (version > SAVE_VERSION) return null; // written by a newer build: refuse rather than guess
  const out = freshSave(now);
  out.created = num(raw.created, now, 4e12);
  out.updated = num(raw.updated, now, 4e12);

  if (isObj(raw.missions)) {
    for (const [id, value] of Object.entries(raw.missions)) {
      if (!safeKey(id) || !isObj(value)) continue;
      out.missions[id] = {
        stars: Math.min(3, Math.floor(num(value.stars, 0, 3))),
        bestTime: nullableNum(value.bestTime),
        bestSpawns: nullableNum(value.bestSpawns),
        plays: Math.floor(num(value.plays, 0, 1e6)),
        completions: Math.floor(num(value.completions, 0, 1e6)),
        firstAt: num(value.firstAt, 0, 4e12),
      };
    }
  }
  if (isObj(raw.achievements)) {
    for (const [id, at] of Object.entries(raw.achievements)) {
      if (safeKey(id) && typeof at === "number" && Number.isFinite(at) && at > 0) out.achievements[id] = at;
    }
  }
  if (isObj(raw.stats)) {
    for (const key of STAT_KEYS) out.stats[key] = num(raw.stats[key], 0);
  }
  if (isObj(raw.counts)) {
    for (const [key, value] of Object.entries(raw.counts)) {
      if (safeKey(key) && typeof value === "number" && Number.isFinite(value) && value > 0) out.counts[key] = Math.min(1e9, Math.floor(value));
    }
  }
  if (isObj(raw.daily)) {
    for (const [key, value] of Object.entries(raw.daily)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !isObj(value)) continue;
      out.daily[key] = {
        done: value.done === true,
        stars: Math.min(3, Math.floor(num(value.stars, 0, 3))),
        bestTime: nullableNum(value.bestTime),
        plays: Math.floor(num(value.plays, 0, 1e6)),
      };
    }
  }
  if (isObj(raw.settings)) {
    out.settings.welcomeSeen = raw.settings.welcomeSeen === true;
    out.settings.baseImported = raw.settings.baseImported === true;
  }
  return out;
}

export type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

export type ImportResult = { ok: true } | { ok: false; error: string };

export type Store = {
  /** Live state. Mutate through `mutate`, then `commit`. */
  state: Save;
  /** Immutable-ish snapshot for React; replaced on every commit. */
  snapshot: Save;
  mutate(fn: (s: Save) => void): void;
  commit(): void;
  subscribe(fn: () => void): () => void;
  flush(): void;
  exportJSON(): string;
  importJSON(text: string): ImportResult;
  reset(): void;
  /** Mark base-sim missions (apsis-missions-v1) completed with one star; returns how many were new. */
  syncBase(ids: string[]): number;
};

export function createStore(storage: StorageLike | null, now: () => number = Date.now): Store {
  let state: Save = load(storage, now);
  const subs = new Set<() => void>();
  let dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  // React memoises mission locks and recommendations by these map identities.
  // A snapshot must also keep its old values when the live records change.
  const clone = (s: Save): Save => ({
    ...s,
    missions: Object.fromEntries(Object.entries(s.missions).map(([id, record]) => [id, { ...record }])),
    achievements: { ...s.achievements },
    daily: Object.fromEntries(Object.entries(s.daily).map(([id, record]) => [id, { ...record }])),
    counts: { ...s.counts },
    stats: { ...s.stats },
    settings: { ...s.settings },
  });

  const write = () => {
    timer = null;
    if (!dirty || !storage) return;
    dirty = false;
    state.updated = now();
    try {
      storage.setItem(SAVE_KEY, JSON.stringify(state));
    } catch {
      /* private mode / quota: the game keeps working in memory */
    }
  };

  const store: Store = {
    state,
    snapshot: clone(state),
    mutate(fn) {
      fn(state);
      dirty = true;
    },
    commit() {
      store.snapshot = clone(state);
      for (const fn of [...subs]) fn();
      if (timer === null && typeof setTimeout === "function") timer = setTimeout(write, 900);
    },
    subscribe(fn) {
      subs.add(fn);
      return () => {
        subs.delete(fn);
      };
    },
    flush() {
      if (timer !== null) clearTimeout(timer);
      dirty = true;
      write();
    },
    exportJSON() {
      state.updated = now();
      return JSON.stringify(state, null, 2);
    },
    importJSON(text) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        return { ok: false, error: "That is not valid JSON." };
      }
      const next = migrate(parsed, now());
      if (!next) {
        return {
          ok: false,
          error: isObj(parsed) && typeof parsed.v === "number" && parsed.v > SAVE_VERSION ? "This save comes from a newer version of Apsis." : "That file is not an Apsis campaign save.",
        };
      }
      next.settings.baseImported = true; // an imported save already carries whatever it wanted from the base game
      state = next;
      store.state = state;
      dirty = true;
      store.commit();
      store.flush();
      return { ok: true };
    },
    reset() {
      const keepWelcome = state.settings.welcomeSeen;
      state = freshSave(now());
      state.settings.welcomeSeen = keepWelcome;
      state.settings.baseImported = true; // do not re-import old base completions after a deliberate reset
      store.state = state;
      dirty = true;
      store.commit();
      store.flush();
    },
    syncBase(ids) {
      let added = 0;
      for (const id of ids) {
        if (!safeKey(id)) continue;
        const rec = state.missions[id] ?? emptyMission();
        if (rec.stars > 0) continue;
        rec.stars = 1;
        rec.completions = Math.max(1, rec.completions);
        rec.plays = Math.max(1, rec.plays);
        rec.firstAt = rec.firstAt || now();
        state.missions[id] = rec;
        added += 1;
      }
      if (added > 0) dirty = true;
      return added;
    },
  };
  return store;
}

function load(storage: StorageLike | null, now: () => number): Save {
  if (!storage) return freshSave(now());
  try {
    const text = storage.getItem(SAVE_KEY);
    if (text) {
      const migrated = migrate(JSON.parse(text), now());
      if (migrated) return migrated;
    }
  } catch {
    /* corrupt save: start fresh */
  }
  return freshSave(now());
}

/** Parse the base sim's completed-mission list; tolerant of garbage. */
export function readBaseCompleted(storage: StorageLike | null): string[] {
  if (!storage) return [];
  try {
    const raw = JSON.parse(storage.getItem(BASE_MISSIONS_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
