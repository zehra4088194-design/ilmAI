'use client';
import { useEffect, useRef } from 'react';
import { Html } from '@react-three/drei';
import type { Group } from 'three';
import { getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { tx } from '../../core/i18n';
import type { NodeId, Vec3 } from '../../core/types';
import { pins, type PinEntry } from './pinRegistry';
import { useView } from '../../exploration/viewState';

/** DOM label, shown by the global labels preference, selection, or an explicit scene Labels toggle. */
export function Pin({ nodeId, position, alwaysVisible = false, forceVisible = false }: { nodeId: NodeId; position: Vec3; alwaysVisible?: boolean; forceVisible?: boolean }) {
  const lang = useLZ((s) => s.lang);
  const active = useLZ((s) => s.hoveredNode === nodeId || s.focusedNode === nodeId);
  const allLabels = useView((s) => s.labels === 'all');
  const node = getNode(nodeId);
  const show = !!node && (allLabels || active || forceVisible);
  const obj = useRef<Group>(null);
  const el = useRef<HTMLDivElement>(null);
  const entry = useRef<PinEntry>({ obj: null, el: null, active: false, always: false, target: 0, cur: 0 }).current;
  entry.active = active;
  entry.always = alwaysVisible;

  useEffect(() => {
    if (!show) return;
    entry.obj = obj.current;
    entry.el = el.current;
    pins.add(entry);
    return () => { pins.delete(entry); entry.obj = null; entry.el = null; };
  });

  if (!node || !show) return null;
  return (
    <group ref={obj} position={position}>
      <Html center distanceFactor={10} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div
          ref={el}
          data-lz-node-label
          lang={lang}
          dir={lang === 'ur' ? 'rtl' : 'ltr'}
          style={{ opacity: 0, visibility: 'hidden' }}
          className={`${lang === 'ur' ? 'lz-ur' : ''} ${active ? 'border-amber-300/70 text-amber-100' : 'border-teal-300/40 text-teal-100'} whitespace-nowrap rounded-full border bg-slate-900/80 px-3 py-1 text-sm backdrop-blur`}
        >
          {tx(node.label, lang)}
        </div>
      </Html>
    </group>
  );
}
