/** 19 badges. Criteria are pure functions of a BadgeCtx built (in lib/stats.ts) from `progress`. PURE DATA / LOGIC. */
import type { Bi, LevelId } from '../../core/types';
import { LEVEL_IDS } from '../../core/ids';

export interface LevelBadgeStat {
  id: LevelId;
  visited: boolean;
  nodesTotal: number;
  nodesVisited: number;
  quizTotal: number;
  quizAnswered: number;
  quizCorrect: number;
}

export interface BadgeCtx {
  levels: Record<LevelId, LevelBadgeStat>;
  visitedLevelCount: number;
  nodeVisited: (id: string) => boolean;
  nodesTotal: number;
  nodesVisited: number;
  quizAnswered: number;
  quizCorrect: number;
  advancedCorrect: number;
  /** label-game nodes answered correctly on the first try, grouped by level */
  labelCorrectByLevel: Partial<Record<LevelId, number>>;
  bqaPracticed: number;
  missionsDone: number;
  labsDone: number;
  /** local hour 0–23 at evaluation time */
  hour: number;
  /** badges already earned (excluding the one being tested) */
  otherBadges: number;
}

export interface BadgeDef {
  id: string;
  icon: string;
  /** SVG gradient pair for the medal */
  colors: [string, string];
  title: Bi;
  desc: Bi;
  earned: (c: BadgeCtx) => boolean;
  /** optional progress bar (current / max) */
  progress?: (c: BadgeCtx) => { cur: number; max: number };
}

const acc = (correct: number, answered: number) => (answered ? correct / answered : 0);
const have = (c: BadgeCtx, ids: string[]) => ids.every((i) => c.nodeVisited(i));
const haveCount = (c: BadgeCtx, ids: string[]) => ids.filter((i) => c.nodeVisited(i)).length;
const nodeFrac = (c: BadgeCtx, l: LevelId) => (c.levels[l].nodesTotal ? c.levels[l].nodesVisited / c.levels[l].nodesTotal : 0);
const lvlOk = (c: BadgeCtx, ls: LevelId[], pct: number, minAnswered: number) => {
  const a = ls.reduce((s, l) => s + c.levels[l].quizAnswered, 0);
  const k = ls.reduce((s, l) => s + c.levels[l].quizCorrect, 0);
  return a >= minAnswered && acc(k, a) >= pct;
};
const lvlProgress = (c: BadgeCtx, ls: LevelId[], minAnswered: number) => {
  const a = ls.reduce((s, l) => s + c.levels[l].quizAnswered, 0);
  return { cur: Math.min(a, minAnswered), max: minAnswered };
};

const SUN = ['L01.sun', 'L01.photon-stream', 'L01.atmosphere'];
const STOMA = ['L05.guard-cell', 'L05.stomatal-pore', 'L05.potassium-ions'];

export const BADGES: BadgeDef[] = [
  {
    id: 'first-zoom', icon: '🔭', colors: ['#38bdf8', '#2dd4bf'],
    title: { en: 'First Zoom', ur: 'پہلی زوم' },
    desc: { en: 'Zoom into your second level.', ur: 'دوسرے درجے میں زوم کریں۔' },
    earned: (c) => c.visitedLevelCount >= 2,
    progress: (c) => ({ cur: Math.min(c.visitedLevelCount, 2), max: 2 }),
  },
  {
    id: 'sunlight-chaser', icon: '☀︎', colors: ['#fbbf24', '#f97316'],
    title: { en: 'Sunlight Chaser', ur: 'روشنی کا متلاشی' },
    desc: { en: 'Explore the Sun, the photon stream and the atmosphere in Level 1.', ur: 'پہلے درجے میں سورج، فوٹان کی دھار اور فضا کو دریافت کریں۔' },
    earned: (c) => have(c, SUN),
    progress: (c) => ({ cur: haveCount(c, SUN), max: SUN.length }),
  },
  {
    id: 'leaf-detective', icon: '🍃', colors: ['#4ade80', '#16a34a'],
    title: { en: 'Leaf Detective', ur: 'پتے کا کھوجی' },
    desc: { en: 'Explore at least 70 % of the nodes in the Leaf level.', ur: 'پتے والے درجے کے کم از کم 70 فیصد حصے دریافت کریں۔' },
    earned: (c) => nodeFrac(c, 'L04') >= 0.7,
    progress: (c) => ({ cur: Math.round(Math.min(nodeFrac(c, 'L04') / 0.7, 1) * 100), max: 100 }),
  },
  {
    id: 'stoma-spotter', icon: '👀', colors: ['#5eead4', '#0d9488'],
    title: { en: 'Stoma Spotter', ur: 'روزن شناس' },
    desc: { en: 'Inspect the guard cell, the stomatal pore and the potassium ions.', ur: 'محافظ خلیہ، روزن کا سوراخ اور پوٹاشیم آئن دیکھیں۔' },
    earned: (c) => have(c, STOMA),
    progress: (c) => ({ cur: haveCount(c, STOMA), max: STOMA.length }),
  },
  {
    id: 'chloroplast-explorer', icon: '🟢', colors: ['#22c55e', '#065f46'],
    title: { en: 'Chloroplast Explorer', ur: 'کلوروپلاسٹ کا متلاشی' },
    desc: { en: 'Explore at least 70 % of the Chloroplast level.', ur: 'کلوروپلاسٹ والے درجے کا کم از کم 70 فیصد دریافت کریں۔' },
    earned: (c) => nodeFrac(c, 'L07') >= 0.7,
    progress: (c) => ({ cur: Math.round(Math.min(nodeFrac(c, 'L07') / 0.7, 1) * 100), max: 100 }),
  },
  {
    id: 'full-zoom', icon: '🌌', colors: ['#a78bfa', '#6366f1'],
    title: { en: 'Full Zoom', ur: 'مکمل زوم' },
    desc: { en: 'Visit all 14 levels, from the Sun to atomic nuclei.', ur: 'سورج سے ایٹمی مرکزے تک تمام 14 درجے دیکھیں۔' },
    earned: (c) => c.visitedLevelCount >= LEVEL_IDS.length,
    progress: (c) => ({ cur: Math.min(c.visitedLevelCount, LEVEL_IDS.length), max: LEVEL_IDS.length }),
  },
  {
    id: 'curious-mind', icon: '🧭', colors: ['#2dd4bf', '#3b82f6'],
    title: { en: 'Curious Mind', ur: 'جستجو پسند ذہن' },
    desc: { en: 'Explore half of all nodes in the whole app.', ur: 'پوری ایپ کے آدھے نوڈز دریافت کریں۔' },
    earned: (c) => c.nodesTotal > 0 && c.nodesVisited / c.nodesTotal >= 0.5,
    progress: (c) => ({ cur: Math.min(c.nodesVisited, Math.ceil(c.nodesTotal / 2)), max: Math.max(1, Math.ceil(c.nodesTotal / 2)) }),
  },
  {
    id: 'quiz-rookie', icon: '📝', colors: ['#fbbf24', '#d97706'],
    title: { en: 'Quiz Rookie', ur: 'کوئز کا نیا کھلاڑی' },
    desc: { en: 'Answer 10 quiz questions.', ur: '10 کوئز سوالات کے جواب دیں۔' },
    earned: (c) => c.quizAnswered >= 10,
    progress: (c) => ({ cur: Math.min(c.quizAnswered, 10), max: 10 }),
  },
  {
    id: 'perfect-level', icon: '💯', colors: ['#f472b6', '#e11d48'],
    title: { en: 'Perfect Level', ur: 'سو فیصد درجہ' },
    desc: { en: 'Get every answered question right in one level (at least 3 answered).', ur: 'کسی ایک درجے میں جواب دیے گئے تمام سوالات درست کریں (کم از کم 3)۔' },
    earned: (c) => Object.values(c.levels).some((l) => l.quizAnswered >= 3 && l.quizCorrect === l.quizAnswered),
  },
  {
    id: 'deep-diver', icon: '🏊', colors: ['#38bdf8', '#1d4ed8'],
    title: { en: 'Deep Diver', ur: 'گہرا غوطہ خور' },
    desc: { en: 'Answer 5 Class 11–12 (advanced) questions correctly.', ur: 'جماعت 11–12 (ایڈوانسڈ) کے 5 سوالات درست حل کریں۔' },
    earned: (c) => c.advancedCorrect >= 5,
    progress: (c) => ({ cur: Math.min(c.advancedCorrect, 5), max: 5 }),
  },
  {
    id: 'electron-relay-champion', icon: '⚡', colors: ['#22d3ee', '#0ea5e9'],
    title: { en: 'Electron Relay Champion', ur: 'الیکٹران ریلے چیمپئن' },
    desc: { en: 'Score ≥ 80 % on the Thylakoid and Molecular quizzes (at least 6 answered).', ur: 'تھائلاکوئڈ اور سالماتی درجوں کے کوئز میں 80 فیصد یا زیادہ نمبر لیں (کم از کم 6 جواب)۔' },
    earned: (c) => lvlOk(c, ['L08', 'L09'], 0.8, 6),
    progress: (c) => lvlProgress(c, ['L08', 'L09'], 6),
  },
  {
    id: 'calvin-cycle-master', icon: '🔄', colors: ['#fbbf24', '#ca8a04'],
    title: { en: 'Calvin Cycle Master', ur: 'کیلون سائیکل ماہر' },
    desc: { en: 'Score ≥ 80 % on the Level 10 quiz (at least 5 answered).', ur: 'دسویں درجے کے کوئز میں 80 فیصد یا زیادہ نمبر لیں (کم از کم 5 جواب)۔' },
    earned: (c) => lvlOk(c, ['L10'], 0.8, 5),
    progress: (c) => lvlProgress(c, ['L10'], 5),
  },
  {
    id: 'sharp-eye', icon: '🎯', colors: ['#fb7185', '#be123c'],
    title: { en: 'Sharp Eye', ur: 'تیز نظر' },
    desc: { en: 'Label 6 parts correctly on the first try in the diagram game on one level.', ur: 'خاکہ نامزد کرنے کے کھیل میں ایک درجے کے 6 حصے پہلی کوشش میں درست نامزد کریں۔' },
    earned: (c) => Object.values(c.labelCorrectByLevel).some((n) => (n ?? 0) >= 6),
    progress: (c) => ({ cur: Math.min(Math.max(0, ...Object.values(c.labelCorrectByLevel).map((n) => n ?? 0)), 6), max: 6 }),
  },
  {
    id: 'board-ready', icon: '🏫', colors: ['#34d399', '#0f766e'],
    title: { en: 'Board Ready', ur: 'بورڈ کے لیے تیار' },
    desc: { en: 'Mark 10 Board Q&A items as practiced.', ur: 'بورڈ سوال و جواب کے 10 آئٹم "مشق شدہ" نشان زد کریں۔' },
    earned: (c) => c.bqaPracticed >= 10,
    progress: (c) => ({ cur: Math.min(c.bqaPracticed, 10), max: 10 }),
  },
  {
    id: 'mission-starter', icon: '🚀', colors: ['#c084fc', '#7c3aed'],
    title: { en: 'Mission Starter', ur: 'مشن کا آغاز' },
    desc: { en: 'Complete your first guided mission.', ur: 'پہلا رہنمائی والا مشن مکمل کریں۔' },
    earned: (c) => c.missionsDone >= 1,
    progress: (c) => ({ cur: Math.min(c.missionsDone, 1), max: 1 }),
  },
  {
    id: 'mission-master', icon: '🎖️', colors: ['#f59e0b', '#b45309'],
    title: { en: 'Mission Master', ur: 'مشن ماسٹر' },
    desc: { en: 'Complete 3 missions.', ur: '3 مشن مکمل کریں۔' },
    earned: (c) => c.missionsDone >= 3,
    progress: (c) => ({ cur: Math.min(c.missionsDone, 3), max: 3 }),
  },
  {
    id: 'lab-rat', icon: '🧪', colors: ['#2dd4bf', '#0891b2'],
    title: { en: 'Lab Rat', ur: 'لیب کا شوقین' },
    desc: { en: 'Complete 3 virtual labs.', ur: '3 ورچوئل لیبز مکمل کریں۔' },
    earned: (c) => c.labsDone >= 3,
    progress: (c) => ({ cur: Math.min(c.labsDone, 3), max: 3 }),
  },
  {
    id: 'night-owl', icon: '🦉', colors: ['#6366f1', '#312e81'],
    title: { en: 'Night Owl', ur: 'رات کا الو' },
    desc: { en: 'Study at night (9 pm – 5 am) with at least 3 quiz questions answered.', ur: 'کم از کم 3 کوئز سوالات حل کرنے کے بعد رات (9 بجے شام تا 5 بجے صبح) میں مطالعہ کریں۔' },
    earned: (c) => (c.hour >= 21 || c.hour < 5) && c.quizAnswered >= 3,
  },
  {
    id: 'photosynthesis-pro', icon: '🏆', colors: ['#fde047', '#eab308'],
    title: { en: 'Photosynthesis Pro', ur: 'ضیائی تالیف پرو' },
    desc: { en: 'Earn 12 other badges.', ur: 'دیگر 12 بیج حاصل کریں۔' },
    earned: (c) => c.otherBadges >= 12,
    progress: (c) => ({ cur: Math.min(c.otherBadges, 12), max: 12 }),
  },
];

export const BADGE_BY_ID: Record<string, BadgeDef> = Object.fromEntries(BADGES.map((b) => [b.id, b]));
