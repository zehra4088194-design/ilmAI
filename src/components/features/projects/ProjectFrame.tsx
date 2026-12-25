'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export function ProjectFrame({ documentPath, title }: { documentPath: string; title: string }) {
  const query = useSearchParams().toString();
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    // Fixed server-selected document path; preserve plant deep links and Apsis classroom fragments.
    const sync = () => setSrc(documentPath + window.location.search + window.location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, [documentPath, query]);
  if (!src) return <div role="status" className="grid flex-1 place-items-center text-sm text-slate-300">Loading {title}…</div>;
  return <iframe title={title} src={src} allowFullScreen allow="fullscreen" referrerPolicy="same-origin" className="block min-h-0 w-full flex-1 border-0" />;
}
