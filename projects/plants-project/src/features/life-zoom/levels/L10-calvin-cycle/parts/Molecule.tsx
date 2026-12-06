'use client';
import { useMemo } from 'react';
import { useLZ } from '../../../engine/kit';
import { moleculeGeometry, moleculeMaterial } from '../molGeometry';
import type { MolId } from '../molecules';

/** One ball-and-stick molecule = ONE merged vertex-coloured mesh (shared geometry per kind+quality). */
export function Molecule({ kind, scale = 0.5 }: { kind: MolId; scale?: number }) {
  const quality = useLZ((s) => s.quality);
  const geo = useMemo(() => moleculeGeometry(kind, quality), [kind, quality]);
  return <mesh geometry={geo} material={moleculeMaterial()} scale={scale} />;
}
