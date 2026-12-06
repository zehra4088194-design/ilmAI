'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import type { Bi } from '../../core/types';
import { useLZ } from '../../core/store';
import { useHost } from '../../core/host';
import { T, useT } from '../../core/i18n';
import { b } from '../text';
import { LZ_CSS } from '../ui/Controls';

export interface Step { text: Bi; done: boolean }
export interface VivaItem { q: Bi; options: [Bi, Bi, Bi, Bi]; correct: 0 | 1 | 2 | 3; why: Bi }

export const LAB_CSS = `
@keyframes lzRise{0%{transform:translateY(0);opacity:0}15%{opacity:.95}100%{transform:translateY(-52px);opacity:0}}
.lz-bubble{animation:lzRise var(--d,1.6s) linear infinite;animation-delay:var(--dl,0s)}
@keyframes lzPulse{0%,100%{opacity:.55}50%{opacity:1}}
.lz-pulse{animation:lzPulse 1.4s ease-in-out infinite}
[data-lz-lab][data-reduced="true"] .lz-bubble,[data-lz-lab][data-reduced="true"] .lz-pulse{animation:none!important}
@media (prefers-reduced-motion: reduce){.lz-bubble,.lz-pulse{animation:none!important}}
`;

export const btn = (kind: 'primary' | 'ghost' | 'warn' = 'ghost') =>
  `min-h-11 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${kind === 'primary' ? 'border-teal-300/60 bg-teal-400/25 text-teal-50 hover:bg-teal-400/35' : kind === 'warn' ? 'border-amber-300/60 bg-amber-400/20 text-amber-50 hover:bg-amber-400/30' : 'border-white/15 bg-slate-800/70 text-slate-100 hover:bg-slate-700/80'}`;

/** client → SVG user-space coordinates */
export function useSvgPoint(ref: RefObject<SVGSVGElement | null>) {
  return (e: { clientX: number; clientY: number }) => {
    const svg = ref.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX; pt.y = e.clientY;
    const r = pt.matrixTransform(m.inverse());
    return { x: r.x, y: r.y };
  };
}

/** Accessible tappable SVG group (mouse, touch, Enter/Space). */
export function Hot({ label, onAct, children, disabled, className = '' }: { label: string; onAct: () => void; children: ReactNode; disabled?: boolean; className?: string }) {
  const key = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!disabled) onAct(); } };
  return (
    <g role="button" tabIndex={disabled ? -1 : 0} aria-label={label} aria-disabled={disabled} pointerEvents={disabled ? 'none' : 'bounding-box'} onClick={() => !disabled && onAct()} onKeyDown={key} style={{ cursor: disabled ? 'default' : 'pointer', outline: 'none' }} className={`focus-visible:[&>*]:stroke-amber-300 ${className}`}>
      {children}
    </g>
  );
}

export function Note({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'good'; children: ReactNode }) {
  const c = kind === 'warn' ? 'border-amber-300/40 bg-amber-400/10 text-amber-100' : kind === 'good' ? 'border-emerald-300/40 bg-emerald-400/10 text-emerald-100' : 'border-sky-300/30 bg-sky-400/10 text-sky-100';
  return <div role="status" aria-live="polite" className={`rounded-xl border p-2.5 text-xs leading-relaxed ${c}`}>{children}</div>;
}

export function ObsTable({ head, rows }: { head: Bi[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-white/10">
      <table className="w-full min-w-[20rem] text-center text-xs text-slate-200">
        <thead className="bg-slate-800/80 text-slate-300"><tr>{head.map((h, k) => <th key={k} className="p-2 font-medium"><T v={h} /></th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-white/10">{r.map((c, k) => <td key={k} className="p-2">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Viva({ items, answers, setAnswers }: { items: VivaItem[]; answers: (number | null)[]; setAnswers: (a: (number | null)[]) => void }) {
  const t = useT();
  const score = answers.filter((a, k) => a === items[k].correct).length;
  const done = answers.every((a) => a !== null);
  return (
    <div className="space-y-3">
      <div className="text-sm text-slate-300"><T v={b('Viva voce — answer all 5 questions.', 'زبانی امتحان — تمام 5 سوالات کے جواب دیں۔')} /> <span dir="ltr" className="font-mono text-teal-200">{score}/{items.length}</span></div>
      {items.map((it, k) => {
        const a = answers[k];
        return (
          <fieldset key={k} className="rounded-xl border border-white/10 bg-slate-800/50 p-3">
            <legend className="px-1 text-sm font-semibold text-slate-100"><span dir="ltr">{k + 1}. </span><T v={it.q} /></legend>
            <div className="mt-1 grid gap-1.5">
              {it.options.map((o, j) => {
                const picked = a === j, right = it.correct === j;
                const cls = a === null ? 'border-white/15 bg-slate-900/60 hover:bg-slate-700/70' : right ? 'border-emerald-300 bg-emerald-400/20' : picked ? 'border-rose-300 bg-rose-400/20' : 'border-white/10 opacity-60';
                return (
                  <button key={j} disabled={a !== null} aria-label={`${t(o)}`} className={`min-h-11 rounded-lg border px-3 py-2 text-start text-sm text-slate-100 ${cls}`}
                    onClick={() => { const n = [...answers]; n[k] = j; setAnswers(n); }}>
                    <span dir="ltr" className="me-2 font-mono text-xs text-slate-400">{'ABCD'[j]}</span><T v={o} />
                    {a !== null && right && <span aria-hidden> ✓</span>}{picked && !right && <span aria-hidden> ✗</span>}
                  </button>
                );
              })}
            </div>
            {a !== null && <p className="mt-2 text-xs leading-relaxed text-slate-300"><T v={it.why} /></p>}
          </fieldset>
        );
      })}
      {done && <Note kind={score >= 4 ? 'good' : 'info'}><T v={b(`Score ${score}/5. ${score >= 4 ? 'Excellent!' : 'Re-read the result tab and try the experiment again.'}`, `اسکور ${score}/5۔ ${score >= 4 ? 'شاباش!' : 'نتیجے کا حصہ دوبارہ پڑھیں اور تجربہ دوبارہ کریں۔'}`)} /></Note>}
    </div>
  );
}

type Tab = 'aim' | 'do' | 'obs' | 'res' | 'viva';
const TAB_LABEL: Record<Tab, Bi> = {
  aim: b('Aim & apparatus', 'مقصد اور آلات'), do: b('Experiment', 'تجربہ'), obs: b('Observations', 'مشاہدات'), res: b('Result', 'نتیجہ'), viva: b('Viva', 'زبانی سوالات'),
};

export interface FrameProps {
  id: string; icon: string; title: Bi; aim: Bi; principle: Bi; apparatus: { icon: string; label: Bi }[]; steps: Step[];
  practical: ReactNode; observations: ReactNode; result: ReactNode; finished: boolean; viva: VivaItem[]; onBack: () => void;
}
export function LabFrame(p: FrameProps) {
  const [tab, setTab] = useState<Tab>('aim');
  const [answers, setAnswers] = useState<(number | null)[]>(() => p.viva.map(() => null));
  const done = useLZ((s) => s.progress.labsDone.includes(p.id));
  const reduced = useLZ((s) => s.reducedMotion);
  const host = useHost();
  const fired = useRef(false);
  const allAnswered = answers.every((a) => a !== null);
  useEffect(() => {
    if (p.finished && allAnswered && !fired.current) {
      fired.current = true;
      if (!useLZ.getState().progress.labsDone.includes(p.id)) { useLZ.getState().completeLab(p.id); host.onEvent?.({ t: 'lab_done', labId: p.id }); }
    }
  }, [p.finished, allAnswered, p.id, host]);
  const cur = p.steps.findIndex((s) => !s.done);
  const tabs: Tab[] = ['aim', 'do', 'obs', 'res', 'viva'];
  return (
    <div data-lz-lab={p.id} data-reduced={reduced} className="flex h-full min-h-0 flex-col">
      <style>{LAB_CSS + LZ_CSS}</style>
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <button className={btn()} onClick={p.onBack} aria-label="Back to labs">↩</button>
        <span aria-hidden className="text-2xl">{p.icon}</span>
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-teal-100"><T v={p.title} /></h2>
        {done && <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-xs text-emerald-100">✓ <T v={b('Completed', 'مکمل')} /></span>}
      </div>
      <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-white/10 px-2 pt-1.5">
        {tabs.map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)} className={`min-h-11 shrink-0 rounded-t-xl px-3.5 text-sm font-medium ${tab === x ? 'bg-slate-800 text-teal-200' : 'text-slate-300 hover:bg-slate-800/50'}`}>
            <T v={TAB_LABEL[x]} />{x === 'res' && !p.finished && <span aria-hidden> 🔒</span>}
          </button>
        ))}
      </div>
      <div className="lz-scroll min-h-0 flex-1 overflow-y-auto bg-slate-800/40 p-3">
        {tab === 'aim' && (
          <div className="space-y-3">
            <section><h3 className="text-xs uppercase tracking-wide text-teal-200/80"><T v={b('Aim', 'مقصد')} /></h3><p className="mt-1 text-sm text-slate-100"><T v={p.aim} /></p></section>
            <section><h3 className="text-xs uppercase tracking-wide text-teal-200/80"><T v={b('Principle', 'اصول')} /></h3><p className="mt-1 text-sm text-slate-200"><T v={p.principle} /></p></section>
            <section>
              <h3 className="text-xs uppercase tracking-wide text-teal-200/80"><T v={b('Apparatus & materials', 'آلات اور اشیا')} /></h3>
              <ul className="mt-1.5 grid gap-1.5 sm:grid-cols-2">{p.apparatus.map((a, k) => <li key={k} className="flex items-center gap-2 rounded-lg bg-slate-900/50 p-2 text-sm text-slate-100"><span aria-hidden className="text-lg">{a.icon}</span><T v={a.label} /></li>)}</ul>
            </section>
            <button className={btn('primary')} onClick={() => setTab('do')}>▶︎ <T v={b('Start the experiment', 'تجربہ شروع کریں')} /></button>
          </div>
        )}
        {tab === 'do' && (
          <div className="space-y-3">
            {/* S11: only the CURRENT step is shown up-front so the apparatus is visible without scrolling; the full list is one tap away */}
            <div className="flex items-start gap-2 rounded-xl bg-amber-400/15 px-3 py-2 text-sm leading-snug text-amber-50 ring-1 ring-amber-300/50" aria-live="polite">
              <span dir="ltr" className="shrink-0 rounded-full bg-amber-300/25 px-2 py-0.5 font-mono text-xs">{cur === -1 ? '✓' : `${cur + 1}/${p.steps.length}`}</span>
              <span>{cur === -1 ? <T v={b('All steps done', 'تمام مراحل مکمل')} /> : <T v={p.steps[cur]!.text} />}</span>
            </div>
            {p.practical}
            <details className="rounded-xl bg-slate-900/40 px-2 py-1.5">
              <summary className="cursor-pointer select-none text-xs font-medium text-teal-200"><T v={b('All steps', 'تمام مراحل')} /></summary>
            <ol className="mt-1 space-y-1" aria-label="Procedure">
              {p.steps.map((s, k) => (
                <li key={k} className={`flex gap-2 rounded-lg px-2 py-1.5 text-xs leading-snug ${s.done ? 'text-emerald-200' : k === cur ? 'bg-amber-400/15 text-amber-50 ring-1 ring-amber-300/50' : 'text-slate-400'}`} aria-current={k === cur ? 'step' : undefined}>
                  <span dir="ltr" className="w-5 shrink-0 text-end font-mono">{s.done ? '✓' : k + 1}</span><span><T v={s.text} /></span>
                </li>
              ))}
            </ol>
            </details>
            {p.finished && <Note kind="good"><T v={b('Experiment finished! Check the Observations and Result tabs, then answer the viva questions.', 'تجربہ مکمل! مشاہدات اور نتیجے کے ٹیب دیکھیں، پھر زبانی سوالات حل کریں۔')} /></Note>}
          </div>
        )}
        {tab === 'obs' && <div className="space-y-3">{p.observations}</div>}
        {tab === 'res' && (p.finished ? <div className="space-y-3">{p.result}</div> : <Note kind="warn"><T v={b('Finish the experiment first — the result unlocks when every step is done.', 'پہلے تجربہ مکمل کریں — تمام مراحل کے بعد نتیجہ کھلے گا۔')} /></Note>)}
        {tab === 'viva' && <Viva items={p.viva} answers={answers} setAnswers={setAnswers} />}
      </div>
    </div>
  );
}
