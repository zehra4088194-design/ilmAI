/** FROZEN CONTRACT — do not edit (Session 11 only). Request changes via REPORT.md → "Contract requests". */
import type { ComponentType } from 'react';
import type { LevelId } from './ids';

export type { LevelId };
export type Bi = { en: string; ur: string };
export type Lang = 'en' | 'ur';
/** basic = Class 9–10 (SNC/Punjab board), advanced = Class 11–12 */
export type Depth = 'basic' | 'advanced';
export type QualityTier = 'low' | 'medium' | 'high';
export type NodeId = string;
export type Vec3 = [number, number, number];
export type NodeKind = 'organism' | 'environment' | 'structure' | 'molecule' | 'process' | 'signal';

export interface InfoCard {
  summary: Bi;
  /** One line: "what does it DO in photosynthesis?" */
  role: Bi;
  /** 3–6 short facts, textbook-accurate */
  facts: Bi[];
  /** Plain unicode chemistry, e.g. "6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂" */
  formula?: string;
  /** e.g. "≈ 10 µm" */
  sizeLabel?: string;
  boardTags?: string[];
  /** Class 11–12 layer, shown when depth === 'advanced' */
  advanced?: { summary: Bi; facts: Bi[]; formula?: string };
}

export interface NodeDef {
  id: NodeId;
  label: Bi;
  kind: NodeKind;
  card: InfoCard;
  /** World position of the node's centre inside its level scene (used by camera, pins, missions, label game) */
  position: Vec3;
  focusDistance?: number;
  /** Double-tap / "Zoom in" target */
  zoomTo?: LevelId;
}

export interface QuizItem {
  id: string; // `${levelId}-q${n}`
  levelId: LevelId;
  question: Bi;
  options: [Bi, Bi, Bi, Bi];
  correct: 0 | 1 | 2 | 3;
  explanation: Bi;
  depth: Depth;
  /** true = phrased like a board-exam MCQ */
  boardStyle?: boolean;
  nodeId?: NodeId;
}

/** Pure data part of a level (lives in levels/Lxx-slug/data.ts — NO React/three imports there). */
export interface LevelMeta {
  id: LevelId;
  order: number;
  title: Bi;
  tagline: Bi;
  /** log10 of the real-world width (metres) visible in this scene. Drives zoom direction + scale ruler. */
  scaleLog10m: number;
  scaleLabel: string;
  theme: { sky: string; fog?: string; accent: string };
  /** ≥6 node ids used by the "label the diagram" game */
  labelTargets: NodeId[];
}

export interface SceneProps {
  quality: QualityTier;
}

export interface LevelDefinition extends LevelMeta {
  Scene: ComponentType<SceneProps>;
  nodes: NodeDef[];
  quiz: QuizItem[];
}

/* ---------- UI panel plug-ins ---------- */
export type PanelSlot = 'toolbar' | 'left' | 'right' | 'bottom' | 'overlay' | 'canvas';
export interface PanelDef {
  id: string;
  slot: PanelSlot;
  order: number;
  /** slot 'canvas' renders INSIDE the R3F <Canvas> (use zustand store only — React context is not bridged). */
  Component: ComponentType;
}

/* ---------- Missions ---------- */
export interface MissionStep {
  id: string;
  levelId: LevelId;
  /** tracer starts here (optional) */
  from?: NodeId;
  /** tracer ends here; camera focuses here */
  to: NodeId;
  narration: Bi;
  durationMs: number;
  highlight?: NodeId[];
}
export interface MissionDef {
  id: string;
  title: Bi;
  summary: Bi;
  icon: string; // emoji
  depth: Depth;
  steps: MissionStep[];
}

/* ---------- Simulation ---------- */
export type PlantType = 'c3' | 'c4' | 'cam';
export interface SimInputs {
  lightPct: number; // 0–100 (of full sunlight)
  co2Ppm: number; // 100–1500
  tempC: number; // 5–50
  waterPct: number; // 0–100 soil water availability
  hourOfDay: number; // 0–24
  wavelengthNm: number | null; // null = white light
  plantType: PlantType;
  autoDayNight: boolean;
}
export type LimitingFactor = 'light' | 'co2' | 'temperature' | 'water' | 'none';
export interface SimOutputs {
  grossRate: number; // µmol CO₂ m⁻² s⁻¹
  netRate: number;
  photorespirationFrac: number; // 0–1 of gross
  stomatalOpenness: number; // 0–1
  limiting: LimitingFactor;
  o2Evolution: number; // 0–1 relative
  lightReactionActivity: number; // 0–1 (ATP/NADPH supply)
  calvinTurnover: number; // 0–1
  isNight: boolean;
}

/* ---------- Progress & host integration ---------- */
export interface ProgressSnapshot {
  visitedLevels: LevelId[];
  visitedNodes: NodeId[];
  quiz: Record<string, boolean>;
  badges: string[];
  missionsDone: string[];
  labsDone: string[];
}
export type AnalyticsEvent =
  | { t: 'level_enter'; levelId: LevelId }
  | { t: 'node_focus'; nodeId: NodeId }
  | { t: 'node_zoom'; nodeId: NodeId }
  | { t: 'mission_start' | 'mission_done'; missionId: string }
  | { t: 'quiz_answer'; quizId: string; correct: boolean }
  | { t: 'lab_done'; labId: string }
  | { t: 'badge'; badgeId: string };

/** Implemented by the host app (ilmai.study). Every member is optional so the module also runs standalone. */
export interface IlmAiHost {
  user?: { id: string; tier: 'free' | 'pro' | 'elite' } | null;
  notesUrlFor?: (nodeId: NodeId, lang: Lang) => string | null;
  askTutor?: (args: { nodeId: NodeId | null; levelId: LevelId; question: string; lang: Lang; depth: Depth }) => Promise<string>;
  loadProgress?: () => Promise<ProgressSnapshot | null>;
  saveProgress?: (s: ProgressSnapshot) => Promise<void>;
  onEvent?: (e: AnalyticsEvent) => void;
}
