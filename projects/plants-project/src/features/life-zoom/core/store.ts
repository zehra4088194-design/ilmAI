/** FROZEN CONTRACT (shape + action names). Zustand store shared by every module. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { START_LEVEL } from './ids';
import { getLevel, getNode } from './registry';
import { contextForNode } from '../exploration/routes';
import { useExplore } from '../exploration/state';
import type { Depth, Lang, LevelId, NodeId, ProgressSnapshot, QualityTier, SimInputs } from './types';
import { guardedStorage } from './persistence';
import { asRecord, normalizeProgress, sanitizeSimPatch } from './stateValidation';

export type ZoomDirection = 'in' | 'out' | 'jump' | null;

export const DEFAULT_SIM: SimInputs = {
  lightPct: 70, co2Ppm: 420, tempC: 25, waterPct: 80, hourOfDay: 12,
  wavelengthNm: null, plantType: 'c3', autoDayNight: false,
};
export const EMPTY_PROGRESS: ProgressSnapshot = {
  visitedLevels: [], visitedNodes: [], quiz: {}, badges: [], missionsDone: [], labsDone: [],
};
// Internal lifecycle marker: a pending host load must not resurrect progress after an explicit Reset.
let progressResetGeneration = 0;
export const getProgressResetGeneration = () => progressResetGeneration;

const uniq = <T,>(a: T[], v: T) => (a.includes(v) ? a : [...a, v]);

function dirFor(from: LevelId, to: LevelId): ZoomDirection {
  const a = getLevel(from), b = getLevel(to);
  if (!a || !b) return 'jump';
  return b.scaleLog10m < a.scaleLog10m ? 'in' : b.scaleLog10m > a.scaleLog10m ? 'out' : 'jump';
}

export interface LZState {
  lang: Lang;
  depth: Depth;
  quality: QualityTier;
  reducedMotion: boolean;
  currentLevel: LevelId;
  /** previous levels, oldest first (breadcrumb = [...history, currentLevel]) */
  history: LevelId[];
  focusedNode: NodeId | null;
  hoveredNode: NodeId | null;
  direction: ZoomDirection;
  transitionKey: number;
  sim: SimInputs;
  mission: { id: string; step: number; playing: boolean } | null;
  /** id of the open overlay modal ('quiz' | 'labs' | 'tutor' | ...), owned by the module that opens it */
  openModal: string | null;
  progress: ProgressSnapshot;

  setLang: (l: Lang) => void;
  setDepth: (d: Depth) => void;
  setQuality: (q: QualityTier) => void;
  setReducedMotion: (b: boolean) => void;
  goToLevel: (id: LevelId) => void;
  zoomIntoNode: (id: NodeId) => void;
  back: () => void;
  jumpToCrumb: (index: number) => void;
  focusNode: (id: NodeId | null) => void;
  hoverNode: (id: NodeId | null) => void;
  setSim: (p: Partial<SimInputs>) => void;
  startMission: (id: string) => void;
  setMissionStep: (n: number) => void;
  setMissionPlaying: (b: boolean) => void;
  stopMission: () => void;
  setOpenModal: (m: string | null) => void;
  recordQuiz: (quizId: string, correct: boolean) => void;
  awardBadge: (id: string) => void;
  completeMission: (id: string) => void;
  completeLab: (id: string) => void;
  applyProgress: (p: ProgressSnapshot) => void;
  resetProgress: () => void;
}

export const useLZ = create<LZState>()(
  persist(
    (set, get) => ({
      lang: 'en', depth: 'basic', quality: 'medium', reducedMotion: false,
      currentLevel: START_LEVEL, history: [], focusedNode: null, hoveredNode: null,
      direction: null, transitionKey: 0, sim: DEFAULT_SIM, mission: null, openModal: null,
      progress: normalizeProgress(EMPTY_PROGRESS),

      setLang: (lang) => set({ lang }),
      setDepth: (depth) => set({ depth }),
      setQuality: (quality) => set({ quality }),
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),

      goToLevel: (id) => {
        const s = get();
        if (s.currentLevel === id || !getLevel(id)) return;
        useExplore.getState().pushContext();
        set({
          history: [...s.history, s.currentLevel], currentLevel: id, focusedNode: null, hoveredNode: null,
          direction: dirFor(s.currentLevel, id), transitionKey: s.transitionKey + 1,
          progress: { ...s.progress, visitedLevels: uniq(s.progress.visitedLevels, id) },
        });
      },
      zoomIntoNode: (id) => {
        const n = getNode(id);
        if (n?.zoomTo) {
          get().goToLevel(n.zoomTo);
          useExplore.getState().setContext(contextForNode(n));
        }
      },
      back: () => {
        const s = get();
        const prev = s.history[s.history.length - 1];
        if (!prev) return;
        useExplore.getState().restoreContext(s.history.length - 1);
        set({
          history: s.history.slice(0, -1), currentLevel: prev, focusedNode: null, hoveredNode: null,
          direction: dirFor(s.currentLevel, prev), transitionKey: s.transitionKey + 1,
        });
      },
      jumpToCrumb: (index) => {
        const s = get();
        const crumbs = [...s.history, s.currentLevel];
        const target = crumbs[index];
        if (!target || index === crumbs.length - 1) return;
        useExplore.getState().restoreContext(index);
        set({
          history: crumbs.slice(0, index), currentLevel: target, focusedNode: null, hoveredNode: null,
          direction: dirFor(s.currentLevel, target), transitionKey: s.transitionKey + 1,
        });
      },
      focusNode: (id) => set((s) => {
        if (id && (!getNode(id) || id.split('.')[0] !== s.currentLevel)) return s;
        if (s.focusedNode === id) return s;
        const visited = id ? uniq(s.progress.visitedNodes, id) : s.progress.visitedNodes;
        return { focusedNode: id, progress: visited === s.progress.visitedNodes ? s.progress : { ...s.progress, visitedNodes: visited } };
      }),
      hoverNode: (hoveredNode) => set((s) => s.hoveredNode === hoveredNode ? s : { hoveredNode }),
      setSim: (p) => set((s) => { const sim = sanitizeSimPatch(s.sim, p); return sim === s.sim ? s : { sim }; }),

      startMission: (id) => set({ mission: { id, step: 0, playing: true } }),
      setMissionStep: (step) => set((s) => (s.mission ? { mission: { ...s.mission, step } } : s)),
      setMissionPlaying: (playing) => set((s) => (s.mission ? { mission: { ...s.mission, playing } } : s)),
      stopMission: () => set({ mission: null }),
      setOpenModal: (openModal) => set({ openModal }),

      recordQuiz: (quizId, correct) => set((s) => s.progress.quiz[quizId] === correct ? s : ({ progress: { ...s.progress, quiz: { ...s.progress.quiz, [quizId]: correct } } })),
      awardBadge: (id) => set((s) => s.progress.badges.includes(id) ? s : ({ progress: { ...s.progress, badges: [...s.progress.badges, id] } })),
      completeMission: (id) => set((s) => s.progress.missionsDone.includes(id) ? s : ({ progress: { ...s.progress, missionsDone: [...s.progress.missionsDone, id] } })),
      completeLab: (id) => set((s) => s.progress.labsDone.includes(id) ? s : ({ progress: { ...s.progress, labsDone: [...s.progress.labsDone, id] } })),
      applyProgress: (progress) => set((s) => ({ progress: normalizeProgress(progress, s.currentLevel) })),
      resetProgress: () => {
        progressResetGeneration++;
        set((s) => ({ progress: normalizeProgress(EMPTY_PROGRESS, s.currentLevel) }));
      },
    }),
    {
      name: 'lifezoom:v1',
      version: 1,
      skipHydration: true,
      storage: guardedStorage<Pick<LZState, 'lang' | 'depth' | 'quality' | 'progress'>>((a, b) => !!a && !!b && a.lang === b.lang && a.depth === b.depth && a.quality === b.quality && a.progress === b.progress),
      partialize: (s) => ({ lang: s.lang, depth: s.depth, quality: s.quality, progress: s.progress }),
      merge: (persisted, current) => {
        const p = asRecord(persisted);
        return {
          ...current,
          lang: p.lang === 'en' || p.lang === 'ur' ? p.lang : current.lang,
          depth: p.depth === 'basic' || p.depth === 'advanced' ? p.depth : current.depth,
          quality: p.quality === 'low' || p.quality === 'medium' || p.quality === 'high' ? p.quality : current.quality,
          progress: p.progress ? normalizeProgress(p.progress) : current.progress,
        };
      },
    },
  ),
);
