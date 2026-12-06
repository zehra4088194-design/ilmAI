import type { L10, QuizQ, ShortQ } from "./types.ts";

export const l = (en: string, ur: string): L10 => ({ en, ur });
type Opt = [string, string];

export function mcq(id: string, lesson: string, q: Opt, options: [Opt, Opt, Opt, Opt], answer: 0 | 1 | 2 | 3, why: Opt): QuizQ {
  return {
    id: `${lesson}-${id}`,
    lesson,
    q: l(...q),
    options: options.map((o) => l(...o)) as QuizQ["options"],
    answer,
    why: l(...why),
  };
}

export function short(id: string, lesson: string, q: Opt, model: Opt, marks = 3): ShortQ {
  return { id: `${lesson}-${id}`, lesson, q: l(...q), model: l(...model), marks };
}
