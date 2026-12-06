import type { ClassLevel, Lesson, QuizQ, ShortQ } from "./types.ts";
import { LESSONS_A } from "./lessons-a.ts";
import { LESSONS_B } from "./lessons-b.ts";

export const LESSONS: Lesson[] = [...LESSONS_A, ...LESSONS_B];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
export const lessonsForLevel = (level: ClassLevel | "all"): Lesson[] => (level === "all" ? LESSONS : LESSONS.filter((l) => l.levels.includes(level)));
export const allQuestions = (): QuizQ[] => LESSONS.flatMap((l) => l.quiz);
export const allShort = (): ShortQ[] => LESSONS.flatMap((l) => l.short);
export const questionById = (id: string): QuizQ | undefined => allQuestions().find((q) => q.id === id);

/** Pakistani Class 9-12 Physics topic tags. Indicative: chapter numbering differs between boards, so check your board's textbook. */
export const SYLLABUS_TAGS: Record<string, { en: string; ur: string }> = {
  "pk:9:gravitation": { en: "Class 9 · Gravitation", ur: "نہم · ثقل (Gravitation)" },
  "pk:9:dynamics": { en: "Class 9 · Dynamics (Newton's laws)", ur: "نہم · حرکیات (نیوٹن کے قوانین)" },
  "pk:10:atomic-nuclear": { en: "Class 10 · Atomic and nuclear physics", ur: "دہم · جوہری و نیوکلیائی طبیعیات" },
  "pk:10:geometrical-optics": { en: "Class 10 · Geometrical optics", ur: "دہم · ہندسی بصریات" },
  "pk:11:circular-motion": { en: "Class 11 · Circular motion", ur: "گیارہویں · دائری حرکت" },
  "pk:11:motion-and-force": { en: "Class 11 · Motion and force (momentum, rockets)", ur: "گیارہویں · حرکت اور قوت (مومینٹم، راکٹ)" },
  "pk:11:work-and-energy": { en: "Class 11 · Work and energy", ur: "گیارہویں · کام اور توانائی" },
  "pk:11:modern-physics": { en: "Class 11-12 · Modern physics (cosmology)", ur: "گیارہویں/بارہویں · جدید طبیعیات (کائنات)" },
  "pk:12:atomic-spectra": { en: "Class 12 · Atomic spectra", ur: "بارہویں · جوہری طیف" },
  "pk:12:modern-physics": { en: "Class 12 · Dawn of modern physics (relativity)", ur: "بارہویں · جدید طبیعیات کا آغاز (اضافیت)" },
};
