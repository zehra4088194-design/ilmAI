/**
 * Content gate for the learning layer (pure Node; run from repo root):
 *   npx tsx src/features/life-zoom/learning/selfcheck.ts
 * Checks Board Q&A (80 items), extra MCQs, glossary (≥60 extras), badges (≥15) and the node ids they reference.
 */
import { LEVEL_IDS, PHOTOSYNTHESIS_LEVEL_IDS, REQUIRED_NODES, type LevelId } from '../core/ids';
import type { Bi } from '../core/types';
import { BADGES, type BadgeCtx } from './data/badges';
import { boardQA } from './data/board-qa';
import { extraMcqs } from './data/extra-mcq';
import { extraGlossary } from './data/glossary';
import { BQA_PER_LEVEL } from './lib/stats';

const errors: string[] = [];
const err = (m: string) => errors.push(m);
const URDU = /[\u0600-\u06FF]/;
/** strict = prose fields must contain Urdu script; short fields (options, key points, terms) may be symbol-only (e.g. "O₂"). */
const short = { n: 0, withUrdu: 0 };
const biOk = (b: Bi | undefined, where: string, strict = true) => {
  if (!b || !b.en?.trim() || !b.ur?.trim()) return err(`${where}: needs en+ur`);
  if (strict && !URDU.test(b.ur)) err(`${where}: Urdu text has no Urdu script`);
  if (!strict) { short.n++; if (URDU.test(b.ur)) short.withUrdu++; }
  if (/\s{2,}/.test(b.en) || /\s{2,}/.test(b.ur)) err(`${where}: double spaces`);
};
const allNodes = new Set<string>(Object.values(REQUIRED_NODES).flat());
const FORBIDDEN = [/dark reaction/i, /\bbreathe?s?\b/i, /ڈارک ری ایکشن/];

/* ── Board Q&A ── */
if (boardQA.length !== PHOTOSYNTHESIS_LEVEL_IDS.length * BQA_PER_LEVEL) err(`boardQA: expected ${PHOTOSYNTHESIS_LEVEL_IDS.length * BQA_PER_LEVEL}, got ${boardQA.length}`);
const ids = new Set<string>();
for (const id of PHOTOSYNTHESIS_LEVEL_IDS) {
  const items = boardQA.filter((q) => q.levelId === id);
  if (items.filter((q) => q.kind === 'short').length !== 6) err(`${id}: need 6 short`);
  if (items.filter((q) => q.kind === 'long').length !== 2) err(`${id}: need 2 long`);
  if (!items.some((q) => q.band === '9-10') || !items.some((q) => q.band === '11-12')) err(`${id}: need both class bands`);
}
for (const q of boardQA) {
  if (ids.has(q.id)) err(`${q.id}: duplicate id`);
  ids.add(q.id);
  if (!q.id.startsWith(q.levelId + '-b')) err(`${q.id}: id/level mismatch`);
  biOk(q.question, `${q.id}.question`);
  biOk(q.answer, `${q.id}.answer`);
  if (q.keyPoints.length < (q.kind === 'long' ? 4 : 2)) err(`${q.id}: too few key points`);
  q.keyPoints.forEach((k, i) => biOk(k, `${q.id}.kp${i}`, false));
  if (!q.boardTags.length) err(`${q.id}: no tags`);
  if (q.nodeId && (!allNodes.has(q.nodeId) || !q.nodeId.startsWith(q.levelId + '.'))) err(`${q.id}: bad nodeId ${q.nodeId}`);
  if (q.kind === 'short' && ![2, 3].includes(q.marks)) err(`${q.id}: short marks must be 2/3`);
  if (q.kind === 'long' && q.marks !== 5) err(`${q.id}: long marks must be 5`);
  for (const re of FORBIDDEN) if (re.test(JSON.stringify(q))) err(`${q.id}: forbidden phrase ${re}`);
}

/* ── Extra MCQs ── */
for (const id of PHOTOSYNTHESIS_LEVEL_IDS as readonly LevelId[]) {
  const xs = extraMcqs.filter((q) => q.levelId === id);
  if (xs.length < 3) err(`${id}: need ≥3 extra MCQs`);
  if (!xs.some((q) => q.depth === 'advanced') || !xs.some((q) => q.depth === 'basic')) err(`${id}: extra MCQs need both depths`);
}
const qids = new Set<string>();
for (const q of extraMcqs) {
  if (qids.has(q.id)) err(`${q.id}: duplicate`);
  qids.add(q.id);
  biOk(q.question, `${q.id}.q`); biOk(q.explanation, `${q.id}.expl`);
  if (q.options.length !== 4) err(`${q.id}: needs 4 options`);
  q.options.forEach((o, i) => biOk(o, `${q.id}.o${i}`, false));
  if (new Set(q.options.map((o) => o.en)).size !== 4) err(`${q.id}: duplicate options`);
  if (![0, 1, 2, 3].includes(q.correct)) err(`${q.id}: bad correct`);
  if (q.nodeId && !allNodes.has(q.nodeId)) err(`${q.id}: bad nodeId`);
  for (const re of FORBIDDEN) if (re.test(JSON.stringify(q))) err(`${q.id}: forbidden phrase`);
}

/* ── Glossary ── */
if (extraGlossary.length < 60) err(`glossary: need ≥60 extra terms (has ${extraGlossary.length})`);
const gids = new Set<string>(); const terms = new Set<string>();
for (const g of extraGlossary) {
  if (gids.has(g.id)) err(`${g.id}: duplicate`);
  gids.add(g.id);
  const t = g.term.en.toLowerCase();
  if (terms.has(t)) err(`${g.id}: duplicate term`);
  terms.add(t);
  biOk(g.term, `${g.id}.term`, false); biOk(g.def, `${g.id}.def`);
  if (g.nodeId && !allNodes.has(g.nodeId)) err(`${g.id}: bad nodeId ${g.nodeId}`);
  for (const re of FORBIDDEN) if (re.test(JSON.stringify(g))) err(`${g.id}: forbidden phrase`);
}

/* ── Badges ── */
if (BADGES.length < 15) err(`badges: need ≥15 (has ${BADGES.length})`);
const empty = (): BadgeCtx => {
  const levels = Object.fromEntries(LEVEL_IDS.map((id) => [id, { id, visited: false, nodesTotal: 10, nodesVisited: 0, quizTotal: 8, quizAnswered: 0, quizCorrect: 0 }])) as BadgeCtx['levels'];
  return { levels, visitedLevelCount: 1, nodeVisited: () => false, nodesTotal: 100, nodesVisited: 0, quizAnswered: 0, quizCorrect: 0, advancedCorrect: 0, labelCorrectByLevel: {}, bqaPracticed: 0, missionsDone: 0, labsDone: 0, hour: 12, otherBadges: 0 };
};
const full = (): BadgeCtx => {
  const c = empty();
  for (const id of LEVEL_IDS) c.levels[id] = { id, visited: true, nodesTotal: 10, nodesVisited: 10, quizTotal: 8, quizAnswered: 8, quizCorrect: 8 };
  return { ...c, visitedLevelCount: LEVEL_IDS.length, nodeVisited: () => true, nodesVisited: 100, quizAnswered: 80, quizCorrect: 80, advancedCorrect: 20, labelCorrectByLevel: { L05: 6 }, bqaPracticed: 20, missionsDone: 5, labsDone: 5, hour: 23, otherBadges: 18 };
};
const bids = new Set<string>();
for (const b of BADGES) {
  if (bids.has(b.id)) err(`badge ${b.id}: duplicate`);
  bids.add(b.id);
  biOk(b.title, `badge ${b.id}.title`); biOk(b.desc, `badge ${b.id}.desc`);
  if (b.earned(empty())) err(`badge ${b.id}: earned on an empty profile`);
  if (!b.earned(full())) err(`badge ${b.id}: not earnable on a full profile`);
  const p = b.progress?.(empty());
  if (p && (p.max <= 0 || p.cur < 0 || p.cur > p.max)) err(`badge ${b.id}: bad progress ${JSON.stringify(p)}`);
}

if (short.withUrdu / short.n < 0.85) err(`only ${short.withUrdu}/${short.n} short fields contain Urdu`);
console.log(`Board Q&A ${boardQA.length} · extra MCQs ${extraMcqs.length} · glossary extras ${extraGlossary.length} · badges ${BADGES.length}`);
if (errors.length) { console.error(`\n${errors.length} problem(s):\n- ${errors.join('\n- ')}`); process.exit(1); }
console.log('learning selfcheck: OK');
