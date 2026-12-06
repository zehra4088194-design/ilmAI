import { optionLabel } from "./i18n.ts";
import type { Lang, Lesson, Slide } from "./types.ts";

const pick = (v: { en: string; ur: string }, lang: Lang) => (lang === "ur" ? v.ur || v.en : v.en);

const H: Record<string, { en: string; ur: string }> = {
  objective: { en: "Objective", ur: "مقصد" },
  prereq: { en: "Before we start", ur: "آغاز سے پہلے" },
  discuss: { en: "Discuss", ur: "گفتگو" },
  myth: { en: "Myth or reality?", ur: "غلط فہمی یا حقیقت؟" },
  quiz: { en: "Quick check", ur: "فوری جانچ" },
  summary: { en: "Summary", ur: "خلاصہ" },
  lookFor: { en: "Look for", ur: "یہ دیکھیں" },
  reality: { en: "Reality", ur: "حقیقت" },
};

/** Build the slide deck for a lesson. Pure: the same deck drives Present mode and the printed outline. */
export function buildSlides(lesson: Lesson, lang: Lang): Slide[] {
  const out: Slide[] = [];
  out.push({ kind: "title", title: pick(lesson.title, lang), body: pick(lesson.summary, lang) });
  out.push({ kind: "objective", title: pick(H.objective!, lang), body: pick(lesson.objective, lang) });
  out.push({ kind: "prereq", title: pick(H.prereq!, lang), body: pick(lesson.prereq, lang) });
  for (const step of lesson.steps) {
    out.push({
      kind: "step",
      title: pick(step.title, lang),
      body: pick(step.task, lang),
      hint: `${pick(H.lookFor!, lang)}: ${pick(step.look, lang)}`,
      scenario: step.scenario,
    });
  }
  for (const q of lesson.discussion) out.push({ kind: "discuss", title: pick(H.discuss!, lang), body: pick(q, lang) });
  for (const m of lesson.misconceptions) {
    out.push({ kind: "misconception", title: pick(H.myth!, lang), body: pick(m.wrong, lang), hint: `${pick(H.reality!, lang)}: ${pick(m.right, lang)}` });
  }
  for (const q of lesson.quiz) {
    out.push({
      kind: "quiz",
      title: pick(H.quiz!, lang),
      body: pick(q.q, lang),
      options: q.options.map((o, i) => `${optionLabel(i, lang)}. ${pick(o, lang)}`),
      answer: q.answer,
      why: pick(q.why, lang),
    });
  }
  out.push({ kind: "summary", title: pick(H.summary!, lang), body: pick(lesson.objective, lang) });
  return out;
}
