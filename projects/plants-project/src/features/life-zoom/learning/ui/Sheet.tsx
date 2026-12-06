'use client';
import { lazy, Suspense, useCallback, useEffect, useRef, type KeyboardEvent } from 'react';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { useHost } from '../../core/host';
import { examDeadline, useLearn, type Tab } from '../lib/store';
import { LEARN_MODAL, L, stopKeys, useKeyGuard } from './common';
import { QuizTab } from './QuizTab';
import { LabelTab } from './LabelTab';
import { ProgressTab } from './ProgressTab';
import { BadgesTab } from './BadgesTab';

// Data-heavy tabs are code-split so the 3D app stays light until the student opens them.
const BoardTab = lazy(() => import('./BoardTab').then((m) => ({ default: m.BoardTab })));
const GlossaryTab = lazy(() => import('./GlossaryTab').then((m) => ({ default: m.GlossaryTab })));

const BTN_ID = 'lzl-learn-btn';

const TABS: { id: Tab; icon: string; label: ReturnType<typeof L> }[] = [
  { id: 'quiz', icon: '📝', label: L('Quiz', 'کوئز') },
  { id: 'label', icon: '🏷️', label: L('Label game', 'نام لکھیں') },
  { id: 'board', icon: '🏫', label: L('Board Q&A', 'بورڈ سوال و جواب') },
  { id: 'glossary', icon: '📖', label: L('Glossary', 'لغت') },
  { id: 'progress', icon: '📊', label: L('Progress', 'پیش رفت') },
  { id: 'badges', icon: '🏅', label: L('Badges', 'بیج') },
];

/** Side-menu launcher: learning tools are named before their sheet is opened. */
export function LearnButton() {
  const open = useLZ((s) => s.openModal === LEARN_MODAL);
  const t = useT();
  return (
    <button id={BTN_ID} type="button" className="pointer-events-auto flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[.035] p-3 text-start text-slate-100 transition hover:border-teal-300/25 hover:bg-white/[.065] focus-visible:outline-2 focus-visible:outline-teal-300" aria-haspopup="dialog" aria-expanded={open}
      aria-label={t(L('Learn: quizzes, games, board Q&A, glossary, progress and badges', 'سیکھیں: کوئز، کھیل، بورڈ سوال و جواب، لغت، پیش رفت اور بیج'))}
      onClick={() => useLZ.getState().setOpenModal(open ? null : LEARN_MODAL)}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-200/[.08] text-amber-200" aria-hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5.5C9 3 5 3 3 4v15c3-1.5 6-1 9 1 3-2 6-2.5 9-1V4c-2-1-6-1-9 1.5Zm0 0V20" /></svg></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium"><T v={L('Learn & practise', 'سیکھیں اور مشق کریں')} /></span><span className="mt-1 block text-xs leading-relaxed text-slate-400"><T v={L('Quizzes, label games, notes and progress', 'کوئز، ناموں کے کھیل، نوٹس اور پیش رفت')} /></span></span>
      <span className="shrink-0 text-slate-400" aria-hidden>→</span>
    </button>
  );
}

function Panel({ tab }: { tab: Tab }) {
  switch (tab) {
    case 'quiz': return <QuizTab />;
    case 'label': return <LabelTab />;
    case 'progress': return <ProgressTab />;
    case 'badges': return <BadgesTab />;
    case 'board': return <BoardTab />;
    case 'glossary': return <GlossaryTab />;
  }
}

/** On-demand learning workspace. Focus remains inside while the scene and side menu are covered. */
export function LearnSheet() {
  const open = useLZ((s) => s.openModal === LEARN_MODAL);
  const lang = useLZ((s) => s.lang);
  const tab = useLearn((s) => s.tab);
  const session = useLearn((s) => s.session);
  const host = useHost();
  const hostRef = useRef(host);
  hostRef.current = host;
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const close = useCallback(() => { useLZ.getState().setOpenModal(null); }, []);
  useKeyGuard(open, close);

  // An exam keeps its deadline when another tab, Menu or the browser background hides it.
  const deadline = session && !session.finished ? examDeadline(session) : null;
  const sessionId = session?.id;
  useEffect(() => {
    if (deadline === null) return;
    const finishIfDue = () => {
      const live = useLearn.getState().session;
      if (!live || live.id !== sessionId || live.finished || Date.now() < deadline) return;
      useLearn.getState().finishQuiz().forEach((r) => {
        try { hostRef.current.onEvent?.({ t: 'quiz_answer', ...r }); } catch { /* optional host telemetry */ }
      });
    };
    const timer = window.setTimeout(finishIfDue, Math.max(0, deadline - Date.now()));
    document.addEventListener('visibilitychange', finishIfDue);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', finishIfDue); };
  }, [deadline, sessionId]);

  useEffect(() => {
    if (!open) return;
    ref.current?.focus({ preventScroll: true });
    const trap = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]') ?? [])
        .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
      if (!items.length) { e.preventDefault(); ref.current?.focus(); return; }
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || !items.includes(document.activeElement as HTMLElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !ref.current?.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', trap, true);
    return () => {
      window.removeEventListener('keydown', trap, true);
      if (useLZ.getState().openModal) return;
      const button = document.getElementById(BTN_ID);
      const target = button?.getClientRects().length && !button.closest('[hidden],[inert]') ? button : document.getElementById('lz-menu-trigger');
      target?.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.findIndex((x) => x.id === tab);
    const rtl = lang === 'ur';
    const next = e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') ? i + 1 : e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const n = TABS[(next + TABS.length) % TABS.length]!;
    useLearn.getState().setTab(n.id);
    document.getElementById(`lzl-tab-${n.id}`)?.focus();
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-end justify-center md:items-center md:p-4">
      <div className="absolute inset-0 bg-black/55" aria-hidden onClick={close} />
      <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="lzl-title" dir={lang === 'ur' ? 'rtl' : 'ltr'} lang={lang}
        onKeyDown={(e) => { if (e.key === 'Backspace') e.stopPropagation(); }}
        className="relative flex h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-white/10 bg-slate-950/95 text-slate-100 shadow-2xl outline-none backdrop-blur md:h-[82dvh] md:rounded-3xl">
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-white/25 md:hidden" aria-hidden />
        <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-1 pt-2">
          <h2 id="lzl-title" className="text-lg font-semibold text-teal-200"><span aria-hidden>📚 </span><T v={L('Learn', 'سیکھیں')} /></h2>
          <button type="button" onClick={close} onKeyDown={stopKeys} aria-label={t(L('Close', 'بند کریں'))} className="min-h-11 min-w-11 rounded-full text-xl text-slate-300 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300">✕</button>
        </header>
        <div role="tablist" aria-label={t(L('Learning tools', 'سیکھنے کے اوزار'))} onKeyDown={onTabKey}
          className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 px-3 pb-2">
          {TABS.map((x) => (
            <button key={x.id} id={`lzl-tab-${x.id}`} role="tab" type="button" aria-selected={tab === x.id} aria-controls="lzl-panel" tabIndex={tab === x.id ? 0 : -1}
              onClick={() => useLearn.getState().setTab(x.id)}
              className={`min-h-11 shrink-0 rounded-full px-3 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${tab === x.id ? 'bg-teal-400/25 font-semibold text-teal-100' : 'text-slate-300 hover:bg-white/10'}`}>
              <span aria-hidden>{x.icon} </span><T v={x.label} />
            </button>
          ))}
        </div>
        <div id="lzl-panel" role="tabpanel" aria-labelledby={`lzl-tab-${tab}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 pb-[calc(env(safe-area-inset-bottom)+1rem)] md:px-5">
          <Suspense fallback={<p className="p-6 text-center text-slate-400" role="status"><T v={L('Loading…', 'لوڈ ہو رہا ہے…')} /></p>}>
            <Panel tab={tab} />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
