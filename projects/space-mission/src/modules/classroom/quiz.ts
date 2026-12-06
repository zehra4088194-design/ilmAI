import { allQuestions, questionById } from "./lessons.ts";
import type { CustomQ, Lang, QuizQ } from "./types.ts";

/** Quiz item usable by the runner, bank or custom. Options are plain strings in the chosen language. */
export type QuizItem = { id: string; q: string; options: string[]; answer: number; why?: string };

export function toItem(q: QuizQ, lang: Lang): QuizItem {
  const p = (v: { en: string; ur: string }) => (lang === "ur" ? v.ur || v.en : v.en);
  return { id: q.id, q: p(q.q), options: q.options.map(p), answer: q.answer, why: p(q.why) };
}

export function customToItem(c: CustomQ): QuizItem {
  return { id: c.id, q: c.q, options: [...c.options], answer: c.answer, why: c.why };
}

/** Re-localise bank questions in a worksheet without losing the selected option order. */
export function localizeItems(items: QuizItem[], lang: Lang): QuizItem[] {
  return items.map((item) => {
    const bank = questionById(item.id);
    if (!bank) return item; // custom questions retain the teacher's authored text
    const translated = toItem(bank, lang);
    const source = (["en", "ur"] as const).map((l) => toItem(bank, l)).find((q) => item.options.every((option) => q.options.includes(option)));
    if (!source) return translated;
    return { ...translated, options: item.options.map((option) => translated.options[source.options.indexOf(option)]!), answer: item.answer };
  });
}

export function mulberry(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates with a seed, so teacher and students see the same order from the same class code. */
export function shuffle<T>(arr: readonly T[], seed: number): T[] {
  const rnd = mulberry(seed);
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Shuffle options and remember where the answer went. */
export function shuffleOptions(item: QuizItem, seed: number): QuizItem {
  const idx = shuffle([0, 1, 2, 3].slice(0, item.options.length), seed);
  return { ...item, options: idx.map((i) => item.options[i]!), answer: idx.indexOf(item.answer) };
}

export type BuildOpts = { lessons?: string[]; ids?: string[]; count?: number; seed?: number; shuffleOpts?: boolean };

export function buildQuiz(opts: BuildOpts, lang: Lang, custom: CustomQ[] = []): QuizItem[] {
  const seed = opts.seed ?? 1;
  let pool: QuizItem[];
  if (opts.ids) {
    pool = [...new Set(opts.ids)]
      .map((id) => {
        const b = questionById(id);
        if (b) return toItem(b, lang);
        const c = custom.find((x) => validateCustom(x) && x.id === id);
        return c ? customToItem(c) : null;
      })
      .filter((x): x is QuizItem => x !== null);
  } else {
    const bank = allQuestions().filter((q) => !opts.lessons?.length || opts.lessons.includes(q.lesson));
    pool = shuffle(bank, seed).map((q) => toItem(q, lang));
    if (opts.count) pool = pool.slice(0, opts.count);
  }
  return opts.shuffleOpts ? pool.map((it, i) => shuffleOptions(it, seed + i + 1)) : pool;
}

export type Grade = { score: number; total: number; wrong: string[] };

export function grade(items: QuizItem[], answers: Record<string, number>): Grade {
  let score = 0;
  const wrong: string[] = [];
  for (const it of items) {
    if (answers[it.id] === it.answer) score += 1;
    else wrong.push(it.id);
  }
  return { score, total: items.length, wrong };
}

export function validateCustom(value: unknown): value is CustomQ {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const c = value as Partial<CustomQ>;
  return (
    typeof c.id === "string" &&
    c.id.trim().length > 0 &&
    typeof c.q === "string" &&
    c.q.trim().length > 0 &&
    Array.isArray(c.options) &&
    c.options.length === 4 &&
    c.options.every((o) => typeof o === "string" && o.trim().length > 0) &&
    typeof c.answer === "number" &&
    Number.isInteger(c.answer) &&
    c.answer >= 0 &&
    c.answer <= 3 &&
    (c.lang === "en" || c.lang === "ur") &&
    (c.why === undefined || typeof c.why === "string")
  );
}
