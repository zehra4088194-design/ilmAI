'use client';
import { useEffect, useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Quaternion, Vector3, type Group } from 'three';
import type { Bi, QualityTier, Vec3 } from '../core/types';
import { useLZ } from '../core/store';
import { useView } from '../exploration/viewState';
import { makeBondGeometry } from './specimenGeometry';

/** Repeatable PRNG: the same specimen does not rearrange on React renders. */
export function randomSeed(seed: number) {
  let n = seed >>> 0;
  return () => { n = Math.imul(1664525, n) + 1013904223 | 0; return (n >>> 0) / 4294967296; };
}

export function Bond({ a, b, color = '#8da5bd', colorB, radius = 0.075, order = 1 }: { a: Vec3; b: Vec3; color?: string; colorB?: string; radius?: number; order?: number }) {
  const { mid, length, rotation, perpendicular } = useMemo(() => {
    const A = new Vector3(...a), B = new Vector3(...b), v = B.clone().sub(A);
    const normal = v.clone().cross(Math.abs(v.y / v.length()) > 0.95 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).normalize();
    return { mid: A.add(B).multiplyScalar(.5), length: v.length(), rotation: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.normalize()), perpendicular: normal };
  }, [a, b]);
  const geometry = useMemo(() => colorB ? makeBondGeometry(radius, length, color, colorB) : null, [radius, length, color, colorB]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  return <group>{Array.from({ length: order }, (_, i) => {
    const offset = perpendicular.clone().multiplyScalar((i - (order - 1) / 2) * radius * 3);
    return <mesh key={i} position={mid.clone().add(offset)} quaternion={rotation} geometry={geometry ?? undefined}>
      {!geometry && <cylinderGeometry args={[radius, radius, length, 10]} />}
      <meshStandardMaterial color={geometry ? '#ffffff' : color} vertexColors={!!geometry} roughness={.42} metalness={.08} />
    </mesh>;
  })}</group>;
}

export function SceneLabel({ position, title, detail, color = '#baf6ed', main = false }: { position: Vec3; title: Bi; detail?: Bi; color?: string; main?: boolean }) {
  const lang = useLZ(s => s.lang);
  const labels = useView(s => s.labels);
  if (main && labels === 'context') return null;
  return <Html position={position} center distanceFactor={10} zIndexRange={[15, 0]} style={{ pointerEvents: 'none' }}>
    {main && <style>{'@media(max-width:1100px){.lz-deep-scene-title{display:none!important}}'}</style>}
    <div data-lz-node-label className={main ? 'lz-deep-scene-title' : undefined} dir={lang === 'ur' ? 'rtl' : 'ltr'} style={{ color, whiteSpace: 'nowrap', textAlign: 'center', textShadow: '0 2px 12px #000', fontFamily: 'inherit', fontSize: 12, letterSpacing: lang === 'ur' ? 0 : '.06em' }}>
      <span style={{ fontWeight: 600 }}>{title[lang]}</span>
      {detail && <div style={{ fontSize: 10, color: '#8fa7bc', letterSpacing: '.01em', marginTop: 4 }}>{detail[lang]}</div>}
    </div>
  </Html>;
}

export function Dust({ quality, color = '#76dbd8', radius = 8, seed = 99 }: { quality: QualityTier; color?: string; radius?: number; seed?: number }) {
  const count = quality === 'low' ? 100 : quality === 'medium' ? 240 : 440;
  const points = useMemo(() => {
    const r = randomSeed(seed), a = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { a[i * 3] = (r() - .5) * radius * 2; a[i * 3 + 1] = (r() - .5) * radius * 2; a[i * 3 + 2] = (r() - .5) * radius * 1.8 - 3; }
    return a;
  }, [count, radius, seed]);
  return <points raycast={() => undefined}><bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} /></bufferGeometry><pointsMaterial color={color} size={.018} transparent opacity={.3} depthWrite={false} blending={AdditiveBlending} /></points>;
}

/** Small amount of motion; the scene never spins away from a selected detail. */
export function FloatGroup({ children, speed = 1, amplitude = .06, phase = 0 }: { children: React.ReactNode; speed?: number; amplitude?: number; phase?: number }) {
  const ref = useRef<Group>(null);
  const time = useRef(phase);
  useFrame((_, dt) => {
    if (!ref.current || useLZ.getState().reducedMotion) return;
    time.current += Math.min(dt, .05) * speed;
    ref.current.position.y = Math.sin(time.current) * amplitude;
  });
  return <group ref={ref}>{children}</group>;
}

/** Closest sites on a close-packed lattice, for an illustrative nucleon cluster. */
export function nucleusPositions(count: number, spacing = .67): Vec3[] {
  const sites: Vec3[] = [];
  for (let x = -5; x <= 5; x++) for (let y = -5; y <= 5; y++) for (let z = -5; z <= 5; z++) {
    if ((x + y + z) % 2 !== 0) continue;
    sites.push([x * spacing / Math.SQRT2, y * spacing / Math.SQRT2, z * spacing / Math.SQRT2]);
  }
  return sites.sort((a, b) => a[0] ** 2 + a[1] ** 2 + a[2] ** 2 - b[0] ** 2 - b[1] ** 2 - b[2] ** 2).slice(0, count);
}
