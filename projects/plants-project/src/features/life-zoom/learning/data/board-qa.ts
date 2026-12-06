/**
 * Board Q&A — 10 levels × (6 short + 2 long) = 80 items, bilingual, with marks, class band,
 * board tags and key-point checklists. PURE DATA. Facts follow docs/SCIENCE_RULES.md.
 * Items are authored in qa-a.ts (L01–L05) and qa-b.ts (L06–L10).
 */
import { qaA } from './qa-a';
import { qaB } from './qa-b';
import type { BoardQAItem } from './types';

export type { BoardQAItem } from './types';
export const boardQA: BoardQAItem[] = [...qaA, ...qaB];
