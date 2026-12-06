'use client';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, CylinderGeometry, Object3D, Quaternion, SphereGeometry, Vector3, type InstancedMesh } from 'three';
import type { El, Mol } from '../chem';
import { noRay } from './util';

export const EL_COLOR: Record<El, string> = {
  C: '#a8b3c4', N: '#4f8cf7', O: '#fb5a6e', H: '#f1f5f9', Mg: '#84cc16', Mn: '#a855f7', Ca: '#d9f99d', Fe: '#c2410c', S: '#facc15', P: '#fb923c',
};
export const EL_R: Record<El, number> = { C: 0.12, N: 0.125, O: 0.13, H: 0.075, Mg: 0.2, Mn: 0.17, Ca: 0.2, Fe: 0.16, S: 0.15, P: 0.15 };

const SPH = new SphereGeometry(1, 12, 9);
const CYL = new CylinderGeometry(1, 1, 1, 6, 1, true);

/** Static ball-and-stick molecule: ONE instanced mesh of atoms + ONE of bonds (double bonds = two sticks). */
export function Molecule({ mol, radius = 1, stick = 0.032, color }: { mol: Mol; radius?: number; stick?: number; color?: string }) {
  const atoms = useRef<InstancedMesh>(null);
  const bonds = useRef<InstancedMesh>(null);
  const nSticks = useMemo(() => mol.bonds.reduce((s, b) => s + b[2], 0), [mol]);
  useLayoutEffect(() => {
    const a = atoms.current, bd = bonds.current;
    if (!a || !bd) return;
    const o = new Object3D();
    const c = new Color();
    mol.atoms.forEach((at, i) => {
      o.position.set(...at.p);
      o.quaternion.identity();
      o.scale.setScalar(EL_R[at.el] * radius);
      o.updateMatrix();
      a.setMatrixAt(i, o.matrix);
      a.setColorAt(i, c.set(color && at.el === 'C' ? color : EL_COLOR[at.el]));
    });
    a.instanceMatrix.needsUpdate = true;
    if (a.instanceColor) a.instanceColor.needsUpdate = true;
    const up = new Vector3(0, 1, 0), d = new Vector3(), mid = new Vector3(), perp = new Vector3(), q = new Quaternion();
    let n = 0;
    for (const [i, j, ord] of mol.bonds) {
      const p = mol.atoms[i]!.p, r = mol.atoms[j]!.p;
      d.set(r[0] - p[0], r[1] - p[1], r[2] - p[2]);
      const len = d.length();
      d.normalize();
      q.setFromUnitVectors(up, d);
      perp.crossVectors(d, new Vector3(0, 0, 1));
      if (perp.lengthSq() < 1e-4) perp.set(1, 0, 0);
      perp.normalize().multiplyScalar(0.045);
      for (let k = 0; k < ord; k++) {
        const off = ord === 1 ? 0 : k === 0 ? 1 : -1;
        mid.set((p[0] + r[0]) / 2 + perp.x * off, (p[1] + r[1]) / 2 + perp.y * off, (p[2] + r[2]) / 2 + perp.z * off);
        o.position.copy(mid);
        o.quaternion.copy(q);
        o.scale.set(stick, len, stick);
        o.updateMatrix();
        bd.setMatrixAt(n++, o.matrix);
      }
    }
    bd.instanceMatrix.needsUpdate = true;
  }, [mol, radius, stick, color]);
  return (
    <group>
      <instancedMesh ref={atoms} args={[SPH, undefined, mol.atoms.length]} raycast={noRay} frustumCulled={false}>
        <meshStandardMaterial roughness={0.35} metalness={0.1} />
      </instancedMesh>
      <instancedMesh ref={bonds} args={[CYL, undefined, nSticks]} raycast={noRay} frustumCulled={false}>
        <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
      </instancedMesh>
    </group>
  );
}
