'use client';
import { useState } from 'react';
import dynamic from 'next/dynamic';

const LifeZoomApp = dynamic(() => import('@/features/life-zoom').then((m) => m.LifeZoomApp), {
  ssr: false,
  loading: () => (
    <div role="status" className="grid h-dvh place-items-center bg-slate-950 px-6 text-center text-slate-300">
      <div>
        <div className="text-3xl" aria-hidden>🌱</div>
        <p className="mt-2">Loading Life Zoom…</p>
        <p className="lz-ur mt-1" dir="rtl" lang="ur">زندگی کے پیمانے لوڈ ہو رہے ہیں…</p>
      </div>
    </div>
  ),
});

/** Deep links: /explore/photosynthesis?level=L05  or  ?node=L05.guard-cell  (node implies its level). */
function readDeepLink() {
  if (typeof window === 'undefined') return { level: null, node: null };
  const q = new URLSearchParams(window.location.search);
  return { level: q.get('level') ?? (q.has('node') ? null : 'L02'), node: q.get('node') };
}

export default function Loader() {
  const [dl] = useState(readDeepLink);
  return <LifeZoomApp initialLevel={dl.level} initialNode={dl.node} />;
}
