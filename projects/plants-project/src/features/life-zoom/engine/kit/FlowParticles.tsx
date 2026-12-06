'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CatmullRomCurve3, Color, Object3D, Quaternion, Vector3, type InstancedMesh } from 'three';
import { useLZ } from '../../core/store';
import type { Vec3 } from '../../core/types';
import { getGlowTexture } from '../fx';

/** `trail` is an optional extra (default on, scaled by quality). Existing props are unchanged. */
interface Props { points: Vec3[]; count?: number; speed?: number; size?: number; color?: string; paused?: boolean; trail?: boolean }

const SAMPLES = 256;
const hash = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Instanced soft additive sprites streaming along a smooth path (photons, water, CO₂, electrons…). Size variation, twinkle, optional trail. */
export function FlowParticles({ points, count = 60, speed = 0.12, size = 0.05, color = '#7dd3fc', paused = false, trail = true }: Props) {
  const mesh = useRef<InstancedMesh>(null);
  const quality = useLZ((s) => s.quality);
  const reduced = useLZ((s) => s.reducedMotion);
  const trailN = !trail || quality === 'low' ? 0 : quality === 'medium' ? 1 : 2;
  const per = 1 + trailN;
  const total = count * per;
  const dummy = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  const qWorld = useMemo(() => new Quaternion(), []);
  const qLocal = useMemo(() => new Quaternion(), []);
  const map = useMemo(() => getGlowTexture(), []);
  const lookup = useMemo(() => new CatmullRomCurve3(points.map((p) => new Vector3(...p))).getSpacedPoints(SAMPLES), [points]);
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ off: i / count, k: 0.55 + hash(i) * 1.1, ph: hash(i + 91) * 6.283 })), [count]);
  const t = useRef(0);
  const clock = useRef(0);

  // per-instance tint (trail copies fade out) — static, set once
  useEffect(() => {
    const m = mesh.current;
    if (!m) return;
    const c = new Color();
    for (let i = 0; i < count; i++) for (let k = 0; k < per; k++) {
      c.set(color).multiplyScalar(k === 0 ? 1 : 0.42 / k);
      m.setColorAt(i * per + k, c);
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [color, count, per]);

  useFrame(({ camera }, dtRaw) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(dtRaw, 0.05);
    if (!paused && !reduced) { t.current = (t.current + dt * speed) % 1; clock.current += dt; }
    const parent = m.parent;
    if (parent) parent.getWorldQuaternion(qWorld).invert(); else qWorld.identity();
    qLocal.copy(qWorld).multiply(camera.quaternion);
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      if (!s) continue;
      const tw = reduced ? 1 : 0.85 + 0.15 * Math.sin(clock.current * 3 + s.ph);
      for (let k = 0; k < per; k++) {
        const u = (((s.off + t.current - k * 0.012) % 1) + 1) % 1;
        const f = u * SAMPLES;
        const i0 = Math.floor(f);
        const a = lookup[i0], b = lookup[Math.min(i0 + 1, SAMPLES)];
        if (!a || !b) continue;
        tmp.lerpVectors(a, b, f - i0);
        dummy.position.copy(tmp);
        dummy.quaternion.copy(qLocal);
        dummy.scale.setScalar(size * 5 * s.k * tw * (k === 0 ? 1 : 0.8 / (1 + k * 0.3)));
        dummy.updateMatrix();
        m.setMatrixAt(i * per + k, dummy.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh key={`${count}x${per}`} ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={map} color="#ffffff" transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} />
    </instancedMesh>
  );
}
