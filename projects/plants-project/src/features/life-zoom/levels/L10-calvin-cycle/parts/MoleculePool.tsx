'use client';
import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, type Group } from 'three';
import type { Vec3 } from '../../../core/types';
import { Molecule } from './Molecule';
import { RT } from '../rt';
import type { MolId } from '../molecules';

interface Props {
  /** molecule kind of slot k */
  kindFor: (k: number) => MolId;
  count: number;
  offsets: Vec3[];
  /** where new molecules appear from / consumed ones head to (relative to pool origin) */
  source: Vec3;
  sink: Vec3;
  scale?: number;
  children?: ReactNode;
}

/**
 * A pool of identical molecules. Slot k is shown when k < count; new molecules glide in from `source`,
 * consumed ones shrink away towards `sink`. Counts come straight from the stoichiometry (never invented).
 */
export function MoleculePool({ kindFor, count, offsets, source, sink, scale = 0.5, children }: Props) {
  const refs = useRef<(Group | null)[]>([]);
  const was = useRef<boolean[]>([]);

  useFrame((_, dt) => {
    const lam = RT.reduced ? 60 : 3.4;
    offsets.forEach((o, k) => {
      const g = refs.current[k];
      if (!g) return;
      const on = k < count;
      if (on && !was.current[k]) g.position.set(source[0], source[1], source[2]);
      was.current[k] = on;
      const tx = on ? o[0] : sink[0], ty = on ? o[1] : sink[1], tz = on ? o[2] : sink[2];
      g.position.x = MathUtils.damp(g.position.x, tx, lam, dt);
      g.position.y = MathUtils.damp(g.position.y, ty, lam, dt);
      g.position.z = MathUtils.damp(g.position.z, tz, lam, dt);
      const s = MathUtils.damp(g.scale.x, on ? 1 : 0, lam, dt);
      g.scale.setScalar(s);
      g.visible = s > 0.02;
    });
  });

  return (
    <group>
      {offsets.map((o, k) => (
        <group key={k} ref={(g) => { refs.current[k] = g; }} position={o} scale={0}>
          <Molecule kind={kindFor(k)} scale={scale} />
        </group>
      ))}
      {children}
    </group>
  );
}
