'use client';
import { useEffect, useState } from 'react';
import { useLZ } from '../core/store';
import { T, tx } from '../core/i18n';
import { S } from './strings';
import { CAPTION_PX, useExp } from './store';
import { useEscape } from './ui';

function Gesture({ step, touch }: { step: number; touch: boolean }) {
  const f = '#2dd4bf';
  return (
    <svg viewBox="0 0 96 64" className="h-16 w-24 shrink-0" aria-hidden>
      {step === 0 && (<>
        <circle cx="48" cy="32" r="8" fill="none" stroke={f} strokeWidth="2" style={{ transformOrigin: '48px 32px', animation: 'lzx-ripple 1.4s ease-out infinite' }} />
        {touch ? <circle cx="48" cy="32" r="6" fill="#fbbf24" style={{ transformOrigin: '48px 32px', animation: 'lzx-tap 1.4s ease-in-out infinite' }} />
          : <path d="M44 18 L44 44 L51 38 L56 49 L60 47 L55 36 L64 36 Z" fill="#fbbf24" style={{ animation: 'lzx-tap 1.4s ease-in-out infinite', transformOrigin: '48px 32px' }} />}
      </>)}
      {step === 1 && (touch ? (<>
        <circle cx="48" cy="32" r="6" fill="#fbbf24" style={{ animation: 'lzx-pinch-a 1.6s ease-in-out infinite' }} />
        <circle cx="48" cy="32" r="6" fill="#fbbf24" style={{ animation: 'lzx-pinch-b 1.6s ease-in-out infinite' }} />
        <path d="M30 50 L66 14" stroke={f} strokeWidth="1.5" strokeDasharray="3 3" />
      </>) : (<>
        <rect x="38" y="10" width="20" height="36" rx="10" fill="none" stroke="#fbbf24" strokeWidth="2" />
        <rect x="46" y="16" width="4" height="9" rx="2" fill={f} style={{ animation: 'lzx-tap 1.2s ease-in-out infinite', transformOrigin: '48px 20px' }} />
      </>))}
      {step === 2 && (<>
        <ellipse cx="48" cy="34" rx="30" ry="10" fill="none" stroke={f} strokeWidth="1.5" strokeDasharray="4 4" />
        <g style={{ animation: 'lzx-drag 1.4s ease-in-out infinite alternate' }}><circle cx="48" cy="34" r="6" fill="#fbbf24" /></g>
      </>)}
      {step === 3 && (<>
        <rect x="8" y="6" width="80" height="52" rx="6" fill="none" stroke="rgba(255,255,255,.3)" />
        <rect x="52" y="10" width="32" height="8" rx="4" fill={f} style={{ animation: 'lzx-glow 1.6s ease-in-out infinite' }} />
        <rect x="12" y="44" width="20" height="10" rx="3" fill="#fbbf24" opacity=".8" /><rect x="64" y="44" width="20" height="10" rx="3" fill="#fbbf24" opacity=".8" />
      </>)}
    </svg>
  );
}

/** 4-step skippable coach marks. The scene stays interactive: steps 1–2 auto-complete when you actually try the gesture. */
export function Coach({ onDone }: { onDone: () => void }) {
  const lang = useLZ((s) => s.lang);
  const level = useLZ((s) => s.currentLevel);
  const touch = useExp((s) => s.inputMode) === 'touch';
  const cap = useExp((s) => s.captionSize);
  const [i, setI] = useState(0);
  const [ok, setOk] = useState(false);
  const n = S.coach.length;
  const step = i === 0 ? {
    title: { en: 'Choose a detail', ur: 'کوئی حصہ چنیں' },
    touch: { en: 'Tap an object to select it. Choose Details to read its story in the side Menu, or Go inside to explore its next layer.', ur: 'کسی چیز کو ٹیپ کر کے چنیں۔ تفصیلات سے سائیڈ مینیو میں اس کے بارے میں پڑھیں، یا اندر جائیں سے اگلی تہہ دیکھیں۔' },
    mouse: { en: 'Click an object to select it. Choose Details to read its story in the side Menu, or Go inside to explore its next layer.', ur: 'کسی چیز پر کلک کر کے چنیں۔ تفصیلات سے سائیڈ مینیو میں اس کے بارے میں پڑھیں، یا اندر جائیں سے اگلی تہہ دیکھیں۔' },
  } : i === 3 ? {
    title: { en: 'One Menu. Your world.', ur: 'ایک مینیو۔ اپنی دنیا۔' },
    touch: { en: 'Open Menu for the exploration map, learning activities, scene controls and settings. Switch language or hide labels there whenever you like.', ur: 'دریافت کے نقشے، تعلیمی سرگرمیوں، منظر کے کنٹرولز اور ترتیبات کے لیے مینیو کھولیں۔ وہیں زبان بدلیں یا نام چھپا دیں۔' },
    mouse: { en: 'Open Menu for the exploration map, learning activities, scene controls and settings. Switch language or hide labels there whenever you like.', ur: 'دریافت کے نقشے، تعلیمی سرگرمیوں، منظر کے کنٹرولز اور ترتیبات کے لیے مینیو کھولیں۔ وہیں زبان بدلیں یا نام چھپا دیں۔' },
  } : S.coach[i]!;
  const last = i === n - 1;

  useEscape(true, onDone);
  const advance = () => { setOk(false); if (last) onDone(); else setI(i + 1); };

  useEffect(() => {
    if (i > 1) return;
    const base = useLZ.getState();
    const unsub = useLZ.subscribe((s) => {
      if (i === 0 && s.focusedNode && s.focusedNode !== base.focusedNode) setOk(true);
      if (i === 1 && s.currentLevel !== level) setOk(true);
    });
    return unsub;
  }, [i, level]);
  useEffect(() => {
    if (!ok) return;
    const id = window.setTimeout(advance, 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok]);

  // The final step highlights the one persistent Menu entry, not a hidden toolbar.
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!last) { setRect(null); return; }
    const measure = () => setRect(document.getElementById('lz-menu-trigger')?.getBoundingClientRect() ?? null);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [last]);

  return (
    <>
      {rect && <div aria-hidden className="pointer-events-none absolute rounded-2xl" style={{ left: rect.left - 6, top: rect.top - 6, width: rect.width + 12, height: rect.height + 12, boxShadow: '0 0 0 9999px rgba(2,6,23,.62), 0 0 0 2px #2dd4bf', animation: 'lzx-glow 1.6s ease-in-out infinite' }} />}
      <div role="dialog" aria-label={tx(step.title, lang)} dir={lang === 'ur' ? 'rtl' : 'ltr'}
        className="pointer-events-auto absolute inset-x-3 bottom-3 z-30 mx-auto max-h-[60dvh] max-w-md overflow-y-auto rounded-2xl border border-teal-300/30 bg-slate-900/92 p-4 text-slate-100 shadow-2xl backdrop-blur"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="flex items-start gap-3">
          <Gesture step={i} touch={touch} />
          <div className="min-w-0 flex-1">
            <div className="text-xs text-slate-400"><T v={S.coachStep(i + 1, n)} /></div>
            <h3 className="text-base font-bold text-teal-200"><T v={step.title} /> {ok && <span style={{ animation: 'lzx-check .3s ease both' }} className="inline-block text-emerald-300">✓ <T v={S.coachNice} /></span>}</h3>
            <p className="mt-1 leading-snug text-slate-200" style={{ fontSize: CAPTION_PX[cap] - 2 }}><T v={touch ? step.touch : step.mouse} /></p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2">
          <button type="button" className="lzx-btn" onClick={onDone}><T v={S.skip} /></button>
          <div className="flex gap-1.5" aria-hidden>{S.coach.map((_, k) => <span key={k} className={`h-2 w-2 rounded-full ${k === i ? 'bg-teal-300' : 'bg-white/25'}`} />)}</div>
          <button type="button" className="lzx-btn lzx-primary" onClick={advance}><T v={last ? S.done : S.next} /></button>
        </div>
      </div>
    </>
  );
}
