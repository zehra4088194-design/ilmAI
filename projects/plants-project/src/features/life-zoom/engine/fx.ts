'use client';
/** Shared procedural FX helpers (no assets): soft glow texture, safe scene disposal. */
import { CanvasTexture, SRGBColorSpace, type Material, type Object3D, type Texture, type BufferGeometry } from 'three';

let glow: CanvasTexture | null = null;

/** 64px radial soft sprite, shared by dust, flow particles, selection glow and fake bloom. Never disposed. */
export function getGlowTexture(): CanvasTexture {
  if (glow) return glow;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  glow = new CanvasTexture(c);
  glow.colorSpace = SRGBColorSpace;
  glow.userData.lzShared = true;
  return glow;
}

const TEX_KEYS = ['map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap', 'emissiveMap', 'envMap', 'lightMap', 'metalnessMap', 'normalMap', 'roughnessMap', 'specularMap', 'gradientMap', 'matcap', 'transmissionMap', 'thicknessMap', 'clearcoatMap'] as const;

function disposeMaterial(m: Material) {
  const rec = m as unknown as Record<string, unknown>;
  for (const k of TEX_KEYS) {
    const t = rec[k] as Texture | null | undefined;
    if (t && typeof t.dispose === 'function' && !t.userData?.lzShared) t.dispose();
  }
  m.dispose();
}

/** Belt-and-braces disposal for a whole scene subtree (R3F disposes declarative resources; this also frees textures created outside JSX). */
export function disposeTree(root: Object3D | null | undefined) {
  if (!root) return;
  root.traverse((o) => {
    const mesh = o as Object3D & { geometry?: BufferGeometry; material?: Material | Material[] };
    if (mesh.geometry && !mesh.geometry.userData?.lzShared) mesh.geometry.dispose();
    const mat = mesh.material;
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else if (mat) disposeMaterial(mat);
  });
}

/** deterministic PRNG so dust/stars are stable per level */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
