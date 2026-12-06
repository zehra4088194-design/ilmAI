/** Quiz pool + Leitner-style priority. Pure logic (no React). Reads level quizzes at runtime via core/registry. */
import { getLevels } from '../../core/registry';
import type { Depth, LevelId, ProgressSnapshot, QuizItem } from '../../core/types';
import { extraMcqs } from '../data/extra-mcq';

export type DepthFilter = 'basic' | 'advanced' | 'all';

const valid = (q: QuizItem | undefined): q is QuizItem =>
  !!q && !!q.id && !!q.question?.en && Array.isArray(q.options) && q.options.length === 4 &&
  q.options.every((o) => !!o?.en) && [0, 1, 2, 3].includes(q.correct) && !JSON.stringify(q).includes('TODO(placeholder)');

let cacheKey: unknown = null;
let cache: QuizItem[] = [];

/** Every quiz item the learner can meet: level-session quizzes first, then the learning layer's extra MCQs. */
export function getPool(): QuizItem[] {
  const levels = getLevels();
  if (levels === cacheKey) return cache;
  const seen = new Set<string>();
  const out: QuizItem[] = [];
  for (const l of levels) for (const q of l.quiz ?? []) if (valid(q) && !seen.has(q.id)) { seen.add(q.id); out.push(q); }
  for (const q of extraMcqs) if (valid(q) && !seen.has(q.id)) { seen.add(q.id); out.push(q); }
  cacheKey = levels;
  cache = out;
  return out;
}

export const poolForLevel = (id: LevelId | 'all', pool = getPool()) => (id === 'all' ? pool : pool.filter((q) => q.levelId === id));

/** Auto = follow the app depth: Class 9–10 → basic questions, Class 11–12 → all questions (advanced students still need the basics). */
export function resolveDepth(f: DepthFilter | 'auto', appDepth: Depth): DepthFilter {
  return f === 'auto' ? (appDepth === 'basic' ? 'basic' : 'all') : f;
}
export const byDepth = (items: QuizItem[], f: DepthFilter) => (f === 'all' ? items : items.filter((q) => q.depth === f));

export function shuffle<T>(a: readonly T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j]!, r[i]!]; }
  return r;
}

/** Leitner boxes derived from the last recorded result: 0 = missed (review first), 1 = new, 2 = mastered. */
export const box = (id: string, quiz: ProgressSnapshot['quiz']): 0 | 1 | 2 => (quiz[id] === false ? 0 : quiz[id] === true ? 2 : 1);

export function levelWeakness(levelId: LevelId, quiz: ProgressSnapshot['quiz'], pool = getPool()): number {
  const items = pool.filter((q) => q.levelId === levelId);
  const answered = items.filter((q) => quiz[q.id] !== undefined);
  if (!answered.length) return 0.5;
  return 1 - answered.filter((q) => quiz[q.id]).length / answered.length;
}

/** Higher = should be practised sooner. */
export function priority(q: QuizItem, quiz: ProgressSnapshot['quiz'], pool = getPool()): number {
  const b = box(q.id, quiz);
  const base = b === 0 ? 3 : b === 1 ? 2 : 0.5;
  return base + 0.6 * levelWeakness(q.levelId, quiz, pool) + Math.random() * 0.4;
}

export function pickSmart(items: QuizItem[], quiz: ProgressSnapshot['quiz'], n: number): QuizItem[] {
  const pool = getPool();
  return [...items].map((q) => ({ q, p: priority(q, quiz, pool) })).sort((a, b) => b.p - a.p).slice(0, n).map((x) => x.q);
}
