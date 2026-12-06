'use client';
import { useEffect, useRef, useState } from 'react';
import { useLZ } from '../../core/store';
import { T, useT } from '../../core/i18n';
import { b } from '../text';
import { Chromatography } from './Chromatography';
import { Engelmann } from './Engelmann';
import { Ingenhousz } from './Ingenhousz';
import { LimitingLab } from './LimitingLab';
import { Sachs } from './Sachs';

import { LABS, type LabId } from './catalog';
import { useModuleNavigation } from '../../exploration/moduleNavigation';

/** Overlay modal (DOM/SVG only — never a second WebGL canvas). Opens when store.openModal === 'labs'. */
export function LabsOverlay() {
  const open = useLZ((s) => s.openModal === 'labs');
  const done = useLZ((s) => s.progress.labsDone);
  const lang = useLZ((s) => s.lang);
  const [lab, setLab] = useState<LabId | null>(null);
  const requestedLab = useModuleNavigation((s) => s.lab);
  const t = useT();
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const close = () => { useLZ.getState().setOpenModal(null); };
  const labRef = useRef<LabId | null>(null);
  labRef.current = lab;
  useEffect(() => {
    if (!open || !requestedLab) return;
    setLab(requestedLab.id);
    useModuleNavigation.getState().consumeLab(requestedLab.key);
  }, [open, requestedLab]);
  useEffect(() => {
    if (!open) { setLab(null); return; }
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      if (useLZ.getState().openModal) return;
      const canRestore = previous && previous !== document.body && previous !== document.documentElement
        && previous.tabIndex >= 0 && !previous.matches(':disabled')
        && previous.isConnected && previous.getClientRects().length > 0 && !previous.closest('[hidden],[inert]');
      const target = canRestore ? previous : document.getElementById('lz-menu-trigger');
      target?.focus({ preventScroll: true });
    };
  }, [open]);
  useEffect(() => {
    // Switching experiments removes the activated card/back button; keep focus in the workspace.
    if (open && !dialogRef.current?.contains(document.activeElement)) closeRef.current?.focus({ preventScroll: true });
  }, [lab, open]);
  // The app binds global Escape/Backspace → "zoom back". While the labs are open we intercept both at window-capture level
  // (works wherever focus is); default actions (deleting a typed character) are untouched.
  useEffect(() => {
    if (!open) return;
    const h = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); if (labRef.current) setLab(null); else useLZ.getState().setOpenModal(null); }
      else if (e.key === 'Backspace') e.stopPropagation();
      else if (e.key === 'Tab') {
        const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]') ?? [])
          .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[hidden],[inert]'));
        if (!items.length) { e.preventDefault(); dialogRef.current?.focus(); return; }
        const first = items[0], last = items[items.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey && (active === first || !active || !items.includes(active))) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && (active === last || !active || !items.includes(active))) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [open]);
  if (!open) return null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-stretch justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div ref={dialogRef} role="dialog" tabIndex={-1} aria-modal="true" aria-label={t(b('Virtual labs', 'ورچوئل لیبز'))} className="flex h-full w-full max-w-4xl flex-col overflow-hidden border-white/15 bg-slate-950 text-slate-100 shadow-2xl outline-none sm:h-[min(48rem,94vh)] sm:rounded-2xl sm:border">
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
          <span aria-hidden className="text-xl">🧪</span>
          <h1 className="flex-1 text-lg font-semibold text-teal-200"><T v={b('Virtual labs', 'ورچوئل لیبز')} /></h1>
          <button className="min-h-11 rounded-xl border border-white/15 bg-slate-800/70 px-3 text-sm hover:bg-slate-700" onClick={() => useLZ.getState().setLang(lang === 'en' ? 'ur' : 'en')}>{lang === 'en' ? 'اردو' : 'English'}</button>
          <button ref={closeRef} className="min-h-11 min-w-11 rounded-xl border border-white/15 bg-slate-800/70 px-3 text-lg hover:bg-slate-700" aria-label={t(b('Close labs', 'لیبز بند کریں'))} onClick={close}>✕</button>
        </div>
        <div className="min-h-0 flex-1">
          {lab === null && (
            <div className="lz-scroll h-full overflow-y-auto p-3">
              <p className="mb-3 text-sm text-slate-300"><T v={b('Five classic experiments you perform yourself: follow the steps, fill the observation table, read the graph, write the conclusion and answer the viva questions.', 'پانچ کلاسیکی تجربات جو آپ خود کرتے ہیں: مراحل پر عمل کریں، مشاہداتی جدول بھریں، گراف دیکھیں، نتیجہ لکھیں اور زبانی سوالات حل کریں۔')} /></p>
              <div className="grid gap-3 sm:grid-cols-2">
                {LABS.map((l, k) => {
                  const ok = done.includes(l.id);
                  return (
                    <button key={l.id} onClick={() => setLab(l.id)} className="min-h-24 rounded-2xl border border-white/10 bg-slate-800/60 p-3 text-start transition-colors hover:border-teal-300/50 hover:bg-slate-800">
                      <div className="flex items-center gap-2"><span aria-hidden className="text-2xl">{l.icon}</span><span dir="ltr" className="rounded-full bg-slate-700 px-2 text-[10px] text-slate-300">{k + 1}/5 · {l.tag}</span>{ok && <span className="ms-auto rounded-full bg-emerald-400/20 px-2 text-xs text-emerald-100">✓</span>}</div>
                      <div className="mt-1.5 text-sm font-semibold text-white"><T v={l.title} /></div>
                      <div className="mt-1 text-xs leading-relaxed text-slate-400"><T v={l.blurb} /></div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {lab === 'ingenhousz' && <Ingenhousz onBack={() => setLab(null)} />}
          {lab === 'sachs' && <Sachs onBack={() => setLab(null)} />}
          {lab === 'engelmann' && <Engelmann onBack={() => setLab(null)} />}
          {lab === 'chromatography' && <Chromatography onBack={() => setLab(null)} />}
          {lab === 'limiting-factors' && <LimitingLab onBack={() => setLab(null)} />}
        </div>
      </div>
    </div>
  );
}
