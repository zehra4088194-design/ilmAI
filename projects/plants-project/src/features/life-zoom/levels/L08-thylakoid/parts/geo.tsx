'use client';
import { useMemo } from 'react';
import { MeshStandardMaterial, SphereGeometry, type BufferGeometry } from 'three';

const cache = new Map<string, BufferGeometry>();

/** Procedural "protein-like" lumpy ellipsoid (deterministic, cached). */
export function blob(rx: number, ry: number, rz: number, seed = 1, lump = 0.14, seg = 14): BufferGeometry {
  const key = [rx, ry, rz, seed, lump, seg].join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const g = new SphereGeometry(1, seg, Math.max(8, Math.round(seg * 0.75)));
  const p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 2.3 + seed * 1.7) * Math.cos(y * 2.9 + seed * 0.9) + Math.sin(z * 3.1 + seed * 2.3) * Math.cos(x * 2.1 + y * 1.3 + seed);
    const r = 1 + lump * 0.5 * n;
    p.setXYZ(i, x * r * rx, y * r * ry, z * r * rz);
  }
  g.computeVertexNormals();
  cache.set(key, g);
  return g;
}

export const segFor = (q: 'low' | 'medium' | 'high') => (q === 'low' ? 10 : q === 'medium' ? 14 : 20);

/** Semi-transparent protein material whose emissive glow is animated by the caller. */
export function useProteinMat(color: string, opacity = 0.55) {
  return useMemo(
    () => new MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05, transparent: true, opacity, emissive: color, emissiveIntensity: 0.1 }),
    [color, opacity],
  );
}
export function useGlowMat(color: string, intensity = 0.9) {
  return useMemo(() => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35 }), [color, intensity]);
}

/** Invisible (colour-less) pick target, bigger than the visible shape so it is easy to tap. */
export function Hit({ r = 1, pos = [0, 0, 0] as [number, number, number], size }: { r?: number; pos?: [number, number, number]; size?: [number, number, number] }) {
  return (
    <mesh position={pos}>
      {size ? <boxGeometry args={size} /> : <sphereGeometry args={[r, 8, 6]} />}
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

export const noRay = () => null;
