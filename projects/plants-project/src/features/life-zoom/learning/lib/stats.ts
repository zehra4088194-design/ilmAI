/** Progress statistics, exam readiness and badge evaluation. Pure logic (no React). */
import { LEVEL_IDS } from '../../core/ids';
import { getLevels } from '../../core/registry';
import type { LevelId, ProgressSnapshot } from '../../core/types';
import { BADGES, type BadgeCtx, type LevelBadgeStat } from '../data/badges';
import { getPool } from './pool';
import { boardQA } from '../data/board-qa';

export const BQA_PREFIX = 'bqa:';
export const LBL_PREFIX = 'lbl:';
/** 6 short + 2 long questions authored per level (verified by selfcheck.ts). */
export const BQA_PER_LEVEL = 8;

export interface LevelStat extends LevelBadgeStat {
  title: { en: string; ur: string };
  accuracy: number | null; // correct / answered
  mastery: number; // correct / total
  nodePct: number;
  bqaPracticed: number;
  readiness: number; // 0–100
  wrong: number;
  unanswered: number;
}

export interface Stats {
  levels: LevelStat[];
  byId: Partial<Record<LevelId, LevelStat>>;
  readiness: number; // 0–100
  quizAnswered: number;
  quizCorrect: number;
  quizTotal: number;
  nodesTotal: number;
  nodesVisited: number;
  bqaPracticed: number;
  ctx: BadgeCtx;
}

export const practicedKey = (itemId: string) => BQA_PREFIX + itemId;
export const isPracticed = (p: ProgressSnapshot, itemId: string) => p.quiz[practicedKey(itemId)] === true;
export const learningBadgeCount = (ids: Iterable<string>, exclude?: string) => {
  const earned = new Set(ids);
  return BADGES.filter((b) => b.id !== exclude && earned.has(b.id)).length;
};

export function buildStats(p: ProgressSnapshot, now: Date = new Date()): Stats {
  const pool = getPool();
  const levelDefs = getLevels();
  const visitedNodes = new Set(p.visitedNodes);
  const visitedLevels = new Set(p.visitedLevels);
  const levels: LevelStat[] = [];
  const byId: Partial<Record<LevelId, LevelStat>> = {};
  const badgeLevels = {} as Record<LevelId, LevelBadgeStat>;

  for (const id of LEVEL_IDS) {
    const def = levelDefs.find((l) => l.id === id);
    const items = pool.filter((q) => q.levelId === id);
    const answered = items.filter((q) => p.quiz[q.id] !== undefined);
    const correct = answered.filter((q) => p.quiz[q.id] === true).length;
    const nodesTotal = def?.nodes.length ?? 0;
    const nodesVisited = def ? def.nodes.filter((n) => visitedNodes.has(n.id)).length : 0;
    const bqa = boardQA.filter((q) => q.levelId === id && isPracticed(p, q.id)).length;
    const nodePct = nodesTotal ? nodesVisited / nodesTotal : 0;
    const mastery = items.length ? correct / items.length : 0;
    const bqaTotal = boardQA.filter((q) => q.levelId === id).length;
    const bqaPct = bqaTotal ? Math.min(1, bqa / bqaTotal) : 0;
    // weights: quiz 50 %, exploration 30 %, board practice 20 % (quiz dropped if the level has no questions)
    const parts: [number, number][] = [[nodePct, 0.3]];
    if (bqaTotal) parts.push([bqaPct, 0.2]);
    if (items.length) parts.push([mastery, 0.5]);
    const wsum = parts.reduce((s, x) => s + x[1], 0);
    const readiness = Math.round((parts.reduce((s, x) => s + x[0] * x[1], 0) / wsum) * 100);
    const stat: LevelStat = {
      id, title: def?.title ?? { en: id, ur: id }, visited: visitedLevels.has(id), nodesTotal, nodesVisited,
      quizTotal: items.length, quizAnswered: answered.length, quizCorrect: correct,
      accuracy: answered.length ? correct / answered.length : null, mastery, nodePct, bqaPracticed: bqa, readiness,
      wrong: answered.length - correct, unanswered: items.length - answered.length,
    };
    levels.push(stat);
    byId[id] = stat;
    badgeLevels[id] = stat;
  }

  const labelCorrectByLevel: Partial<Record<LevelId, number>> = {};
  for (const def of levelDefs) {
    labelCorrectByLevel[def.id] = def.labelTargets.filter((id) => p.quiz[LBL_PREFIX + id] === true).length;
  }
  const quizAnswered = levels.reduce((s, l) => s + l.quizAnswered, 0);
  const quizCorrect = levels.reduce((s, l) => s + l.quizCorrect, 0);
  const bqaPracticed = levels.reduce((sum, l) => sum + l.bqaPracticed, 0);
  const ctx: BadgeCtx = {
    levels: badgeLevels,
    visitedLevelCount: LEVEL_IDS.filter((l) => visitedLevels.has(l)).length,
    nodeVisited: (id) => visitedNodes.has(id),
    nodesTotal: levels.reduce((s, l) => s + l.nodesTotal, 0),
    nodesVisited: levels.reduce((s, l) => s + l.nodesVisited, 0),
    quizAnswered, quizCorrect,
    advancedCorrect: pool.filter((q) => q.depth === 'advanced' && p.quiz[q.id] === true).length,
    labelCorrectByLevel, bqaPracticed,
    missionsDone: p.missionsDone.length, labsDone: p.labsDone.length,
    hour: now.getHours(), otherBadges: learningBadgeCount(p.badges, 'photosynthesis-pro'),
  };
  return {
    levels, byId, readiness: Math.round(levels.reduce((s, l) => s + l.readiness, 0) / levels.length),
    quizAnswered, quizCorrect, quizTotal: levels.reduce((s, l) => s + l.quizTotal, 0),
    nodesTotal: ctx.nodesTotal, nodesVisited: ctx.nodesVisited, bqaPracticed, ctx,
  };
}

/** Badge ids whose criteria are met but which are not yet in progress.badges (chains: Pro counts earlier new ones). */
export function newlyEarned(p: ProgressSnapshot, now?: Date): string[] {
  const base = buildStats(p, now).ctx;
  const earned = new Set(p.badges);
  const out: string[] = [];
  for (let changed = true; changed;) {
    changed = false;
    for (const b of BADGES) {
      if (earned.has(b.id)) continue;
      if (b.earned({ ...base, otherBadges: learningBadgeCount(earned, b.id) })) { earned.add(b.id); out.push(b.id); changed = true; }
    }
  }
  return out;
}

export function readinessLabel(r: number) {
  if (r < 35) return { en: 'Just getting started', ur: 'ابھی آغاز ہے', tone: 'text-rose-300' };
  if (r < 60) return { en: 'Building up', ur: 'تیاری بڑھ رہی ہے', tone: 'text-amber-300' };
  if (r < 80) return { en: 'Almost exam-ready', ur: 'امتحان کے قریب تیار', tone: 'text-teal-300' };
  return { en: 'Exam ready!', ur: 'امتحان کے لیے تیار!', tone: 'text-emerald-300' };
}
