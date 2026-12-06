'use client';
import { Html } from '@react-three/drei';
import { T } from '../../../core/i18n';
import type { Bi, Vec3 } from '../../../core/types';
import { useLZ } from '../../../engine/kit';

export const noRay = () => null;

export function Hit({ r = 1, pos = [0, 0, 0] as Vec3, size }: { r?: number; pos?: Vec3; size?: Vec3 }) {
  return (
    <mesh position={pos}>
      {size ? <boxGeometry args={size} /> : <sphereGeometry args={[r, 8, 6]} />}
      <meshBasicMaterial colorWrite={false} depthWrite={false} />
    </mesh>
  );
}

/** DOM label (Urdu-safe). Visible when its owner node is hovered/focused, or always. */
export function Tag({ owner, pos, text, always = false }: { owner?: string; pos: Vec3; text: Bi | string; always?: boolean }) {
  const on = useLZ((s) => always || (!!owner && (s.hoveredNode === owner || s.focusedNode === owner)));
  if (!on) return null;
  return (
    <Html position={pos} center distanceFactor={14} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div data-lz-node-label className="whitespace-nowrap rounded-md border border-white/15 bg-slate-900/80 px-2 py-0.5 text-xs text-slate-100 backdrop-blur" dir="auto">
        {typeof text === 'string' ? <span dir="ltr">{text}</span> : <T v={text} />}
      </div>
    </Html>
  );
}
