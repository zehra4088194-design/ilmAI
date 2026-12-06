import { BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Matrix4, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { QualityTier } from '../../core/types';
import { EL_COLOR, EL_RADIUS, MOLS, type MolId } from './molecules';

/** Quality → tessellation + particle multiplier (shared by all parts). */
export const SEG = { low: { w: 7, h: 5, r: 5, pm: 0.4 }, medium: { w: 10, h: 7, r: 6, pm: 0.7 }, high: { w: 16, h: 11, r: 8, pm: 1 } } as const;

interface Part { geo: BufferGeometry; m: Matrix4; c: Color }

/** Merge many small geometries into ONE vertex-coloured geometry (1 draw call per molecule). */
export function mergeColoured(parts: Part[]): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const p of parts) {
    const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()) as BufferGeometry;
    g.applyMatrix4(p.m);
    const pa = g.getAttribute('position'), na = g.getAttribute('normal');
    for (let i = 0; i < pa.count; i++) {
      pos.push(pa.getX(i), pa.getY(i), pa.getZ(i));
      nor.push(na.getX(i), na.getY(i), na.getZ(i));
      col.push(p.c.r, p.c.g, p.c.b);
    }
    g.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const cache = new Map<string, BufferGeometry>();
const UP = new Vector3(0, 1, 0);

/** Cached CPU shapes may be reused; buffers from a replaced graphics tier need not stay on the GPU. */
export function disposeMoleculeTier(quality: QualityTier) {
  for (const [key, geometry] of cache) if (key.endsWith(`:${quality}`)) geometry.dispose();
}

export function moleculeGeometry(id: MolId, q: QualityTier): BufferGeometry {
  const key = `${id}:${q}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const mol = MOLS[id];
  const s = SEG[q];
  // centre on the bounding-box centre so molecules sit on their pool origin
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const a of mol.atoms) a.p.forEach((v, k) => { min[k] = Math.min(min[k]!, v); max[k] = Math.max(max[k]!, v); });
  const cen = new Vector3((min[0]! + max[0]!) / 2, (min[1]! + max[1]!) / 2, (min[2]! + max[2]!) / 2);
  const parts: Part[] = [];
  const sphere = new SphereGeometry(1, s.w, s.h);
  const stick = new CylinderGeometry(1, 1, 1, s.r, 1, false);
  const tmpQ = new Quaternion();
  const white = new Color('#cbd5e1');
  const grey = new Color('#94a3b8');
  mol.atoms.forEach((a) => {
    const r = EL_RADIUS[a.el];
    const m = new Matrix4().compose(new Vector3(a.p[0] - cen.x, a.p[1] - cen.y, a.p[2] - cen.z), new Quaternion(), new Vector3(r, r, r));
    parts.push({ geo: sphere, m, c: new Color(EL_COLOR[a.el]) });
  });
  mol.bonds.forEach(([i, j, order]) => {
    const A = mol.atoms[i]!, Bt = mol.atoms[j]!;
    const a = new Vector3(...A.p).sub(cen), b = new Vector3(...Bt.p).sub(cen);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.normalize();
    tmpQ.setFromUnitVectors(UP, dir);
    // perpendicular offset (in the XY plane) for double bonds
    const perp = new Vector3(-dir.y, dir.x, 0).normalize();
    const offs = order === 2 ? [-0.022, 0.022] : [0];
    for (const o of offs) {
      const mid = a.clone().add(b).multiplyScalar(0.5).addScaledVector(perp, o);
      const rad = order === 2 ? 0.014 : 0.022;
      parts.push({ geo: stick, m: new Matrix4().compose(mid, tmpQ.clone(), new Vector3(rad, len, rad)), c: order === 2 ? grey : white });
    }
  });
  const geo = mergeColoured(parts);
  sphere.dispose();
  stick.dispose();
  cache.set(key, geo);
  return geo;
}

let mat: MeshStandardMaterial | null = null;
/** Shared material for every ball-and-stick molecule. */
export function moleculeMaterial(): MeshStandardMaterial {
  if (!mat) mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.05, emissive: '#ffffff', emissiveIntensity: 0.06 });
  return mat;
}
