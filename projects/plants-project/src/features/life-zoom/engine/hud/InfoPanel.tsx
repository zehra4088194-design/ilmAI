'use client';
import { useEffect, useRef, useState } from 'react';
import { getLevel, getNode } from '../../core/registry';
import type { LevelId } from '../../core/types';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { useHost } from '../../core/host';
import { chem } from '../kit/Chem';
import { KIND_ICON, KIND_LABEL, S } from '../strings';
import { glass } from './ui';
import { exploreNode } from '../../exploration/navigation';

type Tab = 'overview' | 'facts' | 'formula';

/** Selected-object details, optionally embedded in the single side menu. */
export function InfoPanel({ embedded = false }: { embedded?: boolean }) {
  const t = useT();
  const host = useHost();
  const [ask, setAsk] = useState({ q: '', a: '', busy: false });
  const lang = useLZ((s) => s.lang);
  const depth = useLZ((s) => s.depth);
  const focused = useLZ((s) => s.focusedNode);
  const node = focused ? getNode(focused) : undefined;
  const [tab, setTab] = useState<Tab>('overview');
  const [open, setOpen] = useState(true);
  const drag = useRef<number | null>(null);
  const request = useRef(0);

  useEffect(() => {
    request.current++;
    setTab('overview'); setAsk({ q: '', a: '', busy: false });
    const wide = window.matchMedia('(min-width: 1101px)');
    const fit = () => setOpen(embedded || wide.matches);
    fit(); wide.addEventListener('change', fit);
    return () => wide.removeEventListener('change', fit);
  }, [focused, lang, depth, embedded, host.askTutor]);
  useEffect(() => () => { request.current++; }, []);

  if (!node) return null;
  const adv = depth === 'advanced' ? node.card.advanced : undefined;
  const summary = adv?.summary ?? node.card.summary;
  const facts = adv?.facts ?? node.card.facts;
  const formula = adv?.formula ?? node.card.formula;
  const tabs: Tab[] = formula ? ['overview', 'facts', 'formula'] : ['overview', 'facts'];
  const active: Tab = tabs.includes(tab) ? tab : 'overview';
  const target = node.zoomTo ? getLevel(node.zoomTo) : undefined;
  let notesUrl: string | null = null;
  try { notesUrl = host.notesUrlFor?.(node.id, lang) ?? null; } catch { /* A host link lookup must not break the selected object. */ }
  const dir = lang === 'ur' ? 'rtl' : 'ltr';
  const TL: Record<Tab, typeof S.overview> = { overview: S.overview, facts: S.facts, formula: S.formula };

  async function send() {
    const q = ask.q.trim();
    if (!q || !host.askTutor) return;
    const token = ++request.current;
    setAsk((a) => ({ ...a, busy: true, a: '' }));
    try {
      const a = await host.askTutor({ nodeId: node!.id, levelId: node!.id.split('.')[0] as LevelId, question: q, lang, depth });
      if (request.current === token) setAsk({ q, a, busy: false });
    } catch { if (request.current === token) setAsk({ q, a: t(S.tutorErr), busy: false }); }
  }

  return (
    <section
      aria-label={t(node.label)}
      dir={dir}
      lang={lang}
      className={embedded ? 'lz-info lzm-info' : `${glass} lz-info lz-pop flex w-full flex-col overflow-hidden rounded-b-none md:w-[22rem] md:rounded-2xl xl:w-[24rem]`}
    >
      {/* handle + header */}
      {!embedded && <div
        className="flex touch-none items-center gap-2 px-3 pt-2 min-[1101px]:hidden"
        onPointerDown={(e) => { drag.current = e.clientY; }}
        onPointerUp={(e) => {
          if (drag.current == null) return;
          const dy = e.clientY - drag.current; drag.current = null;
          if (dy > 36) setOpen(false); else if (dy < -36) setOpen(true);
        }}
      >
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={t(open ? S.collapse : S.expand)}
          className="mx-auto h-1.5 w-12 rounded-full bg-white/30 py-2 bg-clip-content focus-visible:outline-2 focus-visible:outline-teal-300" />
      </div>}
      <header className="flex items-start gap-2 px-4 pb-2 pt-2">
        <span aria-hidden className="mt-0.5 text-xl">{KIND_ICON[node.kind]}</span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-snug text-teal-100"><T v={node.label} /></h2>
          <p className="text-xs text-slate-400"><T v={KIND_LABEL[node.kind]} />{node.card.sizeLabel ? <> · <span dir="ltr" className="font-mono text-amber-300">{node.card.sizeLabel}</span></> : null}</p>
        </div>
        <button type="button" onClick={() => useLZ.getState().focusNode(null)} aria-label={t(S.close)} title={t(S.close)}
          className="grid min-h-10 min-w-10 place-items-center rounded-full text-slate-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300">✕</button>
      </header>

      {open && (
        <>
          <div role="tablist" aria-label={t(node.label)} className="flex gap-1 px-3" onKeyDown={(e) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
            e.preventDefault();
            const i = tabs.indexOf(active);
            const forward = e.key === (lang === 'ur' ? 'ArrowLeft' : 'ArrowRight');
            const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (forward ? 1 : -1) + tabs.length) % tabs.length;
            setTab(tabs[next]); document.getElementById(`lz-tab-${tabs[next]}`)?.focus();
          }}>
            {tabs.map((k) => (
              <button key={k} role="tab" type="button" id={`lz-tab-${k}`} tabIndex={active === k ? 0 : -1} aria-selected={active === k} aria-controls="lz-tabpanel" onClick={() => setTab(k)}
                className={`min-h-10 flex-1 rounded-full px-3 text-sm focus-visible:outline-2 focus-visible:outline-teal-300 ${active === k ? 'bg-teal-400/25 text-teal-100' : 'text-slate-400 hover:bg-white/5'}`}>
                <T v={TL[k]} />
              </button>
            ))}
          </div>
          <div id="lz-tabpanel" role="tabpanel" aria-labelledby={`lz-tab-${active}`} tabIndex={0}
            className="lz-thin-scroll max-h-[30dvh] overflow-y-auto overscroll-contain px-4 py-3 text-sm leading-relaxed text-slate-200 md:max-h-[44dvh]">
            {active === 'overview' && (
              <div className="space-y-3">
                <p><T v={summary} /></p>
                <div className="rounded-xl bg-white/5 p-3">
                  <div className="mb-1 text-[11px] uppercase tracking-wide text-amber-300"><T v={S.role} /></div>
                  <p><T v={node.card.role} /></p>
                </div>
                {node.card.boardTags && node.card.boardTags.length > 0 && (
                  <div dir="ltr" className="flex flex-wrap gap-1">
                    {node.card.boardTags.map((b) => <span key={b} className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[11px] text-sky-200">{b}</span>)}
                  </div>
                )}
              </div>
            )}
            {active === 'facts' && (
              <ul className="list-disc space-y-2 ps-5 marker:text-teal-300">
                {facts.map((f, i) => <li key={i}><T v={f} /></li>)}
              </ul>
            )}
            {active === 'formula' && formula && (
              <div dir="ltr" className="overflow-x-auto rounded-xl bg-slate-950/60 p-3 text-center font-mono text-base text-amber-100">{chem(formula)}</div>
            )}
          </div>
          {(notesUrl || host.askTutor) && (
            <div className="space-y-2 px-4 pb-2">
              {notesUrl && (
                <a href={notesUrl} target="_blank" rel="noopener noreferrer"
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-white/20 px-4 text-sm text-slate-100 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300">
                  <span aria-hidden>📘</span><T v={S.notes} />
                </a>
              )}
              {host.askTutor && (
                <div className="rounded-xl bg-white/5 p-2">
                  <label className="mb-1 block text-[11px] uppercase tracking-wide text-amber-300" htmlFor="lz-ask"><T v={S.askTutor} /></label>
                  <div className="flex gap-2">
                    <input id="lz-ask" value={ask.q} onChange={(e) => { request.current++; setAsk({ q: e.target.value, a: '', busy: false }); }} dir="auto"
                      onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && ask.q.trim() && !ask.busy) void send(); }}
                      className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/15 bg-slate-950/60 px-3 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-teal-300" />
                    <button type="button" disabled={ask.busy || !ask.q.trim()} onClick={() => void send()}
                      className="min-h-11 rounded-full bg-teal-400 px-4 text-sm font-medium text-slate-950 disabled:opacity-50"><T v={S.send} /></button>
                  </div>
                  {ask.busy && <p className="mt-2 text-xs text-slate-400" role="status"><T v={S.thinking} /></p>}
                  {ask.a && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-100" dir="auto" aria-live="polite">{ask.a}</p>}
                </div>
              )}
            </div>
          )}
          {node.zoomTo && (
            <div className="px-4 pb-4 pt-1">
              <button type="button" onClick={() => exploreNode(node.id)}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-teal-400 to-sky-400 px-4 text-sm font-semibold text-slate-950 transition active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                <span aria-hidden>↘</span><T v={{ en: 'Go inside', ur: 'اندر جائیں' }} />{target ? <span className="font-normal">· <T v={target.title} /></span> : null}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
