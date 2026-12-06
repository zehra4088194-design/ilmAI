import type { LevelDefinition } from '../../core/types';
import { meta, nodes, quiz } from './data';
import { lazyScene } from '../lazyScene';
const Scene = lazyScene('L12', () => import('./scene').then(m => ({ default: m.Scene })));
export const level: LevelDefinition = { ...meta, nodes, quiz, Scene };
