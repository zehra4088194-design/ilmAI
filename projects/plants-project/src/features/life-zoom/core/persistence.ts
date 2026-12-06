import type { PersistStorage, StorageValue } from 'zustand/middleware';

/** Storage may be blocked or full. Transient state should neither crash the app nor rewrite saved progress. */
export function guardedStorage<T>(same: (a: T, b: T) => boolean): PersistStorage<T> {
  let previous: StorageValue<T> | null = null;
  return {
    getItem(name) {
      try {
        const raw = localStorage.getItem(name);
        if (!raw) { previous = null; return null; }
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== 'object' || !('state' in value)) { previous = null; return null; }
        previous = value as StorageValue<T>;
        return previous;
      } catch { previous = null; return null; }
    },
    setItem(name, value) {
      if (previous && previous.version === value.version && same(previous.state, value.state)) return;
      // Remember an unsuccessful attempt too; only a new durable change should retry blocked storage.
      previous = value;
      try { localStorage.setItem(name, JSON.stringify(value)); } catch { /* Keep this session usable. */ }
    },
    removeItem(name) {
      previous = null;
      try { localStorage.removeItem(name); } catch { /* Storage may be unavailable. */ }
    },
  };
}
