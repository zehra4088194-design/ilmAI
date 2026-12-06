'use client';
/** Instanced particle swarm whose motion is a pure function of (particle, cycle, phase). One draw call per swarm. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Vector3, type InstancedMesh, type Plane } from 'three';
import { useLZ } from '../../engine/kit';
import { clamp, damp, hash, smooth } from './util';

export interface Ctx { i: number; cyc: number; p: number; s: number; fo: number }
/** deterministic per-particle, per-cycle random in [0,1) */
export const R = (c: Ctx, k: number) => hash(c.i, c.cyc, k);

interface Props {
  max: number; size: number; color: string; shape?: 'sphere' | 'octa';
  /** 0..1 fraction of the swarm that is alive (read every frame) */
  active: () => number;
  /** cycles per second (read every frame) */
  speed: () => number;
  place: (c: Ctx, out: Vector3) => void;
  fadeIn?: number; fadeOut?: number; additive?: boolean; opacity?: number; clip?: Plane[]; enabled?: boolean;
}

export function Swarm({ max, size, color, shape = 'sphere', active, speed, place, fadeIn = 0.06, fadeOut = 0.08, additive = false, opacity = 1, clip, enabled = true }: Props) {
  const ref = useRef<InstancedMesh>(null);
  const reduced = useLZ((s) => s.reducedMotion);
  const phase = useMemo(() => Float32Array.from({ length: max }, (_, i) => hash(i, 0, 99)), [max]);
  const vis = useMemo(() => new Float32Array(max), [max]);
  const out = useMemo(() => new Vector3(), []);
  const ctx = useMemo<Ctx>(() => ({ i: 0, cyc: 0, p: 0, s: 1, fo: fadeOut }), [fadeOut]);
  const t = useRef(0);

  useLayoutEffect(() => { ref.current?.instanceMatrix.array.fill(0); }, [max]);

  useFrame((_, dtRaw) => {
    const m = ref.current;
    if (!m) return;
    const dt = Math.min(dtRaw, 0.05);
    if (!reduced) t.current += dt * speed();
    const act = enabled ? clamp(active()) : 0;
    const arr = m.instanceMatrix.array as Float32Array;
    for (let i = 0; i < max; i++) {
      const x = t.current + phase[i] + 0.0001;
      const cyc = Math.floor(x);
      const p = x - cyc;
      vis[i] = damp(vis[i], i < act * max ? 1 : 0, 5, dt);
      const o = i * 16;
      if (vis[i] < 0.01) { arr[o] = 0; arr[o + 5] = 0; arr[o + 10] = 0; arr[o + 15] = 1; continue; }
      ctx.i = i; ctx.cyc = cyc; ctx.p = p; ctx.s = 1; ctx.fo = fadeOut;
      place(ctx, out);
      const env = smooth(p / fadeIn) * (ctx.fo > 0 ? smooth((1 - p) / ctx.fo) : 1);
      const s = size * vis[i] * env * ctx.s;
      arr[o] = s; arr[o + 1] = 0; arr[o + 2] = 0; arr[o + 3] = 0;
      arr[o + 4] = 0; arr[o + 5] = s; arr[o + 6] = 0; arr[o + 7] = 0;
      arr[o + 8] = 0; arr[o + 9] = 0; arr[o + 10] = s; arr[o + 11] = 0;
      arr[o + 12] = out.x; arr[o + 13] = out.y; arr[o + 14] = out.z; arr[o + 15] = 1;
    }
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, max]} frustumCulled={false} renderOrder={5}>
      {shape === 'octa' ? <octahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 8, 6]} />}
      <meshBasicMaterial color={color} toneMapped={false} transparent={additive || opacity < 1} opacity={opacity}
        blending={additive ? AdditiveBlending : undefined} depthWrite={!additive && opacity >= 1} clippingPlanes={clip} />
    </instancedMesh>
  );
}

const SEG = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
export const TMP = SEG;
/** point at progress p along a polyline (pts.length-1 segments with the given weights, summing to 1) */
export function route(p: number, pts: Vector3[], w: number[], out: Vector3) {
  let a = 0;
  for (let k = 0; k < w.length; k++) {
    const b = a + w[k];
    if (p <= b || k === w.length - 1) { out.lerpVectors(pts[k], pts[k + 1], clamp((p - a) / (b - a))); return; }
    a = b;
  }
}
