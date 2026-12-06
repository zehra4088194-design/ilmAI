import type { PresetId } from "../../lib/sim/constants.ts";

export type Lang = "en" | "ur";
export const LANGS: readonly Lang[] = ["en", "ur"];

/** A string in both supported languages. */
export type L10 = { en: string; ur: string };

export type ClassLevel = "6-8" | "9-10" | "11-12";
export const CLASS_LEVELS: readonly ClassLevel[] = ["6-8", "9-10", "11-12"];

export type Mode = "student" | "teacher";

/* ---------- scenarios (preset states a teacher can load) ---------- */

export type BodySpec = {
  p: PresetId;
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  /** Index (into this scenario's bodies) of the body this one orbits. */
  around?: number;
  r?: number | "param";
  ang?: number;
  /** Speed as a multiple of circular speed (1 = circular, ~1.41 = escape). "param" = the scenario slider. */
  vf?: number | "param";
  /** -1 = clockwise. */
  dir?: 1 | -1;
  mass?: number;
};

export type ScenarioParam = { label: L10; min: number; max: number; step: number; def: number; unit: string };

export type Scenario = {
  id: string;
  name: L10;
  /** What to look at, and any honest approximation note. */
  note: L10;
  bodies: BodySpec[];
  belts?: Array<{ kind: "asteroid" | "kuiper"; x: number; y: number }>;
  epoch?: number;
  timeScale?: number;
  trails?: boolean;
  paused?: boolean;
  /** World px radius visible on the short screen side. */
  viewR: number;
  param?: ScenarioParam;
  /** Live orbit readout of body `body` around body `center` (indexes into bodies). */
  readout?: { center: number; body: number };
  /** Measure orbital periods of every body that has `around`. */
  measure?: boolean;
};

/** Compact, serialisable snapshot of a live sim (used by class codes). */
export type SnapBody = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  m: number;
  k: "star" | "rock";
  f?: string;
  c?: string;
  pl?: string | null;
  col?: string;
};
export type Snapshot = { bodies: SnapBody[]; epoch?: number; viewR?: number };

/* ---------- lessons ---------- */

export type QuizQ = {
  id: string;
  lesson: string;
  q: L10;
  /** 4 options, the same order in both languages. */
  options: [L10, L10, L10, L10];
  answer: 0 | 1 | 2 | 3;
  why: L10;
};

export type ShortQ = { id: string; lesson: string; q: L10; model: L10; marks: number };

export type Step = { title: L10; task: L10; scenario: string; look: L10 };

export type Lesson = {
  id: string;
  topic: string;
  title: L10;
  summary: L10;
  levels: ClassLevel[];
  /** Syllabus tags. Pakistani Class 9-12 Physics topic tags use the "pk:<class>:<topic>" form. */
  tags: string[];
  minutes: number;
  objective: L10;
  prereq: L10;
  steps: Step[];
  discussion: L10[];
  misconceptions: Array<{ wrong: L10; right: L10 }>;
  quiz: QuizQ[];
  short: ShortQ[];
  /** Words to introduce. */
  vocab?: Array<{ term: L10; def: L10 }>;
};

/* ---------- slides ---------- */

export type SlideKind = "title" | "objective" | "prereq" | "step" | "discuss" | "misconception" | "quiz" | "summary";
export type Slide = {
  kind: SlideKind;
  title: string;
  body: string;
  /** Extra line (e.g. "Look for"). */
  hint?: string;
  scenario?: string;
  /** Quiz slide only: option labels and the index to reveal. */
  options?: string[];
  answer?: number;
  why?: string;
};

/* ---------- progress ---------- */

export type LessonProgress = {
  done: boolean;
  score: number;
  total: number;
  best: number;
  attempts: number;
  stepsSeen: number;
  lastAt: number;
};
export type Progress = Record<string, LessonProgress>;

export type ProgressExport = {
  app: "apsis-classroom";
  v: 1;
  student: string;
  exportedAt: number;
  progress: Progress;
};

export type CustomQ = {
  id: string;
  q: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  why?: string;
  lang: Lang;
};

export type Settings = {
  lang: Lang;
  mode: Mode;
  largeText: boolean;
  highContrast: boolean;
  lite: boolean;
  reduceMotion: boolean;
  student: string;
};
export const DEFAULT_SETTINGS: Settings = {
  lang: "en",
  mode: "student",
  largeText: false,
  highContrast: false,
  lite: false,
  reduceMotion: false,
  student: "",
};
