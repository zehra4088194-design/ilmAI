/**
 * L08 — shared layout constants (PURE NUMBERS, no React/three). Imported by data.ts, sim.ts and the scene.
 * Scale of the drawing: 1 unit ≈ 6 nm  →  bilayer 1.24 u ≈ 7.5 nm, PSII dimer ≈ 3.4 u ≈ 20 nm,
 * ATP-synthase c-ring ≈ 1 u ≈ 6 nm. Complexes are packed closer together than in a real membrane (schematic).
 * Orientation is FIXED for the whole level:  +y = LUMEN (acidic, pH ≈ 4–5)   −y = STROMA (pH ≈ 8).
 */
import type { Vec3 } from '../../core/types';

export const MEM_TOP = 0.62;
export const MEM_BOT = -0.62;

export const POS = {
  lhcii1: [-8.3, 0, 0.1] as Vec3,
  lhcii2: [-6.4, 0, -2.0] as Vec3,
  lhcii3: [-2.3, 0, -2.2] as Vec3,
  psiiA: [-6.15, 0, 0] as Vec3,
  psiiB: [-4.45, 0, 0] as Vec3,
  b6fA: [-0.6, 0, 0] as Vec3,
  b6fB: [0.4, 0, 0] as Vec3,
  psi: [3.3, 0, 0] as Vec3,
  lhci: [5.2, 0, 0.1] as Vec3,
  fnr: [5.95, -2.0, 0.55] as Vec3,
  atpRing: [7.9, 0, 0] as Vec3,
} as const;

/** Elliptical lipid-free footprints in the XZ plane: [cx, cz, rx, rz] */
export const FOOTPRINTS: [number, number, number, number][] = [
  [-8.3, 0.1, 0.85, 0.85],
  [-6.4, -2.0, 0.85, 0.85],
  [-2.3, -2.2, 0.85, 0.85],
  [-6.15, 0, 0.95, 1.15],
  [-4.45, 0, 0.95, 1.15],
  [-0.6, 0, 0.62, 0.78],
  [0.4, 0, 0.62, 0.78],
  [3.3, 0, 1.6, 1.3],
  [5.2, 0.1, 0.8, 1.2],
  [7.9, 0, 0.8, 0.8],
  [8.75, 0, 0.5, 0.55],
];

/** World-space positions of the tracked electron's stations (shared by sim + data node positions). */
export const ST = {
  oec: [-4.45, 1.55, 0.1] as Vec3,
  p680: [-4.45, 0.4, 0.0] as Vec3,
  pheo: [-4.45, 0.0, 0.4] as Vec3,
  qa: [-4.45, -0.4, 0.45] as Vec3,
  qb: [-3.9, -0.45, 0.7] as Vec3,
  qo: [-1.2, 0.15, 0.6] as Vec3,
  cytf: [-0.6, 1.0, 0.25] as Vec3,
  pcB6f: [-0.5, 1.7, 0.4] as Vec3,
  pcPsi: [2.9, 1.5, 0.4] as Vec3,
  p700: [3.1, 0.4, 0.05] as Vec3,
  a0: [3.1, 0.0, 0.3] as Vec3,
  a1: [3.1, -0.3, 0.3] as Vec3,
  fes: [3.3, -0.85, 0.3] as Vec3,
  fdPsi: [3.7, -1.5, 0.45] as Vec3,
  fdFnr: [5.45, -1.95, 0.55] as Vec3,
  nadph: [5.95, -2.6, 0.55] as Vec3,
  pqIdleA: [-3.9, -0.3, 0.8] as Vec3,
  pqQi: [-0.95, -0.3, 0.6] as Vec3,
} as const;
