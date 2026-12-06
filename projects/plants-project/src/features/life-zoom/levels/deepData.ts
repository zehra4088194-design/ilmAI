/** Pure data helpers shared by the four close-up worlds. */
import type { Bi, LevelId, NodeDef, QuizItem, Vec3 } from '../core/types';

export const bi = (en: string, ur: string): Bi => ({ en, ur });
export function deepNode(id: string, label: Bi, position: Vec3, summary: Bi, facts: Bi[], extra: Partial<NodeDef> = {}, advanced?: Bi): NodeDef {
  return {
    id, label, position, kind: 'structure', focusDistance: 3.6,
    card: {
      summary,
      role: bi('Explore how this part connects to the structure of matter.', 'دیکھیں کہ یہ حصہ مادے کی ساخت سے کیسے جڑا ہے۔'),
      facts,
      advanced: { summary: advanced ?? summary, facts: facts.slice(0, 3) },
    },
    ...extra,
  };
}
export function deepQuiz(levelId: LevelId, rows: [Bi, [Bi, Bi, Bi, Bi], 0 | 1 | 2 | 3, Bi, boolean?][]): QuizItem[] {
  return rows.map(([question, options, correct, explanation, advanced], i) => {
    const shift = i % 4;
    const ordered = [...options.slice(shift), ...options.slice(0, shift)] as [Bi, Bi, Bi, Bi];
    return { id: `${levelId}-q${i + 1}`, levelId, question, options: ordered, correct: ((correct - shift + 4) % 4) as 0 | 1 | 2 | 3, explanation, depth: advanced ? 'advanced' : 'basic', boardStyle: true };
  });
}
