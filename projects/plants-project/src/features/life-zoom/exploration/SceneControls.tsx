'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

/** Existing scene controls share the normal DOM menu, while their owning 3D scene stays mounted. */
export function SceneControls({ children }: { children: ReactNode }) {
  const root = useRef<Root | null>(null);
  const latest = useRef(children);
  latest.current = children;
  useEffect(() => {
    const host = document.createElement('div');
    host.className = 'lzm-local-controls';
    host.dataset.lzUi = '';
    let mounted: Root | null = null;
    const attach = () => {
      const target = document.getElementById('lz-scene-controls');
      if (!target || mounted) return false;
      target.appendChild(host);
      mounted = createRoot(host);
      root.current = mounted;
      mounted.render(latest.current);
      return true;
    };
    const observer = new MutationObserver(() => { if (attach()) observer.disconnect(); });
    if (!attach()) observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      root.current = null;
      host.remove();
      // React's canvas tree may be committing now; let its commit finish before unmounting this DOM root.
      if (mounted) { const previous = mounted; queueMicrotask(() => previous.unmount()); }
    };
  }, []);
  useEffect(() => { root.current?.render(children); }, [children]);
  return null;
}
