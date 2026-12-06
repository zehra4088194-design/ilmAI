'use client';
import type { ReactNode } from 'react';
import { Html } from '@react-three/drei';
import { useLZ } from '../../../engine/kit';
import type { PlantType, Vec3 } from '../../../core/types';
import { useCycle } from '../cycleStore';
import { stepAt, type Pools } from '../stoich';

/** Small DOM label in the scene (names are chemical symbols or Bi text rendered by the caller). */
export function Tag({ position, children, only, tone = 'slate' }: { position: Vec3; children: ReactNode; only?: PlantType; tone?: 'slate' | 'teal' | 'amber' | 'pink' }) {
  const type = useLZ((s) => s.sim.plantType);
  if (only && type !== only) return null;
  const c = { slate: 'border-white/15 text-slate-100', teal: 'border-teal-300/40 text-teal-100', amber: 'border-amber-300/50 text-amber-100', pink: 'border-pink-300/40 text-pink-100' }[tone];
  return (
    <Html position={position} center distanceFactor={10} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div data-lz-node-label dir="ltr" className={`whitespace-nowrap rounded-full border bg-slate-950/70 px-2 py-0.5 text-[11px] leading-4 backdrop-blur ${c}`}>{children}</div>
    </Html>
  );
}

/** Live count label for a pool: "3-PGA · 3C × 2" (carbon count per molecule × how many right now). */
export function PoolTag({ position, name, carbons, pool, only = 'c3' }: { position: Vec3; name: string; carbons: number; pool: keyof Pools; only?: PlantType }) {
  const n = useCycle((s) => stepAt(s.step).pools[pool]);
  return (
    <Tag position={position} only={only} tone="slate">
      <b>{name}</b> · {carbons}C <span className="text-amber-200">× {n}</span>
    </Tag>
  );
}
