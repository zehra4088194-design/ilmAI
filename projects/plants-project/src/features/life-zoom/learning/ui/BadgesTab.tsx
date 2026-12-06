'use client';
import { useMemo } from 'react';
import { T, tx, useLang } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { BADGES } from '../data/badges';
import { buildStats } from '../lib/stats';
import { BadgeArt } from './BadgeArt';
import { Bar, L, card } from './common';

export function BadgesTab() {
  const lang = useLang();
  const progress = useLZ((s) => s.progress);
  const ctx = useMemo(() => buildStats(progress).ctx, [progress]);
  const earned = new Set(progress.badges);
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-300"><b dir="ltr" className="text-teal-200">{BADGES.filter((b) => earned.has(b.id)).length}/{BADGES.length}</b> <T v={L('badges earned', 'بیج حاصل')} /></p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {BADGES.map((b) => {
          const got = earned.has(b.id);
          const pr = !got ? b.progress?.(ctx) : undefined;
          return (
            <li key={b.id} className={`${card} flex items-center gap-3 ${got ? 'border-amber-300/40 bg-amber-300/10' : ''}`}>
              <BadgeArt badge={b} locked={!got} />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2 font-semibold"><T v={b.title} />{got && <span className="text-xs text-emerald-300">✓ <T v={L('Earned', 'حاصل')} /></span>}</div>
                <p className="text-xs text-slate-300"><T v={b.desc} /></p>
                {pr && pr.max > 0 && (
                  <div className="flex items-center gap-2"><div className="flex-1"><Bar value={pr.cur} max={pr.max} tone="bg-amber-300" label={`${tx(b.title, lang)} ${tx(L('progress', 'پیش رفت'), lang)}`} /></div><span dir="ltr" className="text-[11px] text-slate-400">{pr.cur}/{pr.max}</span></div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
