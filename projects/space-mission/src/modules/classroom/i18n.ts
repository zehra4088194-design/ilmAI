import type { L10, Lang, Settings } from "./types.ts";

/**
 * Tiny i18n layer. Other modules can import { t, getLang, setLang, onLang, dir, fontStack } from "@/modules/classroom/i18n"
 * and register their own strings with registerStrings("mymodule", { key: { en, ur } }).
 * Keys are looked up as "<namespace>.<key>". Missing Urdu falls back to English, missing keys to the key itself.
 */

const table: Record<string, L10> = {};
let current: Lang = "en";
const listeners = new Set<(lang: Lang) => void>();

export function registerStrings(ns: string, strings: Record<string, L10>) {
  for (const [k, v] of Object.entries(strings)) table[`${ns}.${k}`] = v;
}

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  if (lang !== "en" && lang !== "ur") return;
  if (lang === current) return;
  current = lang;
  for (const fn of listeners) fn(lang);
}

export function onLang(fn: (lang: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const dir = (lang: Lang = current): "ltr" | "rtl" => (lang === "ur" ? "rtl" : "ltr");

/** Safe stacks: the web font first, then common system Urdu fonts, then generic. */
export const URDU_FONT_STACK = '"Noto Nastaliq Urdu", "Noto Naskh Arabic", "Jameel Noori Nastaleeq", "Alvi Nastaleeq", "Scheherazade New", "Segoe UI", Tahoma, serif';
export const fontStack = (lang: Lang = current) => (lang === "ur" ? URDU_FONT_STACK : "");

export const FONT_URL =
  "https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600&family=Noto+Nastaliq+Urdu:wght@400;600&display=swap";

export function pick(v: L10, lang: Lang = current): string {
  return (lang === "ur" ? v.ur : v.en) || v.en;
}

export function t(key: string, lang: Lang = current, vars?: Record<string, string | number>): string {
  const entry = table[key];
  let s = entry ? pick(entry, lang) : key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
  return s;
}

/** Western digits -> Eastern Arabic-Indic (Urdu uses extended digits ۰-۹). */
export function digits(value: string | number, lang: Lang = current): string {
  const s = String(value);
  if (lang !== "ur") return s;
  return s.replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
}

export const UR_OPTION_LABELS = ["الف", "ب", "ج", "د"] as const;
export const EN_OPTION_LABELS = ["A", "B", "C", "D"] as const;
export const optionLabel = (i: number, lang: Lang = current) => (lang === "ur" ? UR_OPTION_LABELS : EN_OPTION_LABELS)[i] ?? "?";

export function detectLang(nav?: { language?: string }): Lang {
  const l = (nav?.language ?? "en").toLowerCase();
  return l.startsWith("ur") ? "ur" : "en";
}

/** Initialise from saved settings (call once at boot). */
export function initLang(settings: Pick<Settings, "lang">) {
  current = settings.lang;
}

registerStrings("cr", {
  title: { en: "Classroom", ur: "کلاس روم" },
  student: { en: "Student", ur: "طالب علم" },
  teacher: { en: "Teacher", ur: "استاد" },
  mode: { en: "Mode", ur: "موڈ" },
  lessons: { en: "Lessons", ur: "اسباق" },
  library: { en: "Lesson library", ur: "اسباق کی لائبریری" },
  worksheets: { en: "Worksheets", ur: "ورک شیٹس" },
  quizBuilder: { en: "Quiz builder", ur: "کوئز بلڈر" },
  share: { en: "Share", ur: "شیئر" },
  progress: { en: "Progress", ur: "پیش رفت" },
  settings: { en: "Settings", ur: "ترتیبات" },
  present: { en: "Present", ur: "پیش کریں" },
  start: { en: "Start lesson", ur: "سبق شروع کریں" },
  resume: { en: "Resume", ur: "جاری رکھیں" },
  next: { en: "Next", ur: "اگلا" },
  prev: { en: "Back", ur: "پیچھے" },
  exit: { en: "Exit", ur: "باہر نکلیں" },
  close: { en: "Close", ur: "بند کریں" },
  all: { en: "All", ur: "سب" },
  level: { en: "Class level", ur: "جماعت کی سطح" },
  minutes: { en: "min", ur: "منٹ" },
  objective: { en: "Objective", ur: "مقصد" },
  prereq: { en: "Prerequisites", ur: "پیشگی معلومات" },
  activity: { en: "Activity in Apsis", ur: "ایپسس میں سرگرمی" },
  discussion: { en: "Discussion questions", ur: "گفتگو کے سوالات" },
  misconceptions: { en: "Common misconceptions", ur: "عام غلط فہمیاں" },
  assessment: { en: "Assessment", ur: "جانچ" },
  task: { en: "Your task", ur: "آپ کا کام" },
  lookFor: { en: "Look for", ur: "یہ دیکھیں" },
  wrong: { en: "Myth", ur: "غلط فہمی" },
  right: { en: "Reality", ur: "حقیقت" },
  loadSandbox: { en: "Load in sandbox", ur: "سینڈ باکس میں لوڈ کریں" },
  loadedSandbox: { en: "Loaded into the main sandbox.", ur: "مرکزی سینڈ باکس میں لوڈ ہو گیا۔" },
  noSandbox: { en: "The main sandbox is not ready yet.", ur: "مرکزی سینڈ باکس ابھی تیار نہیں۔" },
  reset: { en: "Reset", ur: "ری سیٹ" },
  play: { en: "Play", ur: "چلائیں" },
  pause: { en: "Pause", ur: "روکیں" },
  laser: { en: "Laser", ur: "لیزر" },
  board: { en: "Whiteboard", ur: "وائٹ بورڈ" },
  blank: { en: "Blank", ur: "خالی" },
  focus: { en: "Hide clutter", ur: "غیر ضروری چیزیں چھپائیں" },
  clear: { en: "Clear", ur: "صاف کریں" },
  undo: { en: "Undo", ur: "واپس" },
  pen: { en: "Pen", ur: "قلم" },
  eraser: { en: "Eraser", ur: "مٹانے والا" },
  textSize: { en: "Text size", ur: "تحریر کا سائز" },
  checkAnswer: { en: "Check", ur: "جانچیں" },
  correct: { en: "Correct!", ur: "درست!" },
  incorrect: { en: "Not quite.", ur: "درست نہیں۔" },
  score: { en: "Score", ur: "اسکور" },
  finish: { en: "Finish", ur: "مکمل کریں" },
  lessonDone: { en: "Lesson complete", ur: "سبق مکمل" },
  tryAgain: { en: "Try again", ur: "دوبارہ کوشش کریں" },
  largeText: { en: "Large text", ur: "بڑی تحریر" },
  highContrast: { en: "High contrast", ur: "ہائی کنٹراسٹ" },
  lite: { en: "Lite mode (fewer particles, lower frame rate)", ur: "لائٹ موڈ (کم ذرات، کم فریم ریٹ)" },
  reduceMotion: { en: "Reduce motion", ur: "حرکت کم کریں" },
  language: { en: "Language", ur: "زبان" },
  studentName: { en: "Your name (optional)", ur: "آپ کا نام (اختیاری)" },
  classCode: { en: "Class code", ur: "کلاس کوڈ" },
  copy: { en: "Copy", ur: "کاپی" },
  copied: { en: "Copied", ur: "کاپی ہو گیا" },
  join: { en: "Join", ur: "شامل ہوں" },
  pasteCode: { en: "Paste a class code or link", ur: "کلاس کوڈ یا لنک چسپاں کریں" },
  badCode: { en: "That code could not be read.", ur: "یہ کوڈ پڑھا نہیں جا سکا۔" },
  exportProgress: { en: "Export progress", ur: "پیش رفت برآمد کریں" },
  importProgress: { en: "Import progress", ur: "پیش رفت درآمد کریں" },
  print: { en: "Print / save PDF", ur: "پرنٹ / پی ڈی ایف" },
  download: { en: "Download HTML", ur: "HTML ڈاؤن لوڈ" },
  withKey: { en: "With answer key", ur: "جوابی کلید کے ساتھ" },
  noKey: { en: "Student copy (no key)", ur: "طلبہ کی کاپی (بغیر کلید)" },
  keyOnly: { en: "Answer key only", ur: "صرف جوابی کلید" },
  roster: { en: "Class roster", ur: "کلاس کی فہرست" },
  offline: { en: "Works offline after the first load.", ur: "پہلی بار لوڈ ہونے کے بعد آف لائن بھی چلتا ہے۔" },
  speed: { en: "Speed", ur: "رفتار" },
  shortQs: { en: "Short questions", ur: "مختصر سوالات" },
  quizTitle: { en: "Title", ur: "عنوان" },
  note: { en: "Note", ur: "نوٹ" },
  snapshot: { en: "Sandbox → snapshot", ur: "سینڈ باکس → اسنیپ شاٹ" },
  approx: { en: "Sizes, masses and times are scaled for visibility, not to scale.", ur: "سائز، کمیتیں اور وقت دکھانے کے لیے ہیں، اصل پیمانے پر نہیں۔" },
});

/** Convenience for components: t() bound to a language. */
export const tr = (lang: Lang) => (key: string, vars?: Record<string, string | number>) => t(key, lang, vars);
