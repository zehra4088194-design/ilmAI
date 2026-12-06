import { DEFAULT_SETTINGS, type CustomQ, type Lang, type LessonProgress, type Progress, type ProgressExport, type Settings } from "./types.ts";
import { validateCustom } from "./quiz.ts";
import { parseProgressExport } from "./share.ts";

export const PASS_FRACTION = 0.6;
const K = { settings: "apsis:classroom:settings", progress: "apsis:classroom:progress", roster: "apsis:classroom:roster", custom: "apsis:classroom:customq" } as const;

/* ---------- pure reducers ---------- */

export function recordQuiz(progress: Progress, lesson: string, score: number, total: number, now = Date.now()): Progress {
  const prev: LessonProgress = progress[lesson] ?? { done: false, score: 0, total: 0, best: 0, attempts: 0, stepsSeen: 0, lastAt: 0 };
  const passed = total > 0 && score / total >= PASS_FRACTION;
  const best = prev.total > 0 && prev.best / prev.total >= (total > 0 ? score / total : 0) ? prev.best : score;
  const bestTotal = prev.total > 0 && prev.best / prev.total >= (total > 0 ? score / total : 0) ? prev.total : total;
  return { ...progress, [lesson]: { done: prev.done || passed, score, total: bestTotal, best, attempts: prev.attempts + 1, stepsSeen: prev.stepsSeen, lastAt: now } };
}

export function recordStep(progress: Progress, lesson: string, step: number, now = Date.now()): Progress {
  const prev: LessonProgress = progress[lesson] ?? { done: false, score: 0, total: 0, best: 0, attempts: 0, stepsSeen: 0, lastAt: 0 };
  return { ...progress, [lesson]: { ...prev, stepsSeen: Math.max(prev.stepsSeen, step), lastAt: now } };
}

export const percent = (p?: LessonProgress) => (p && p.total > 0 ? Math.round((p.best / p.total) * 100) : null);

/* ---------- storage-backed store ---------- */

type Listener = () => void;
export type KV = { getItem(k: string): string | null; setItem(k: string, v: string): void };

function memoryKV(): KV {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

function safeKV(): KV {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage;
    }
  } catch {
    /* private mode */
  }
  return memoryKV();
}

export function sanitizeSettings(value: unknown): Settings {
  const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const bool = (key: keyof Settings) => typeof raw[key] === "boolean" ? raw[key] as boolean : DEFAULT_SETTINGS[key] as boolean;
  return {
    lang: raw.lang === "ur" ? "ur" : "en",
    mode: raw.mode === "teacher" ? "teacher" : "student",
    largeText: bool("largeText"), highContrast: bool("highContrast"), lite: bool("lite"), reduceMotion: bool("reduceMotion"),
    student: typeof raw.student === "string" ? raw.student.slice(0, 60) : "",
  };
}

export class ClassroomStore {
  private kv: KV;
  private listeners = new Set<Listener>();
  private _settings: Settings;
  private _progress: Progress;
  private _roster: ProgressExport[];
  private _custom: CustomQ[];

  constructor(kv: KV = safeKV()) {
    this.kv = kv;
    this._settings = this.load(K.settings, { ...DEFAULT_SETTINGS }, sanitizeSettings);
    this._progress = this.load(K.progress, {}, (x) => (parseProgressExport(JSON.stringify({ app: "apsis-classroom", v: 1, progress: x }))?.progress ?? {}));
    this._roster = this.load(K.roster, [], (x) => (Array.isArray(x) ? x.map((r) => parseProgressExport(JSON.stringify(r))).filter((r): r is ProgressExport => r !== null) : []));
    this._custom = this.load(K.custom, [], (x) => (Array.isArray(x) ? (x as Partial<CustomQ>[]).filter(validateCustom) : []));
  }

  private load<T>(key: string, fallback: T, norm: (x: unknown) => T): T {
    try {
      const raw = this.kv.getItem(key);
      return raw ? norm(JSON.parse(raw)) : fallback;
    } catch {
      return fallback;
    }
  }

  private save(key: string, v: unknown) {
    try {
      this.kv.setItem(key, JSON.stringify(v));
    } catch {
      /* quota or private mode */
    }
  }

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  private emit() {
    for (const fn of this.listeners) fn();
  }

  get settings() { return this._settings; }
  get progress() { return this._progress; }
  get roster() { return this._roster; }
  get custom() { return this._custom; }

  setSettings(patch: Partial<Settings>) {
    this._settings = sanitizeSettings({ ...this._settings, ...patch });
    this.save(K.settings, this._settings);
    this.emit();
  }
  setLang(lang: Lang) { this.setSettings({ lang }); }

  setProgress(p: Progress) {
    this._progress = p;
    this.save(K.progress, p);
    this.emit();
  }
  mergeProgress(incoming: Progress) {
    const merged: Progress = { ...this._progress };
    for (const [id, p] of Object.entries(incoming)) {
      const mine = merged[id];
      if (!mine) { merged[id] = { ...p }; continue; }
      const recent = p.lastAt > mine.lastAt ? p : mine;
      const best = p.total > 0 && (mine.total <= 0 || p.best / p.total > mine.best / mine.total) ? p : mine;
      merged[id] = {
        ...recent, done: mine.done || p.done, best: best.best, total: best.total,
        attempts: Math.max(mine.attempts, p.attempts), stepsSeen: Math.max(mine.stepsSeen, p.stepsSeen),
      };
    }
    this.setProgress(merged);
  }
  resetProgress() { this.setProgress({}); }

  addRoster(entry: ProgressExport) {
    const rest = this._roster.filter((r) => !(r.student === entry.student && r.student !== ""));
    this._roster = [...rest, entry].slice(-200);
    this.save(K.roster, this._roster);
    this.emit();
  }
  clearRoster() {
    this._roster = [];
    this.save(K.roster, []);
    this.emit();
  }

  addCustom(q: CustomQ) {
    if (!validateCustom(q)) return;
    this._custom = [...this._custom.filter((c) => c.id !== q.id), q].slice(-100);
    this.save(K.custom, this._custom);
    this.emit();
  }
  removeCustom(id: string) {
    this._custom = this._custom.filter((c) => c.id !== id);
    this.save(K.custom, this._custom);
    this.emit();
  }
}

let shared: ClassroomStore | null = null;
export function store(): ClassroomStore {
  if (!shared) shared = new ClassroomStore();
  return shared;
}
