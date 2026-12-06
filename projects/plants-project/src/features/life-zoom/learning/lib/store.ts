/**
 * Learning-layer UI store (NOT persisted — persistence goes through core store `progress` via recordQuiz).
 * Plain zustand so the canvas-slot label-game pins can read it (React context is not bridged into <Canvas>).
 */
import { create } from 'zustand';
import { getLevel } from '../../core/registry';
import { useLZ } from '../../core/store';
import { getVisibleNodes } from '../../exploration/selectors';
import { useExplore, type ExploreContext } from '../../exploration/state';
import type { Depth, LevelId, NodeId, QuizItem } from '../../core/types';
import { LBL_PREFIX } from './stats';
import { byDepth, getPool, pickSmart, poolForLevel, resolveDepth, shuffle, type DepthFilter } from './pool';

export type Tab = 'quiz' | 'label' | 'board' | 'glossary' | 'progress' | 'badges';
export type QuizMode = 'practice' | 'mixed' | 'exam' | 'retry' | 'smart';

export interface SessionItem { q: QuizItem; perm: number[] }
export interface QuizSession {
  id: number;
  mode: QuizMode;
  levelId: LevelId | 'all';
  items: SessionItem[];
  idx: number;
  /** displayed option index chosen per question (null = not answered) */
  picks: (number | null)[];
  startedAt: number;
  limitSec: number | null;
  finished: boolean;
  finishedAt: number | null;
}

export interface GamePin {
  nodeId: NodeId;
  n: number;
  options: NodeId[]; // node ids; labels resolved at render
  state: 'open' | 'done';
  tries: number;
  firstTry: boolean | null;
  wrong: NodeId[];
}
export interface GameState {
  levelId: LevelId;
  contextKey: string;
  pins: GamePin[];
  selected: NodeId | null;
  score: number;
  streak: number;
  best: number;
  startedAt: number;
  finishedAt: number | null;
  flash: { nodeId: NodeId; ok: boolean; at: number } | null;
}

export interface BoardFilter { level: LevelId | 'all'; kind: 'all' | 'short' | 'long'; band: 'all' | '9-10' | '11-12'; q: string; practiced: 'all' | 'todo' | 'done' }

interface LearnState {
  tab: Tab;
  quizLevel: LevelId | 'all';
  quizDepth: DepthFilter | 'auto';
  session: QuizSession | null;
  game: GameState | null;
  board: BoardFilter;
  glossaryQ: string;
  glossaryCat: string;
  toasts: { id: number; badgeId: string }[];

  setTab: (t: Tab) => void;
  setQuizLevel: (l: LevelId | 'all') => void;
  setQuizDepth: (d: DepthFilter | 'auto') => void;
  startQuiz: (mode: QuizMode, opts?: { levelId?: LevelId | 'all'; items?: QuizItem[] }) => boolean;
  answer: (displayIdx: number) => { quizId: string; correct: boolean } | null;
  setIdx: (i: number) => void;
  finishQuiz: () => { quizId: string; correct: boolean }[];
  closeQuiz: () => void;
  startGame: (levelId: LevelId) => boolean;
  selectPin: (id: NodeId | null) => void;
  choose: (optionId: NodeId) => void;
  endGame: () => void;
  setBoard: (p: Partial<BoardFilter>) => void;
  setGlossaryQ: (q: string) => void;
  setGlossaryCat: (c: string) => void;
  pushToast: (badgeId: string) => void;
  dismissToast: (id: number) => void;
}

let sid = 1;
let tid = 1;
export const EXAM_SEC_PER_Q = 60;
export const MIXED_COUNT = 10;
export const EXAM_COUNT = 20;
const mkItems = (qs: QuizItem[]): SessionItem[] => qs.map((q) => ({ q, perm: shuffle([0, 1, 2, 3]) }));

/** Original option index for the chosen display index of a session item. */
export const chosenOriginal = (it: SessionItem, pick: number | null) => (pick === null ? null : it.perm[pick]!);
export const isRight = (it: SessionItem, pick: number | null) => pick !== null && it.perm[pick] === it.q.correct;
export const examDeadline = (s: QuizSession) => s.mode === 'exam' && s.limitSec !== null ? s.startedAt + s.limitSec * 1000 : null;
export const isExamExpired = (s: QuizSession, now = Date.now()) => {
  const deadline = examDeadline(s);
  return deadline !== null && now >= deadline;
};

/** A label round must keep the same visible specimen as well as the same level. */
export function gameContextKey(levelId: LevelId, context: ExploreContext = useExplore.getState()) {
  return levelId === 'L11' ? `${levelId}:${context.material}` : levelId === 'L12' ? `${levelId}:${context.molecule}`
    : levelId === 'L13' || levelId === 'L14' ? `${levelId}:${context.element}` : levelId;
}

export const useLearn = create<LearnState>()((set, get) => ({
  tab: 'quiz',
  quizLevel: 'all',
  quizDepth: 'auto',
  session: null,
  game: null,
  board: { level: 'all', kind: 'all', band: 'all', q: '', practiced: 'all' },
  glossaryQ: '',
  glossaryCat: 'all',
  toasts: [],

  setTab: (tab) => set({ tab }),
  setQuizLevel: (quizLevel) => set({ quizLevel }),
  setQuizDepth: (quizDepth) => set({ quizDepth }),

  startQuiz: (mode, opts = {}) => {
    const lz = useLZ.getState();
    const st = get();
    const levelId = opts.levelId ?? (mode === 'practice' ? st.quizLevel : 'all');
    const depth = resolveDepth(st.quizDepth, lz.depth as Depth);
    const quiz = lz.progress.quiz;
    let items: QuizItem[];
    if (opts.items) items = shuffle(opts.items);
    else {
      const base = byDepth(poolForLevel(levelId), depth);
      if (mode === 'retry') items = shuffle(base.filter((q) => quiz[q.id] === false));
      else if (mode === 'smart') items = pickSmart(base, quiz, MIXED_COUNT);
      else if (mode === 'mixed') items = shuffle(base).slice(0, MIXED_COUNT);
      else if (mode === 'exam') items = shuffle(base).slice(0, EXAM_COUNT);
      else items = shuffle(base);
    }
    if (!items.length) return false;
    set({
      session: {
        id: sid++, mode, levelId, items: mkItems(items), idx: 0, picks: items.map(() => null),
        startedAt: Date.now(), limitSec: mode === 'exam' ? items.length * EXAM_SEC_PER_Q : null, finished: false, finishedAt: null,
      },
    });
    return true;
  },

  answer: (displayIdx) => {
    const s = get().session;
    if (!s || s.finished || isExamExpired(s)) return null;
    const it = s.items[s.idx];
    if (!it || !Number.isInteger(displayIdx) || displayIdx < 0 || displayIdx >= it.perm.length) return null;
    if (s.mode !== 'exam' && s.picks[s.idx] !== null) return null; // practice: first answer counts
    const picks = [...s.picks];
    picks[s.idx] = displayIdx;
    set({ session: { ...s, picks } });
    if (s.mode === 'exam') return null; // exam results are recorded on submit
    const correct = isRight(it, displayIdx);
    useLZ.getState().recordQuiz(it.q.id, correct);
    return { quizId: it.q.id, correct };
  },

  setIdx: (i) => set((st) => (st.session ? { session: { ...st.session, idx: Math.max(0, Math.min(i, st.session.items.length - 1)) } } : st)),

  finishQuiz: () => {
    const s = get().session;
    if (!s || s.finished) return [];
    const recorded: { quizId: string; correct: boolean }[] = [];
    if (s.mode === 'exam') {
      s.items.forEach((it, i) => {
        const p = s.picks[i] ?? null;
        if (p === null) return; // skipped questions are not recorded as mistakes
        const correct = isRight(it, p);
        useLZ.getState().recordQuiz(it.q.id, correct);
        recorded.push({ quizId: it.q.id, correct });
      });
    }
    set({ session: { ...s, finished: true, finishedAt: Math.min(Date.now(), examDeadline(s) ?? Infinity) } });
    return recorded;
  },

  closeQuiz: () => set({ session: null }),

  startGame: (levelId) => {
    const level = getLevel(levelId);
    if (!level) return false;
    const active = new Set(getVisibleNodes(levelId).map((node) => node.id));
    const targets = level.labelTargets.filter((id) => active.has(id));
    if (targets.length < 2) return false;
    const labelOf = (id: NodeId) => level.nodes.find((n) => n.id === id)?.label.en ?? id;
    const order = shuffle(targets);
    const pins: GamePin[] = order.map((nodeId, i) => {
      const names = new Set([labelOf(nodeId)]);
      const pickFrom = (ids: NodeId[]) => shuffle(ids).filter((id) => { const l = labelOf(id); if (id === nodeId || names.has(l)) return false; names.add(l); return true; });
      const fromTargets = pickFrom(targets);
      const fromOthers = pickFrom(level.nodes.map((n) => n.id).filter((id) => !targets.includes(id)));
      const distractors = [...fromTargets, ...fromOthers].slice(0, 3);
      return { nodeId, n: i + 1, options: shuffle([nodeId, ...distractors]), state: 'open', tries: 0, firstTry: null, wrong: [] };
    });
    set({ game: { levelId, contextKey: gameContextKey(levelId), pins, selected: null, score: 0, streak: 0, best: 0, startedAt: Date.now(), finishedAt: null, flash: null } });
    return true;
  },

  selectPin: (id) => set((st) => (st.game && !st.game.finishedAt && (id === null || st.game.pins.some((p) => p.nodeId === id && p.state === 'open'))
    ? { game: { ...st.game, selected: id } } : st)),

  choose: (optionId) => {
    const g = get().game;
    if (!g || !g.selected || g.finishedAt || useLZ.getState().currentLevel !== g.levelId || gameContextKey(g.levelId) !== g.contextKey) return;
    const pin = g.pins.find((p) => p.nodeId === g.selected);
    if (!pin || pin.state === 'done' || pin.wrong.includes(optionId) || !pin.options.includes(optionId)) return;
    const ok = optionId === pin.nodeId;
    const first = pin.tries === 0;
    let { score, streak, best } = g;
    const pins = g.pins.map((p) => {
      if (p !== pin) return p;
      if (ok) return { ...p, state: 'done' as const, tries: p.tries + 1, firstTry: first };
      return { ...p, tries: p.tries + 1, wrong: [...p.wrong, optionId] };
    });
    if (ok) {
      score += first ? 10 + Math.min(streak, 5) * 2 : 4;
      streak = first ? streak + 1 : 0;
      best = Math.max(best, streak);
      useLZ.getState().recordQuiz(LBL_PREFIX + pin.nodeId, first);
    } else {
      streak = 0;
      if (first) useLZ.getState().recordQuiz(LBL_PREFIX + pin.nodeId, false);
    }
    const done = pins.every((p) => p.state === 'done');
    set({
      game: {
        ...g, pins, score, streak, best, selected: ok ? null : g.selected,
        finishedAt: done ? Date.now() : null, flash: { nodeId: pin.nodeId, ok, at: Date.now() },
      },
    });
  },

  endGame: () => set({ game: null }),
  setBoard: (p) => set((st) => ({ board: { ...st.board, ...p } })),
  setGlossaryQ: (glossaryQ) => set({ glossaryQ }),
  setGlossaryCat: (glossaryCat) => set({ glossaryCat }),
  pushToast: (badgeId) => set((st) => ({ toasts: [...st.toasts, { id: tid++, badgeId }].slice(-4) })),
  dismissToast: (id) => set((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) })),
}));

export { getPool };
