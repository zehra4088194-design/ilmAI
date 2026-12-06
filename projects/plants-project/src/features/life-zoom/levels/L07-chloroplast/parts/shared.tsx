'use client';
import { useMemo, type ReactNode } from 'react';
import { CanvasTexture, SRGBColorSpace, type MeshStandardMaterial } from 'three';
import { Interactive } from '../../../engine/kit';
import type { NodeId, QualityTier, Vec3 } from '../../../core/types';

export const segs = (q: QualityTier) => (q === 'low' ? 16 : q === 'medium' ? 28 : 40);
export const pick = (q: QualityTier, lo: number, mid: number, hi: number) => (q === 'low' ? lo : q === 'medium' ? mid : hi);
export const NOHIT = () => null;

export function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Shared materials driven by lightReactionActivity (glow) — created once in the scene root. */
export interface Mats { thy: MeshStandardMaterial; lamella: MeshStandardMaterial; lumen: MeshStandardMaterial }

/** Interactive whose origin is `c`; children are written in absolute scene coordinates. Keeps hover-scaling local. */
export function Rel({ id, c, children }: { id: NodeId; c: Vec3; children: ReactNode }) {
  return (
    <Interactive id={id} position={c}>
      <group position={[-c[0], -c[1], -c[2]]}>{children}</group>
    </Interactive>
  );
}

export function useStromaTexture(): CanvasTexture {
  return useMemo(() => {
    const S = 256;
    const cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d')!;
    const gr = g.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(253,230,138,0.20)');
    gr.addColorStop(0.7, 'rgba(163,230,53,0.14)');
    gr.addColorStop(1, 'rgba(163,230,53,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    const r = rng(3);
    for (let i = 0; i < 200; i++) {
      const x = r() * S, y = r() * S;
      const d = Math.hypot(x - S / 2, y - S / 2) / (S / 2);
      if (d > 0.95) continue;
      g.fillStyle = `rgba(254,243,199,${0.1 + r() * 0.25})`;
      g.beginPath();
      g.arc(x, y, 0.8 + r() * 1.4, 0, Math.PI * 2);
      g.fill();
    }
    const t = new CanvasTexture(cv);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, []);
}
