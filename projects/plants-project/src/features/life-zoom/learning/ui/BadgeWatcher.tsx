'use client';
import { useEffect, useMemo } from 'react';
import { useHost } from '../../core/host';
import { T, tx, useLang } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { BADGE_BY_ID } from '../data/badges';
import { newlyEarned } from '../lib/stats';
import { useLearn } from '../lib/store';
import { BadgeArt } from './BadgeArt';
import { L, LEARN_MODAL } from './common';

const CONFETTI = ['#2dd4bf', '#fbbf24', '#f472b6', '#38bdf8', '#a78bfa', '#fb923c'];

function Confetti() {
  // Deterministic burst (no Math.random during render): 14 small pieces flying outward from the toast.
  const bits = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2;
    return { dx: Math.cos(a) * (70 + (i % 3) * 18), dy: Math.sin(a) * (50 + (i % 4) * 14) - 14, c: CONFETTI[i % CONFETTI.length]!, d: (i % 5) * 0.04, r: i % 2 ? 'circle' : 'square' };
  }), []);
  return (
    <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0">
      {bits.map((b, i) => (
        <i key={i} className="lzl-bit" style={{ background: b.c, borderRadius: b.r === 'circle' ? '9999px' : '2px', animationDelay: `${b.d}s`, ['--dx' as string]: `${b.dx}px`, ['--dy' as string]: `${b.dy}px` }} />
      ))}
    </span>
  );
}

function Toast({ id, badgeId }: { id: number; badgeId: string }) {
  const lang = useLang();
  const reduced = useLZ((s) => s.reducedMotion);
  const badge = BADGE_BY_ID[badgeId];
  useEffect(() => {
    const t = window.setTimeout(() => useLearn.getState().dismissToast(id), 6000);
    return () => window.clearTimeout(t);
  }, [id]);
  if (!badge) return null;
  return (
    <div className="pointer-events-auto relative flex items-center gap-3 rounded-2xl border border-amber-300/50 bg-slate-900/95 px-3 py-2 shadow-xl backdrop-blur lzl-pop" style={{ animation: reduced ? 'none' : undefined }}>
      {!reduced && <Confetti />}
      <BadgeArt badge={badge} size={44} />
      <div className="text-sm">
        <div className="text-xs uppercase tracking-wide text-amber-300"><T v={L('New badge!', 'نیا بیج!')} /></div>
        <div className="font-semibold text-slate-100"><T v={badge.title} /></div>
      </div>
      <button type="button" aria-label={tx(L('Dismiss', 'بند کریں'), lang)} className="min-h-11 min-w-11 text-slate-400 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300" onClick={() => useLearn.getState().dismissToast(id)}>✕</button>
    </div>
  );
}

/** Overlay slot (always mounted): awards badges whenever progress changes and celebrates with a toast + subtle CSS confetti. */
export function BadgeWatcher() {
  const host = useHost();
  const progress = useLZ((s) => s.progress);
  const lang = useLZ((s) => s.lang);
  const sheetOpen = useLZ((s) => s.openModal === LEARN_MODAL);
  const toasts = useLearn((s) => s.toasts);

  useEffect(() => {
    if (!useLZ.persist.hasHydrated()) return; // wait for stored progress so earlier badges are not re-announced
    const fresh = newlyEarned(useLZ.getState().progress);
    if (!fresh.length) return;
    const lz = useLZ.getState();
    for (const id of fresh) {
      if (useLZ.getState().progress.badges.includes(id)) continue;
      lz.awardBadge(id);
      useLearn.getState().pushToast(id);
      try { host.onEvent?.({ t: 'badge', badgeId: id }); } catch { /* optional host telemetry must not interrupt awards */ }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  return (
    <>
      <style>{`
        .lzl-bit{position:absolute;width:7px;height:7px;opacity:0;animation:lzl-burst 1.4s ease-out forwards}
        @keyframes lzl-burst{0%{opacity:1;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.4) rotate(220deg)}}
        .lzl-pop{animation:lzl-pop .35s ease-out}
        @keyframes lzl-pop{0%{opacity:0;transform:translateY(-10px) scale(.95)}100%{opacity:1;transform:none}}
        @media (prefers-reduced-motion: reduce){.lzl-bit,.lzl-pop{animation:none}}
      `}</style>
      {toasts.length > 0 && (
        <div role="status" aria-live="polite" dir={lang === 'ur' ? 'rtl' : 'ltr'} className={`absolute inset-x-0 flex flex-col items-center gap-2 px-3 ${sheetOpen ? 'top-2' : 'top-16'} z-30`}>
          {toasts.map((t) => <Toast key={t.id} id={t.id} badgeId={t.badgeId} />)}
        </div>
      )}
    </>
  );
}
