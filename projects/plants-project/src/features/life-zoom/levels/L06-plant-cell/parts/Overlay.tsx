'use client';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3, type Group } from 'three';
import type { Vec3 } from '../../../core/types';

/**
 * DOM label pinned to a 3D point (keeps Urdu as real DOM text). Unlike drei <Html>, teardown is deferred and uses
 * el.remove(), so switching levels (the Canvas is re-keyed) never throws "removeChild" errors.
 */
export function Overlay({ position, children, interactive = false, anchor = 'center' }: { position: Vec3; children: ReactNode; interactive?: boolean; anchor?: 'center' | 'top' }) {
  const g = useRef<Group>(null);
  const gl = useThree((s) => s.gl);
  const v = useMemo(() => new Vector3(), []);
  const st = useRef<{ el: HTMLDivElement; root: Root } | null>(null);

  useEffect(() => {
    const host = gl.domElement.parentElement;
    if (!host) return;
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;left:0;top:0;z-index:20;will-change:transform;pointer-events:${interactive ? 'auto' : 'none'}`;
    host.appendChild(el);
    const root = createRoot(el);
    st.current = { el, root };
    root.render(children);
    return () => {
      st.current = null;
      queueMicrotask(() => { root.unmount(); el.remove(); });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, interactive]);

  useEffect(() => { st.current?.root.render(children); });

  useFrame(({ camera, size }) => {
    const s = st.current;
    if (!s || !g.current) return;
    g.current.getWorldPosition(v);
    v.project(camera);
    s.el.style.display = v.z > 1 ? 'none' : 'block';
    s.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * size.width}px, ${(-v.y * 0.5 + 0.5) * size.height}px) translate(-50%, ${anchor === 'top' ? '0%' : '-50%'})`;
  });

  return <group ref={g} position={position} />;
}
