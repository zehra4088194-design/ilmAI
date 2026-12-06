import type { Bi, LevelId, NodeId } from '../../core/types';
import type { BoardQAItem, QABand, QAKind } from './types';

export type Pair = [string, string];
const bi = ([en, ur]: Pair): Bi => ({ en, ur });

/** Compact constructor so ~80 items stay readable. */
export function qa(
  levelId: LevelId, kind: QAKind, n: number, marks: number, band: QABand, nodeId: NodeId,
  tags: string, question: Pair, answer: Pair, keyPoints: Pair[],
): BoardQAItem {
  return {
    id: `${levelId}-b${kind === 'short' ? 's' : 'l'}${n}`,
    levelId, kind, marks, band, nodeId,
    question: bi(question), answer: bi(answer), keyPoints: keyPoints.map(bi),
    boardTags: tags.split(',').map((t) => t.trim()),
  };
}
