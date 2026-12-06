'use client';
import { useRef, type MutableRefObject, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Group } from 'three';
import type { QualityTier, Vec3 } from '../../../core/types';

/** x of the protoplast centre — plasmolysis shrinks everything towards this point. */
export const MC = -0.3;
export type Ref1 = MutableRefObject<number>;

export const segs = (q: QualityTier) => (q === 'low' ? 12 : q === 'medium' ? 20 : 32);
export const pick = (q: QualityTier, lo: number, mid: number, hi: number) => (q === 'low' ? lo : q === 'medium' ? mid : hi);

export function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Procedural cellulose-fibre wall texture: three crossed layers of microfibrils, tileable. */
export function makeCelluloseTexture(): CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c3b987';
  g.fillRect(0, 0, S, S);
  const r = rng(7);
  const layers = [
    { a: 0.2, col: 'rgba(247,242,213,0.28)' },
    { a: 1.3, col: 'rgba(111,111,70,0.19)' },
    { a: -0.65, col: 'rgba(235,238,194,0.24)' },
  ];
  g.lineWidth = 1.3;
  for (const L of layers) {
    g.strokeStyle = L.col;
    const dx = Math.cos(L.a), dy = Math.sin(L.a);
    for (let off = -S * 1.5; off < S * 1.5; off += 4 + r() * 3.5) {
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const cx = S / 2 + ox - dy * off, cy = S / 2 + oy + dx * off;
        g.beginPath();
        g.moveTo(cx - dx * S * 1.6, cy - dy * S * 1.6);
        g.lineTo(cx + dx * S * 1.6, cy + dy * S * 1.6);
        g.stroke();
      }
    }
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(2, 2);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Speckled, soft cytosol backdrop (ribosome-like dots on a translucent glow). */
export function makeCytosolTexture(): CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.72);
  grad.addColorStop(0, 'rgba(163,230,53,0.10)');
  grad.addColorStop(1, 'rgba(94,234,212,0.34)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const r = rng(21);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(220,255,200,${0.12 + r() * 0.3})`;
    g.beginPath();
    g.arc(r() * S, r() * S, 0.8 + r() * 1.6, 0, Math.PI * 2);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Moves its group to a position that shrinks towards the protoplast centre while the cell is plasmolysed. */
export function Anchored({ p, s, children }: { p: Vec3; s: Ref1; children: ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(() => {
    const k = s.current;
    g.current?.position.set(MC + (p[0] - MC) * k, p[1] * k, p[2] * k);
  });
  return <group ref={g} position={p}>{children}</group>;
}
