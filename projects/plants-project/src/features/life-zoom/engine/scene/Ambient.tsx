'use client';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, type Group, type PointsMaterial } from 'three';
import { getLevel } from '../../core/registry';
import { useLZ } from '../../core/store';
import type { QualityTier } from '../../core/types';
import { getGlowTexture, hashStr, mulberry32 } from '../fx';

const STARS: Record<QualityTier, number> = { low: 220, medium: 650, high: 1400 };
const DUST: Record<QualityTier, number> = { low: 70, medium: 180, high: 380 };

function shell(n: number, rmin: number, rmax: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, r = rmin + (rmax - rmin) * Math.cbrt(rnd());
    const s = Math.sqrt(1 - u * u);
    a[i * 3] = r * s * Math.cos(th); a[i * 3 + 1] = r * u; a[i * 3 + 2] = r * s * Math.sin(th);
  }
  return a;
}

/** Per-level ambient starfield (far) + drifting dust motes (near). GPU Points, themed from meta.theme, quality-scaled, zero per-particle JS. */
export function Ambient({ quality }: { quality: QualityTier }) {
  const levelId = useLZ((s) => s.currentLevel);
  const reduced = useLZ((s) => s.reducedMotion);
  const level = getLevel(levelId);
  const seed = hashStr(levelId);
  const stars = useMemo(() => shell(STARS[quality], 30, 75, seed), [quality, seed]);
  const dust = useMemo(() => shell(DUST[quality], 3, 15, seed ^ 0x9e3779b9), [quality, seed]);
  const map = useMemo(() => getGlowTexture(), []);
  const group = useRef<Group>(null);
  const dustG = useRef<Group>(null);
  const starMat = useRef<PointsMaterial>(null);
  const dustMat = useRef<PointsMaterial>(null);
  const tgt = useMemo(() => ({ star: new Color('#ffffff'), dust: new Color('#7dd3fc'), white: new Color('#ffffff') }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const l = getLevel(useLZ.getState().currentLevel);
    if (l) { tgt.star.set(l.theme.accent).lerp(tgt.white, 0.65); tgt.dust.set(l.theme.accent); }
    const k = 1 - Math.exp(-dt * 3);
    starMat.current?.color.lerp(tgt.star, k);
    dustMat.current?.color.lerp(tgt.dust, k);
    if (reduced) return;
    if (group.current) group.current.rotation.y += dt * 0.006;
    if (dustG.current) { dustG.current.rotation.y -= dt * 0.012; dustG.current.position.y = Math.sin(performance.now() / 4000) * 0.15; }
  });

  if (!level) return null;
  return (
    <group>
      <group ref={group}>
        <points frustumCulled={false} renderOrder={-10}>
          <bufferGeometry><bufferAttribute attach="attributes-position" args={[stars, 3]} /></bufferGeometry>
          <pointsMaterial ref={starMat} map={map} size={0.55} sizeAttenuation transparent opacity={0.8} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} />
        </points>
      </group>
      <group ref={dustG}>
        <points frustumCulled={false} renderOrder={-9}>
          <bufferGeometry><bufferAttribute attach="attributes-position" args={[dust, 3]} /></bufferGeometry>
          <pointsMaterial ref={dustMat} map={map} size={0.16} sizeAttenuation transparent opacity={0.32} depthWrite={false} blending={AdditiveBlending} fog={false} toneMapped={false} />
        </points>
      </group>
    </group>
  );
}
