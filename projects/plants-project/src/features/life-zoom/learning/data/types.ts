/** PURE DATA types for the learning layer (no React / three / DOM). */
import type { Bi, LevelId, NodeId, QuizItem } from '../../core/types';

export type QAKind = 'short' | 'long';
/** Class band the item is written for. */
export type QABand = '9-10' | '11-12';

export interface BoardQAItem {
  id: string; // `${levelId}-bs1` (short) / `${levelId}-bl1` (long)
  levelId: LevelId;
  kind: QAKind;
  marks: number;
  band: QABand;
  nodeId?: NodeId;
  question: Bi;
  /** Model answer a student could write in the exam. */
  answer: Bi;
  /** Marking-scheme checklist (each point ≈ a mark / part-mark). */
  keyPoints: Bi[];
  boardTags: string[];
}

export interface GlossaryEntry {
  id: string;
  term: Bi;
  def: Bi;
  levelId?: LevelId;
  nodeId?: NodeId;
  category: 'light' | 'structure' | 'transport' | 'light-reactions' | 'calvin' | 'ecology' | 'method' | 'scene';
}

export interface ExtraMcq extends QuizItem {
  boardStyle: true;
}
