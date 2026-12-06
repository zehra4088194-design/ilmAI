'use client';
import { useLZ } from '../../core/store';
import { T, useT } from '../../core/i18n';
import { UI } from '../text';

/** Toolbar button that opens the virtual-labs overlay. */
export function LabsButton() {
  const open = useLZ((s) => s.openModal === 'labs');
  const done = useLZ((s) => s.progress.labsDone.length);
  const t = useT();
  return (
    <button
      type="button" className="pointer-events-auto flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[.035] p-3 text-start text-slate-100 transition hover:border-teal-300/25 hover:bg-white/[.065] focus-visible:outline-2 focus-visible:outline-teal-300"
      aria-haspopup="dialog" aria-expanded={open} aria-label={t(UI.labsOpen)}
      onClick={() => useLZ.getState().setOpenModal(open ? null : 'labs')}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-300/[.08] text-sky-200" aria-hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 3h6M10 3v7L4.5 19a1.3 1.3 0 0 0 1.1 2h12.8a1.3 1.3 0 0 0 1.1-2L14 10V3M7 15h10" /></svg></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium"><T v={{ en: 'Virtual labs', ur: 'ورچوئل تجربہ گاہ' }} /></span><span className="mt-1 block text-xs leading-relaxed text-slate-400"><T v={{ en: 'Try five interactive experiments', ur: 'پانچ تعاملی تجربات آزمائیں' }} /></span></span>
      {done > 0 ? <span dir="ltr" className="shrink-0 rounded-md bg-emerald-400/10 px-1.5 py-1 text-[11px] text-emerald-200">{done}/5</span> : <span className="shrink-0 text-slate-400" aria-hidden>→</span>}
    </button>
  );
}
