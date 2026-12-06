'use client';
/**
 * Helpers shared by Session 2's three levels (L01–L03). Lives inside L01's folder because Session 2 owns it;
 * L02/L03 import it with a relative path. Contains NO contract changes.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { AdditiveBlending, MathUtils, type Group } from 'three';
import { useLZ } from '../../core/store';
import type { NodeId, QualityTier } from '../../core/types';

/** pick a value by quality tier */
export const qpick = <T,>(q: QualityTier, low: T, med: T, high: T): T => (q === 'low' ? low : q === 'medium' ? med : high);

/** deterministic RNG so geometry is identical between renders */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Scales its children down (never up) so a scene designed for `w × h` world units stays fully visible on
 * narrow portrait phones. Assumes the default camera (z ≈ 9, fov 50).
 */
export function useFitK(w: number, h: number) {
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  const visH = 2 * 9 * Math.tan((50 * Math.PI) / 360);
  return Math.min(1, (visH * aspect * 0.94) / w, (visH * 0.88) / h);
}

export function Fit({ w, h, children }: { w: number; h: number; children: ReactNode }) {
  const ref = useRef<Group>(null);
  const size = useThree((s) => s.size);
  const aspect = size.width / Math.max(1, size.height);
  const visH = 2 * 9 * Math.tan((50 * Math.PI) / 360);
  const k = Math.min(1, (visH * aspect * 0.94) / w, (visH * 0.88) / h);
  useFrame((_, dt) => {
    const g = ref.current;
    if (g) g.scale.setScalar(MathUtils.damp(g.scale.x, k, 6, dt));
  });
  return <group ref={ref} scale={k}>{children}</group>;
}

/** 0..1 highlight (hover 0.55, focus 1) for a node id, damped, read without re-rendering. */
export function useHighlight(id: NodeId) {
  const v = useRef(0);
  useFrame((_, dt) => {
    const s = useLZ.getState();
    const target = s.focusedNode === id ? 1 : s.hoveredNode === id ? 0.55 : 0;
    v.current = MathUtils.damp(v.current, target, 8, dt);
  });
  return v;
}

/** animation clock that freezes when the user prefers reduced motion */
export function useAnimClock() {
  const t = useRef(0);
  useFrame((_, dt) => {
    if (!useLZ.getState().reducedMotion) t.current += Math.min(dt, 0.05);
  });
  return t;
}

/** value-noise / fbm GLSL (OCT = number of octaves) */
export const glslNoise = (oct: number) => `
#define OCT ${oct}
float hash31(vec3 p){ p = fract(p*0.3183099+vec3(.1,.2,.3)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<OCT;i++){ s+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

/** Bilingual unit helpers for tiny DOM readouts (digits only, safe in both languages) */
export const mmss = (sec: number) => `${Math.floor(sec / 60)} min ${String(Math.floor(sec % 60)).padStart(2, '0')} s`;
export const mmssUr = (sec: number) => `${Math.floor(sec / 60)} منٹ ${String(Math.floor(sec % 60)).padStart(2, '0')} سیکنڈ`;

/**
 * Mounts children shortly after the scene appears. drei <Html> creates its own React root; mounting it during React's
 * dev-only double-effect pass can leave it empty ("unmount a root while React was already rendering"). Deferring avoids that.
 */
export function Defer({ children, ms = 150 }: { children: ReactNode; ms?: number }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), ms);
    return () => window.clearTimeout(id);
  }, [ms]);
  return ready ? <>{children}</> : null;
}

/* ------------------------------------------------------------------------------------------------------------ */
/* Shared 3D building blocks for L02 / L03                                                                       */
/* ------------------------------------------------------------------------------------------------------------ */
import { BufferGeometry, Float32BufferAttribute, Object3D, Vector3, type InstancedMesh } from 'three';
import type { Vec3 } from '../../core/types';
import { Interactive } from '../../engine/kit';

/** Interactive whose hover/focus scale pivots about `at` instead of the world origin (children are given in world coords). */
export function Anchored({ id, at, children }: { id: NodeId; at: Vec3; children: ReactNode }) {
  return (
    <Interactive id={id} position={at}>
      <group position={[-at[0], -at[1], -at[2]]}>{children}</group>
    </Interactive>
  );
}

/**
 * A curved, cupped leaf blade lying in the XY plane (tip toward +Y, face toward +Z), with vertex colours that
 * lighten along the midrib. Unit length = `len`.
 */
export function makeLeafGeometry(len = 1, wid = 0.5, droop = 0.25, cup = 0.12, rows = 9, cols = 5) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const w = Math.pow(Math.sin(Math.PI * Math.min(0.999, v * 0.96 + 0.02)), 0.75) * (1 - 0.25 * v) * 0.5 * wid;
    for (let i = 0; i <= cols; i++) {
      const u = (i / cols) * 2 - 1;
      const x = u * w;
      const y = v * len;
      const z = -droop * len * v * v + cup * Math.abs(u) * w * 2 + Math.sin(u * 3 + v * 5) * 0.004 * len;
      pos.push(x, y, z);
      const mid = 1 - Math.abs(u);
      const g = 0.62 + 0.22 * mid * mid + 0.1 * (1 - v);
      col.push(0.5 * g, g, 0.45 * g);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export interface FieldProps {
  pairs: [Vec3, Vec3][]; count: number; color: string; size: number; speed: number; seed?: number;
  spread?: number; wobble?: number; arc?: number; opacity?: number; additive?: boolean; paused?: boolean;
}
/** Generic instanced particle field: every particle travels start→end (picked from `pairs`) and loops; speed is damped. */
export function Field({ pairs, count, color, size, speed, seed = 1, spread = 0.25, wobble = 0.03, arc = 0, opacity = 1, additive = false, paused = false }: FieldProps) {
  const mesh = useRef<InstancedMesh>(null);
  const dummy = useMemo(() => new Object3D(), []);
  const tmp = useMemo(() => new Vector3(), []);
  const parts = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, () => {
      const pr = pairs[Math.floor(r() * pairs.length)] ?? pairs[0] ?? ([[0, 0, 0], [0, 1, 0]] as [Vec3, Vec3]);
      const j = new Vector3((r() - 0.5) * spread * 2, (r() - 0.5) * spread, (r() - 0.5) * spread * 2);
      return { s: new Vector3(...pr[0]).add(j), e: new Vector3(...pr[1]).add(j), ph: r(), sp: 0.8 + r() * 0.4, w: r() * 6.28, k: 0.6 + r() * 0.8 };
    });
  }, [pairs, count, seed, spread]);
  const phase = useRef(0);
  const spd = useRef(speed);
  useFrame((_, dt) => {
    const m = mesh.current; if (!m) return;
    spd.current = MathUtils.damp(spd.current, speed, 3, dt);
    if (!paused && !useLZ.getState().reducedMotion) phase.current += Math.min(dt, 0.05) * spd.current;
    for (let i = 0; i < count; i++) {
      const p = parts[i]; if (!p) continue;
      const u = (p.ph + phase.current * p.sp) % 1;
      const e = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
      tmp.lerpVectors(p.s, p.e, e);
      if (arc) tmp.y += arc * Math.sin(Math.PI * u);
      if (wobble) { tmp.x += Math.sin(u * 14 + p.w) * wobble; tmp.z += Math.cos(u * 11 + p.w) * wobble; }
      dummy.position.copy(tmp);
      dummy.scale.setScalar(size * p.k * Math.min(1, u / 0.12) * (1 - MathUtils.smoothstep(u, 0.82, 1)));
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={4}>
      <sphereGeometry args={[1, 8, 8]} />
      <meshBasicMaterial color={color} toneMapped={false} transparent={opacity < 1 || additive} opacity={opacity} depthWrite={!additive} blending={additive ? AdditiveBlending : undefined} />
    </instancedMesh>
  );
}
