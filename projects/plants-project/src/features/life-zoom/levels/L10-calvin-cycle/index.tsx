import type { LevelDefinition } from '../../core/types';
import { meta, nodes, quiz } from './data';
import { lazyScene } from '../lazyScene';

/** Level 10 — Calvin–Benson cycle, photorespiration, C4 & CAM (owner: Session 6). */
/** Scene is code-split (Session 11): its chunk loads on first visit / idle prefetch. */
const Scene = lazyScene('L10', () => import('./scene').then((m) => ({ default: m.Scene })));
export const level: LevelDefinition = { ...meta, nodes, quiz, Scene };
