'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Copy, Check, Eye, X } from 'lucide-react';
import { toast } from 'sonner';
import { buildStaticPreview, isPreviewableHtml } from './static-preview';

export function QuickHelpCodeBlock({ source, language, css, children }: {
  source: string; language?: string; css: string; children: ReactNode;
}) {
  const [copied,setCopied] = useState(false);
  const [preview,setPreview] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => {
    if (preview && dialog.current && !dialog.current.open) dialog.current.showModal();
  },[preview]);
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(source);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false),1800);
    } catch {
      toast.error('Could not copy. You can select and copy the code manually.');
    }
  }
  function openPreview() {
    const doc = buildStaticPreview(source,css);
    if (doc) setPreview(doc);
    else toast.error('This HTML is too large to preview.');
  }
  return (
    <div className="not-prose my-2 min-w-0 max-w-full" dir="ltr">
      <div className="bg-muted/70 text-muted-foreground flex items-center justify-between gap-2 rounded-t-md border border-b-0 px-2 py-1 text-[11px]">
        <span className="max-w-[45%] truncate font-mono">{language || 'Text'}</span>
        <div className="flex shrink-0 items-center gap-1">
          {isPreviewableHtml(language,source) && (
            <button type="button" onClick={openPreview} className="hover:bg-background/70 text-foreground flex items-center gap-1 rounded px-1.5 py-1" aria-label="Preview HTML">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Preview
            </button>
          )}
          <button type="button" onClick={copyCode} className="hover:bg-background/70 text-foreground flex items-center gap-1 rounded px-1.5 py-1" aria-label={copied?'Copied':'Copy code or text'}>
            {copied?<Check className="h-3.5 w-3.5" aria-hidden="true"/>:<Copy className="h-3.5 w-3.5" aria-hidden="true"/>} <span aria-live="polite">{copied?'Copied':'Copy'}</span>
          </button>
        </div>
      </div>
      <pre className="!m-0 !rounded-t-none">{children}</pre>
      {preview && (
        <dialog ref={dialog} onClose={() => setPreview(null)} className="bg-background text-foreground border-border fixed inset-0 m-auto max-h-[90dvh] w-[min(96vw,1100px)] max-w-none overflow-hidden rounded-xl border p-0 shadow-xl backdrop:bg-black/60" aria-label="HTML preview">
          <div className="border-border flex items-center justify-between border-b p-3">
            <div><h3 className="font-semibold">HTML preview</h3><p className="text-muted-foreground text-xs">Static HTML and CSS only. Scripts, remote assets and forms disabled.</p></div>
            <button type="button" aria-label="Close HTML preview" onClick={() => dialog.current?.close()} className="hover:bg-muted rounded p-2"><X className="h-5 w-5"/></button>
          </div>
          <div className="grid h-[min(65dvh,580px)] grid-cols-1 overflow-auto md:grid-cols-2">
            <pre className="!m-0 overflow-auto rounded-none"><code>{source}</code></pre>
            <iframe title="Static HTML visual preview" sandbox="" referrerPolicy="no-referrer" srcDoc={preview} className="h-full min-h-[280px] w-full bg-white"/>
          </div>
        </dialog>
      )}
    </div>
  );
}
