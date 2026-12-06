import type { LevelDefinition } from '../../core/types';
import { meta, nodes, quiz } from './data';
import { lazyScene } from '../lazyScene';

/** Owner: Session 5 (see docs/OWNERSHIP.md). Must keep exporting `level`. */
/** Scene is code-split (Session 11): its chunk loads on first visit / idle prefetch. */
const Scene = lazyScene('L08', () => import('./scene').then((m) => ({ default: m.Scene })));
export const level: LevelDefinition = { ...meta, nodes, quiz, Scene };
