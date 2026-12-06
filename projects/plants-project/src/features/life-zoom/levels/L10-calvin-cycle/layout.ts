/** PURE layout constants (C3 "home" layout; C4 / CAM move & shrink this whole group). Units ≈ arbitrary scene units. */
import type { Vec3 } from '../../core/types';

export const RING = { cx: 1, cy: 0.4, R: 2.6 } as const;
export const PHASE_COLOR = { fixation: '#a78bfa', reduction: '#34d399', regeneration: '#38bdf8' } as const;

const rad = (d: number) => (d * Math.PI) / 180;
export const onRing = (deg: number, r: number = RING.R): Vec3 => [RING.cx + Math.cos(rad(deg)) * r, RING.cy + Math.sin(rad(deg)) * r, 0];

/** angles (counter-clockwise, degrees) of the cycle's stations */
export const ANG = { rubp: 30, rubisco: 90, pga: 150, atp: 177, bpg: 205, nadph: 237, g3p: 270, regen: 335 } as const;

export const POS = {
  rubisco: [1, 3.6, 0] as Vec3,
  /** where CO₂ docks on the RuBisCO surface */
  site: [0.25, 3.15, 0.35] as Vec3,
  co2Inlet: [-3.4, 5.0, 0.2] as Vec3,
  c6: [1, 2.2, 0] as Vec3,
  rubp: [4.5, 2.15, 0] as Vec3,
  pga: [-2.05, 2.1, 0] as Vec3,
  bpg: [-2.3, -1.15, 0] as Vec3,
  g3p: [1, -3.15, 0] as Vec3,
  atpUse: onRing(ANG.atp, 1.95),
  nadphUse: onRing(ANG.nadph, 2.0),
  regen: onRing(ANG.regen, 2.45),
  glucose: [1, -4.35, 0] as Vec3,
  starch: [-2.5, -3.9, 0] as Vec3,
  tpt: [4.6, -4.35, 0] as Vec3,
  sucrose: [4.6, -5.4, 0] as Vec3,
  thylakoid: [-6.3, 0.4, 0] as Vec3,
  peroxisome: [7.0, 3.7, -0.6] as Vec3,
  mito: [8.4, 0.7, -0.6] as Vec3,
} as const;

/** slot offsets inside a pool (relative to the pool origin) */
export function grid(n: number, cols: number, dx: number, dy: number): Vec3[] {
  const rows = Math.ceil(n / cols);
  return Array.from({ length: n }, (_, k) => {
    const c = k % cols, r = Math.floor(k / cols);
    const inRow = r === rows - 1 ? n - r * cols : cols;
    return [(c - (inRow - 1) / 2) * dx, ((rows - 1) / 2 - r) * dy, 0] as Vec3;
  });
}

/** Layout transform of the whole "chloroplast" group per plant type (pivot = ring centre). */
export const MODE_XFORM = {
  c3: { x: 0, y: 0, s: 1 },
  c4: { x: 4.4, y: -0.2, s: 0.62 },
  cam: { x: 5.0, y: -0.2, s: 0.55 },
} as const;

/** local chloroplast coordinates → world coordinates for a plant type (same maths the scene group applies) */
export function toWorld(mode: keyof typeof MODE_XFORM, p: Vec3): Vec3 {
  const t = MODE_XFORM[mode];
  return [t.x + (1 - t.s) * RING.cx + t.s * p[0], t.y + (1 - t.s) * RING.cy + t.s * p[1], t.s * p[2]];
}
