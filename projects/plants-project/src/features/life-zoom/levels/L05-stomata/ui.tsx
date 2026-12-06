'use client';
/** L05 local UI: scene toggles + mechanism-story state (tiny zustand store) and the DOM control panel. */
import { useEffect, useState, type ReactNode } from 'react';
import { create } from 'zustand';
import type { Bi } from '../../core/types';
import { useLZ, useSimOutputs } from '../../engine/kit';
import { effectiveLight } from './util';
import { SceneControls } from '../../exploration/SceneControls';

export type Mode = 'live' | 'open' | 'close';
interface S {
  grass: boolean; labels: boolean; fibrils: boolean; gas: boolean; ions: boolean;
  mode: Mode; stage: number; playing: boolean;
  live: { T: number; o: number; K: number };
  patch: (p: Partial<Omit<S, 'patch'>>) => void;
}
export const useL05 = create<S>()((set) => ({
  grass: false, labels: false, fibrils: true, gas: true, ions: true,
  mode: 'live', stage: 0, playing: false, live: { T: 0.5, o: 0.5, K: 0.5 },
  patch: (p) => set(p),
}));

const b = (en: string, ur: string): Bi => ({ en, ur });
export const STORY: Record<'open' | 'close', { title: Bi; steps: { h: Bi; d: Bi }[] }> = {
  open: {
    title: b('How a stoma opens (light)', 'روزن کیسے کھلتا ہے (روشنی میں)'),
    steps: [
      { h: b('1 · Blue light arrives', '1 · نیلی روشنی پہنچتی ہے'), d: b('Blue-light receptors (phototropins) in the guard-cell membrane detect the light.', 'محافظ خلیے کی جھلی میں نیلی روشنی کے ریسیپٹر (فوٹوٹروپن) روشنی کو محسوس کرتے ہیں۔') },
      { h: b('2 · H⁺-ATPase pumps H⁺ out', '2 · H⁺-ATPase، H⁺ باہر پمپ کرتا ہے'), d: b('The pump uses ATP to push protons out, so the inside becomes strongly negative.', 'پمپ ATP سے پروٹان باہر دھکیلتا ہے، اس لیے اندر کا حصہ بہت منفی ہو جاتا ہے۔') },
      { h: b('3 · K⁺ (and Cl⁻ / malate) flow in', '3 · K⁺ (اور Cl⁻ / میلیٹ) اندر آتے ہیں'), d: b('K⁺ enters through channels; Cl⁻ and malate balance the charge. The cell’s solute level rises.', 'K⁺ نالیوں سے داخل ہوتے ہیں؛ Cl⁻ اور میلیٹ بار متوازن کرتے ہیں۔ خلیے میں محلول کی مقدار بڑھتی ہے۔') },
      { h: b('4 · Water enters by osmosis', '4 · پانی تناضح سے داخل ہوتا ہے'), d: b('More solute inside lowers water potential, so water flows in from neighbouring cells.', 'اندر زیادہ محلول آبی پوٹینشل کم کرتا ہے، اس لیے ہمسایہ خلیات سے پانی آتا ہے۔') },
      { h: b('5 · Turgor rises', '5 · ٹرگر بڑھتا ہے'), d: b('The cell swells. Thick inner wall + radial microfibrils make it bow outward.', 'خلیہ پھولتا ہے۔ موٹی اندرونی دیوار اور رداس رخ ریشے اسے باہر کی طرف موڑتے ہیں۔') },
      { h: b('6 · The pore opens', '6 · سوراخ کھل جاتا ہے'), d: b('CO₂ diffuses in; O₂ and water vapour diffuse out.', 'CO₂ اندر پھیلتی ہے؛ O₂ اور آبی بخارات باہر نکلتے ہیں۔') },
    ],
  },
  close: {
    title: b('How a stoma closes (drought)', 'روزن کیسے بند ہوتا ہے (خشک سالی میں)'),
    steps: [
      { h: b('1 · ABA signal arrives', '1 · ABA کا اشارہ پہنچتا ہے'), d: b('Water stress raises the hormone abscisic acid (ABA) around the guard cells.', 'پانی کی کمی محافظ خلیات کے گرد ہارمون ایبسیسک ایسڈ (ABA) بڑھاتی ہے۔') },
      { h: b('2 · ABA binds its receptor', '2 · ABA اپنے ریسیپٹر سے جڑتا ہے'), d: b('Receptor binding switches off the H⁺ pump and opens anion channels.', 'ریسیپٹر سے جڑنے پر H⁺ پمپ بند اور آئن نالیاں کھلتی ہیں۔') },
      { h: b('3 · K⁺ and anions flow out', '3 · K⁺ اور منفی آئن باہر نکلتے ہیں'), d: b('Anion loss depolarises the membrane; outward K⁺ channels open.', 'منفی آئن نکلنے سے جھلی ڈی پولرائز ہوتی ہے؛ باہر والی K⁺ نالیاں کھلتی ہیں۔') },
      { h: b('4 · Water leaves by osmosis', '4 · پانی تناضح سے نکلتا ہے'), d: b('With fewer solutes inside, water follows out into the neighbours.', 'اندر محلول کم ہونے پر پانی ہمسایہ خلیات میں چلا جاتا ہے۔') },
      { h: b('5 · Turgor falls', '5 · ٹرگر گھٹتا ہے'), d: b('The cells shrink and relax; the bending force is lost.', 'خلیات سکڑ کر ڈھیلے پڑتے ہیں؛ موڑنے والی قوت ختم ہو جاتی ہے۔') },
      { h: b('6 · The pore closes', '6 · سوراخ بند ہو جاتا ہے'), d: b('Water loss stops, but CO₂ entry also stops.', 'پانی کا ضیاع رک جاتا ہے مگر CO₂ کا داخلہ بھی رک جاتا ہے۔') },
    ],
  },
};

const LEG: { c: string; en: string; ur: string; sh?: 'dia' | 'sq' }[] = [
  { c: '#818cf8', en: 'Blue photon', ur: 'نیلا فوٹان' },
  { c: '#fb923c', en: 'H⁺ (proton)', ur: 'H⁺ (پروٹان)' },
  { c: '#a3e635', en: 'K⁺', ur: 'K⁺' },
  { c: '#2dd4bf', en: 'Cl⁻ / malate', ur: 'Cl⁻ / میلیٹ' },
  { c: '#38bdf8', en: 'Water (osmosis)', ur: 'پانی (تناضح)' },
  { c: '#f43f5e', en: 'ABA hormone', ur: 'ABA ہارمون', sh: 'dia' },
  { c: '#a5a3c9', en: 'CO₂ (in)', ur: 'CO₂ (اندر)' },
  { c: '#fb7185', en: 'O₂ (out)', ur: 'O₂ (باہر)' },
  { c: '#bae6fd', en: 'Water vapour (out)', ur: 'آبی بخارات (باہر)' },
];
const chip = (on: boolean) =>
  `pointer-events-auto min-h-[44px] rounded-full border px-3 py-1.5 text-xs backdrop-blur ${on ? 'border-teal-300/70 bg-teal-400/25 text-teal-100' : 'border-white/15 bg-slate-900/70 text-slate-200 hover:bg-slate-800'}`;

function Gauge({ T, label }: { T: number; label: string }) {
  const rel = Math.min(1, Math.max(0, (T - 0.15) / 0.85));
  const ang = -90 + rel * 180;
  const col = rel > 0.66 ? '#34d399' : rel > 0.25 ? '#fbbf24' : '#f87171';
  return (
    <svg viewBox="0 0 120 70" className="h-[70px] w-[120px]" role="img" aria-label={`${label}: ${Math.round(rel * 100)}%`}>
      <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke="#334155" strokeWidth="10" strokeLinecap="round" />
      <path d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke={col} strokeWidth="10" strokeLinecap="round" pathLength={100} strokeDasharray={`${rel * 100} 100`} />
      <g transform={`rotate(${ang} 60 62)`}><line x1="60" y1="62" x2="60" y2="22" stroke="#f1f5f9" strokeWidth="3" strokeLinecap="round" /></g>
      <circle cx="60" cy="62" r="5" fill="#f1f5f9" />
      <text x="60" y="52" textAnchor="middle" fontSize="13" fill="#e2e8f0" fontFamily="monospace">{Math.round(rel * 100)}%</text>
    </svg>
  );
}

export function L05Overlay() {
  const lang = useLZ((s) => s.lang);
  const sim = useLZ((s) => s.sim);
  const out = useSimOutputs();
  const st = useL05();
  const [open, setOpen] = useState(() => (typeof window === 'undefined' ? true : window.innerWidth >= 700));
  const [lapse, setLapse] = useState(false);
  const ur = lang === 'ur';
  const t = (en: string, u: string) => (ur ? u : en);
  const tb = (x: Bi) => (ur ? x.ur : x.en);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();

  useEffect(() => {
    if (!lapse) return;
    // S11: the simulation dock owns the ONE day/night ticker — the time-lapse just switches it on (and off again),
    // instead of running a second interval that advanced the clock at the same time.
    const previous = useLZ.getState().sim.autoDayNight;
    useLZ.getState().setSim({ autoDayNight: true });
    return () => { if (useLZ.getState().sim.autoDayNight) useLZ.getState().setSim({ autoDayNight: previous }); };
  }, [lapse]);

  const light = effectiveLight(sim.lightPct, sim.autoDayNight, sim.hourOfDay);
  const warn = st.mode === 'live' && st.live.o < 0.3 && sim.tempC >= 32 && light > 0.2;
  const hh = Math.floor(sim.hourOfDay) % 24;
  const story = st.mode === 'live' ? null : STORY[st.mode];
  const start = (m: Mode) => st.patch({ mode: m, stage: 0, playing: m !== 'live' });
  return (
    <div className={`${ur ? 'lz-ur' : ''} pointer-events-none absolute left-10 top-[112px] md:left-3 md:top-[88px] w-[min(20rem,80vw)] text-slate-100`} dir={ur ? 'rtl' : 'ltr'} lang={lang}
      onPointerDown={stop} onPointerUp={stop} onClick={stop} onWheel={stop}>
      <button className={chip(open)} aria-expanded={open} aria-label={t('Stomata controls', 'روزن کے کنٹرول')} onClick={() => setOpen(!open)}>
        🔬 {t('Stomata controls', 'روزن کے کنٹرول')} {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="pointer-events-auto mt-2 max-h-[calc(100dvh-290px)] overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/75 p-3 text-xs backdrop-blur">
          <div className="flex flex-wrap gap-1.5">
            <button className={chip(!st.grass)} aria-pressed={!st.grass} onClick={() => st.patch({ grass: false })}>{t('Dicot (kidney)', 'دو لپکی (گردہ نما)')}</button>
            <button className={chip(st.grass)} aria-pressed={st.grass} onClick={() => st.patch({ grass: true })}>{t('Grass (dumb-bell)', 'گھاس (ڈمبل نما)')}</button>
            <button className={chip(st.labels)} aria-pressed={st.labels} onClick={() => st.patch({ labels: !st.labels })}>{t('Labels', 'نام')}</button>
            <button className={chip(st.fibrils)} aria-pressed={st.fibrils} onClick={() => st.patch({ fibrils: !st.fibrils })}>{t('Microfibrils', 'سیلولوز ریشے')}</button>
            <button className={chip(st.gas)} aria-pressed={st.gas} onClick={() => st.patch({ gas: !st.gas })}>{t('Gases', 'گیسیں')}</button>
            <button className={chip(st.ions)} aria-pressed={st.ions} onClick={() => st.patch({ ions: !st.ions })}>{t('Ions & water', 'آئن اور پانی')}</button>
          </div>

          <div className="mt-3 rounded-xl bg-black/25 p-2">
            <div className="mb-1 font-semibold text-teal-200">{t('Mechanism story', 'میکانزم کی کہانی')}</div>
            <div className="flex flex-wrap gap-1.5">
              <button className={chip(st.mode === 'open')} aria-pressed={st.mode === 'open'} onClick={() => start('open')}>☀︎ {t('Opening', 'کھلنا')}</button>
              <button className={chip(st.mode === 'close')} aria-pressed={st.mode === 'close'} onClick={() => start('close')}>💧 {t('Closing (ABA)', 'بند ہونا (ABA)')}</button>
              <button className={chip(st.mode === 'live')} aria-pressed={st.mode === 'live'} onClick={() => start('live')}>⚡ {t('Live (simulation)', 'براہ راست (سمولیشن)')}</button>
            </div>
            {story && (
              <div className="mt-2">
                <div className="text-slate-300">{tb(story.title)}</div>
                <div className="mt-1 font-semibold text-amber-200">{tb(story.steps[st.stage].h)}</div>
                <p className="mt-0.5 leading-relaxed text-slate-200">{tb(story.steps[st.stage].d)}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <button className={chip(false)} aria-label={t('Previous step', 'پچھلا مرحلہ')} onClick={() => st.patch({ stage: Math.max(0, st.stage - 1), playing: false })}>◀︎</button>
                  <button className={chip(st.playing)} aria-pressed={st.playing} onClick={() => st.patch({ playing: !st.playing, stage: !st.playing && st.stage >= 5 ? 0 : st.stage })}>{st.playing ? '⏸︎' : '▶︎'}</button>
                  <button className={chip(false)} aria-label={t('Next step', 'اگلا مرحلہ')} onClick={() => st.patch({ stage: Math.min(5, st.stage + 1), playing: false })}>▶︎</button>
                  <span dir="ltr" className="ms-1 text-slate-400">{st.stage + 1}/6</span>
                </div>
              </div>
            )}
            {!story && <p className="mt-2 text-slate-300">{t('The pore follows the simulation (light, water, CO₂, temperature). Drag the Simulation sliders, or try the stories.', 'سوراخ سمولیشن (روشنی، پانی، CO₂، درجہ حرارت) کے مطابق چلتا ہے۔ سمولیشن سلائیڈر بدلیں یا کہانیاں آزمائیں۔')}</p>}
          </div>

          <div className="mt-3 flex items-center gap-3">
            <Gauge T={st.live.T} label={t('Turgor', 'ٹرگر')} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-slate-100">{t('Turgor pressure', 'ٹرگر دباؤ')} <span className="font-normal text-slate-400">({t('relative', 'نسبتی')})</span></div>
              <div className="mt-1 text-slate-300">{t('Cell volume (illustrative)', 'خلیے کا حجم (مثالی)')}</div>
              <div className="mt-0.5 h-2 w-full overflow-hidden rounded bg-slate-700" aria-hidden>
                <div className="h-full bg-sky-400" style={{ width: `${Math.round(38 + 62 * Math.min(1, Math.max(0, (st.live.T - 0.15) / 0.85)))}%` }} />
              </div>
              <div className="mt-1 text-slate-300">{t('Pore', 'سوراخ')}: <b dir="ltr" className="text-teal-200">{Math.round(st.live.o * 100)}%</b> · K⁺: <b dir="ltr" className="text-lime-300">{Math.round(st.live.K * 100)}%</b></div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button className={chip(lapse)} aria-pressed={lapse} onClick={() => setLapse(!lapse)}>⏱︎ {lapse ? t('Stop 24 h time-lapse', '24 گھنٹے کا ٹائم لیپس بند کریں') : t('24 h time-lapse', '24 گھنٹے کا ٹائم لیپس')}</button>
            <span dir="ltr" className="text-slate-300">{out.isNight ? '🌙' : '☀︎'} {String(hh).padStart(2, '0')}:00 · {Math.round(sim.tempC)} °C</span>
          </div>

          {warn && (
            <div role="alert" className="mt-3 rounded-xl border border-rose-400/60 bg-rose-950/60 p-2 leading-relaxed text-rose-100">
              ⚠ {t('Stomata are closed in the heat: CO₂ inside falls and O₂ builds up, so RuBisCO also reacts with O₂ (photorespiration ≈ ', 'گرمی میں روزنے بند ہیں: اندر CO₂ کم اور O₂ جمع ہو رہی ہے، اس لیے RuBisCO O₂ سے بھی تعامل کرتا ہے (ضیائی تنفس ≈ ')}
              <b dir="ltr">{Math.round(out.photorespirationFrac * 100)}%</b>{t(' of gross).', ' مجموعی کا)۔')}
            </div>
          )}

          <ul className="mt-3 grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-slate-300" aria-label={t('Colour legend', 'رنگوں کی فہرست')}>
            {LEG.map((l) => (
              <li key={l.en} className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0" style={{ background: l.c, borderRadius: l.sh ? 1 : 999, transform: l.sh ? 'rotate(45deg)' : undefined, boxShadow: `0 0 6px ${l.c}` }} />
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
