'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, Object3D, Vector3, type InstancedMesh } from 'three';
import { useLZ } from '../../../engine/kit';
import type { Vec3 } from '../../../core/types';
import { SEG } from '../molGeometry';
import { RT } from '../rt';

interface Props {
  /** pass a MODULE-LEVEL constant so the curve is built once */
  points: readonly Vec3[];
  count: number;
  size: number;
  color: string;
  /** 0–1 each frame: fraction of particles that are active (also scales speed) */
  rate: () => number;
  shape?: 'sphere' | 'octa' | 'box';
  speed?: number;
  reverse?: boolean;
}

/** Instanced particles flowing along a smooth path; the number moving follows `rate()` (driven by the simulation). */
export function Stream({ points, count, size, color, rate, shape = 'sphere', speed = 0.16, reverse = false }: Props) {
  const quality = useLZ((s) => s.quality);
  const n = Math.max(2, Math.round(count * SEG[quality].pm));
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  const curve = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(p[0], p[1], p[2]))), [points]);
  const t = useRef(Math.random());

  useFrame((_, dt) => {
    const m = mesh.current;
    if (!m) return;
    const r = Math.min(1, Math.max(0, rate()));
    if (!RT.reduced) t.current = (t.current + dt * speed * (0.3 + 0.7 * r)) % 1;
    for (let i = 0; i < n; i++) {
      let u = (i / n + t.current) % 1;
      if (reverse) u = 1 - u;
      const active = (i + 0.5) / n <= r;
      curve.getPoint(u, tmp);
      dummy.position.copy(tmp);
      dummy.scale.setScalar(active ? size * Math.pow(Math.sin(Math.PI * u), 0.6) : 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, n]} frustumCulled={false}>
      {shape === 'sphere' ? <sphereGeometry args={[1, 8, 6]} /> : shape === 'octa' ? <octahedronGeometry args={[1.25, 0]} /> : <boxGeometry args={[1.5, 1.5, 1.5]} />}
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  );
}
