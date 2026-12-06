'use client';
/**
 * Engine-local (non-contract) UI/runtime state. Lives in engine/ so the frozen core store is untouched.
 * Level sessions must NOT rely on this file (it is not part of the kit contract).
 */
import { create } from 'zustand';
import type { LevelId, NodeId, QualityTier } from '../core/types';

export type QualityMode = 'auto' | 'manual';
export interface ZoomHint { kind: 'in' | 'out'; value: number; nodeId?: NodeId }
export interface DebugStats { fps: number; calls: number; triangles: number; geometries: number; textures: number; dpr: number }

export interface EngineState {
  qualityMode: QualityMode;
  detected: QualityTier;
  dpr: number;
  drawerOpen: boolean;
  /** keyboard cursor (Tab cycling) — drawn as a ring in 3D */
  kbNode: NodeId | null;
  zoomHint: ZoomHint | null;
  transitioning: boolean;
  /** Committed scene, distinct from a requested destination while its chunk is loading. */
  renderedLevel: LevelId | null;
  titleLevel: LevelId | null;
  webgl: 'ok' | 'lost';
  levelError: { levelId: LevelId; message: string } | null;
  /** bump to remount the current scene (retry after an error) */
  sceneEpoch: number;
  /** bump to remount the whole <Canvas> (after context loss) */
  canvasEpoch: number;
  debug: DebugStats;
}

export const useEngine = create<EngineState>()(() => ({
  qualityMode: 'auto',
  detected: 'medium',
  dpr: 1,
  drawerOpen: false,
  kbNode: null,
  zoomHint: null,
  transitioning: false,
  renderedLevel: null,
  titleLevel: null,
  webgl: 'ok',
  levelError: null,
  sceneEpoch: 0,
  canvasEpoch: 0,
  debug: { fps: 0, calls: 0, triangles: 0, geometries: 0, textures: 0, dpr: 1 },
}));
