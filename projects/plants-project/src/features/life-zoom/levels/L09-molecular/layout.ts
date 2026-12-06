/**
 * L09 layout (PURE NUMBERS). Orientation matches L08: +y = LUMEN side (water splitting), −y = STROMA side.
 * Molecule drawing scale: 1 Å = 0.4 units (1 nm = 4 u). Real bond lengths/angles are kept; the DISTANCES between
 * cofactors are compressed (≈ 2×) so that the whole story fits on one screen.
 * Design coordinates are shifted by OFFSET so the scene is centred on the origin.
 */
import type { Vec3 } from '../../core/types';

export const K = 0.4; // units per Å
export const OFFSET: Vec3 = [3.0, -0.4, 0];
export const w = (x: number, y: number, z = 0): Vec3 => [x + OFFSET[0], y + OFFSET[1], z + OFFSET[2]];

export const P = {
  hero: w(-12, 2.2, 0),
  ant: [w(-8.4, 3.5, -0.8), w(-5.9, 1.0, 0.6), w(-4.0, 3.5, -0.6), w(-3.0, -0.6, 0.5)] as Vec3[],
  p680A: w(-0.4, 2.2, -0.7),
  p680B: w(0.4, 1.9, 0.7),
  pheo: w(1.6, -1.6, 0.8),
  qa: w(1.4, -4.6, 0.7),
  yz: w(0, 4.9, 0),
  oec: w(0, 7.6, 0),
  p700A: w(7.6, 2.2, -0.7),
  p700B: w(8.4, 1.9, 0.7),
  a0: w(9.4, -1.1, 0.7),
  a1: w(9.4, -3.3, 0.5),
  fes: w(9.2, -5.1, 0.3),
  fd: w(10.8, -6.2, 0.3),
  flavin: w(6.3, -7.6, 0),
  nadp: w(2.8, -7.6, 0.5),
  caro: w(-9.2, -0.2, 1.4),
  relay: {
    pq: w(3.8, -6.2, -0.5),
    b6f: w(5.9, -1.6, -1.0),
    pc: w(6.2, 5.6, -0.4),
  },
  bulkWater: [w(-2.6, 9.2, 0.4), w(2.4, 9.5, -0.4)] as Vec3[],
  kokRing: w(-4.6, 7.4, 0),
  spectrum: w(-6.0, -6.6, 0),
};
