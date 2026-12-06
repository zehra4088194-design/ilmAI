'use client';
/** L04 local UI: tiny zustand store for scene toggles + the DOM control panel (rendered via <Html> inside the Canvas). */
import { useState, type ReactNode } from 'react';
import { create } from 'zustand';
import { useLZ, useSimOutputs } from '../../engine/kit';
import { effectiveLight } from './util';
import { SceneControls } from '../../exploration/SceneControls';

interface S {
  explode: boolean; slice: number; labels: boolean; why: boolean;
  light: boolean; gas: boolean; transport: boolean;
  patch: (p: Partial<Omit<S, 'patch'>>) => void;
}
export const useL04 = create<S>()((set) => ({
  explode: false, slice: 0, labels: false, why: false, light: true, gas: true, transport: true,
  patch: (p) => set(p),
}));

const LEG: { c: string; en: string; ur: string; shape?: 'dia' }[] = [
  { c: '#fff4c2', en: 'Photons (light)', ur: 'فوٹان (روشنی)' },
  { c: '#a5a3c9', en: 'CO₂ (in)', ur: 'CO₂ (اندر)' },
  { c: '#fb7185', en: 'O₂ (out)', ur: 'O₂ (باہر)' },
  { c: '#bae6fd', en: 'Water vapour (out)', ur: 'آبی بخارات (باہر)' },
  { c: '#38bdf8', en: 'Water in xylem', ur: 'زائلم میں پانی' },
  { c: '#fef3c7', en: 'Sugar in phloem', ur: 'فلوئم میں شکر', shape: 'dia' },
];

const chip = (on: boolean) =>
  `pointer-events-auto min-h-[44px] rounded-full border px-3 py-1.5 text-xs backdrop-blur ${on ? 'border-teal-300/70 bg-teal-400/25 text-teal-100' : 'border-white/15 bg-slate-900/70 text-slate-200 hover:bg-slate-800'}`;

export function L04Overlay() {
  const lang = useLZ((s) => s.lang);
  const sim = useLZ((s) => s.sim);
  const out = useSimOutputs();
  const st = useL04();
  const [open, setOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth >= 700));
  const ur = lang === 'ur';
  const t = (en: string, u: string) => (ur ? u : en);
  const light = Math.round(effectiveLight(sim.lightPct, sim.autoDayNight, sim.hourOfDay) * 100);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return (
    <div
      className={`${ur ? 'lz-ur' : ''} pointer-events-none absolute left-10 top-[112px] md:left-3 md:top-[88px] w-[min(19rem,78vw)] text-slate-100`}
      dir={ur ? 'rtl' : 'ltr'} lang={lang}
      onPointerDown={stop} onPointerUp={stop} onClick={stop} onWheel={stop}
    >
      <button className={chip(open)} aria-expanded={open} aria-label={t('Leaf controls', 'پتے کے کنٹرول')} onClick={() => setOpen(!open)}>
        🍃 {t('Leaf controls', 'پتے کے کنٹرول')} {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="pointer-events-auto mt-2 max-h-[calc(100dvh-290px)] overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/75 p-3 text-xs backdrop-blur">
          <div className="flex flex-wrap gap-1.5">
            <button className={chip(st.explode)} aria-pressed={st.explode} onClick={() => st.patch({ explode: !st.explode })}>{t('Exploded layers', 'تہیں الگ الگ')}</button>
            <button className={chip(st.labels)} aria-pressed={st.labels} onClick={() => st.patch({ labels: !st.labels })}>{t('Labels', 'نام')}</button>
            <button className={chip(st.light)} aria-pressed={st.light} onClick={() => st.patch({ light: !st.light })}>☀︎ {t('Light', 'روشنی')}</button>
            <button className={chip(st.gas)} aria-pressed={st.gas} onClick={() => st.patch({ gas: !st.gas })}>{t('Gases', 'گیسیں')}</button>
            <button className={chip(st.transport)} aria-pressed={st.transport} onClick={() => st.patch({ transport: !st.transport })}>{t('Water & sugar', 'پانی اور شکر')}</button>
            <button className={chip(st.why)} aria-pressed={st.why} onClick={() => st.patch({ why: !st.why })}>❓ {t('Why this layout?', 'یہ ترتیب کیوں؟')}</button>
          </div>
          <label className="mt-3 block">
            <span className="flex justify-between text-slate-300"><span>{t('Depth slice (front → back)', 'گہرائی کا سلائس (آگے ← پیچھے)')}</span><span dir="ltr">{Math.round(st.slice * 100)}%</span></span>
            <input type="range" min={0} max={0.95} step={0.01} value={st.slice} onChange={(e) => st.patch({ slice: Number(e.target.value) })}
              aria-label={t('Depth slice', 'گہرائی کا سلائس')} className="mt-1 h-8 w-full accent-teal-300" />
          </label>
          {st.why && (
            <div className="mt-2 rounded-lg bg-black/30 p-2 leading-relaxed text-slate-200">
              <p>{t('Top: thick wax cuticle + transparent epidermis → less water loss, light passes. Palisade sits just under it to catch the light first.', 'اوپر: موٹی موم والی کیوٹیکل اور شفاف بشرہ ← پانی کا کم ضیاع اور روشنی کا گزر۔ پیلی سیڈ تہ اس کے نیچے ہے تاکہ روشنی سب سے پہلے پکڑے۔')}</p>
              <p className="mt-1">{t('Bottom: shaded and cooler, so most stomata sit here — gas exchange with less evaporation.', 'نیچے: سایہ دار اور ٹھنڈی سطح، اس لیے زیادہ تر روزنے یہیں ہیں ← گیسوں کا تبادلہ، کم تبخیر کے ساتھ۔')}</p>
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-300">
            <span>{t('Stomata open', 'روزن کھلے')}: <b dir="ltr" className="text-teal-200">{Math.round(out.stomatalOpenness * 100)}%</b></span>
            <span>{t('Light', 'روشنی')}: <b dir="ltr" className="text-amber-200">{light}%</b></span>
            <span>{t('Net rate', 'خالص شرح')}: <b dir="ltr" className="text-emerald-200">{out.netRate.toFixed(1)}</b></span>
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-300" aria-label={t('Colour legend', 'رنگوں کی فہرست')}>
            {LEG.map((l) => (
              <li key={l.en} className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: l.c, borderRadius: l.shape ? 1 : 999, transform: l.shape ? 'rotate(45deg)' : undefined, boxShadow: `0 0 6px ${l.c}` }} />
                {t(l.en, l.ur)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Existing scene options are hosted by the shared side menu. */
export function DomOverlay({ children }: { children: ReactNode }) {
  return <SceneControls>{children}</SceneControls>;
}
