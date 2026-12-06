'use client';
import { useEffect, useRef } from 'react';
import { useLZ } from '../core/store';
import { jumpToLevel } from '../exploration/navigation';
import { ExplorerIcon } from '../exploration/ExplorerHUD';
import { useExp } from './store';
import { useEngine } from '../engine/state';

/** Optional welcome, opened explicitly from Menu settings. Never shown automatically. */
export function Intro({ onDone, onTour }: { onDone: () => void; onTour: () => void }) {
  const lang = useLZ((s) => s.lang);
  const busy = useEngine((s) => s.transitioning);
  const touch = useExp((s) => s.inputMode === 'touch');
  const en = lang === 'en';
  const openedAt = useRef(useLZ.getState().currentLevel);
  useEffect(() => useLZ.subscribe((state, previous) => {
    if (state.currentLevel !== openedAt.current || (state.focusedNode && state.focusedNode !== previous.focusedNode)) onDone();
  }), [onDone]);
  useEffect(() => {
    const tryScene = (e: Event) => { if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') onDone(); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); onDone(); } };
    window.addEventListener('pointerdown', tryScene, true);
    window.addEventListener('wheel', tryScene, { capture: true, passive: true });
    window.addEventListener('keydown', escape, true);
    return () => { window.removeEventListener('pointerdown', tryScene, true); window.removeEventListener('wheel', tryScene, true); window.removeEventListener('keydown', escape, true); };
  }, [onDone]);
  return <section className="lze-welcome" aria-label={en ? 'Welcome to Life Zoom' : 'لائف زوم میں خوش آمدید'} dir={en ? 'ltr' : 'rtl'}>
    <div className="lze-welcome-top"><span className="lze-eyebrow"><span className="lze-live-dot" />{en ? 'LET CURIOSITY LEAD' : 'اپنی پسند کا سفر'}</span><button type="button" className="lze-icon-button" onClick={onDone} aria-label={en ? 'Dismiss welcome' : 'تعارف بند کریں'}><ExplorerIcon name="close" size={16} /></button></div>
    <h2>{en ? 'Choose a place. Keep going.' : 'کوئی جگہ چنیں۔ اندر جاتے رہیں۔'}</h2>
    <p>{en ? 'Point at a detail and zoom. Follow a leaf into its cells, a water drop into its molecules, or a single atom into its nucleus.' : 'کسی حصے پر اشارہ کریں اور زوم کریں۔ پتے سے خلیوں، پانی کے قطرے سے مالیکیولوں، اور ایٹم سے اس کے مرکزے تک جائیں۔'}</p>
    <div className="lze-welcome-actions"><button type="button" className="lze-welcome-start" disabled={busy} onClick={() => { onDone(); jumpToLevel('L04'); }}>{en ? 'Start with a leaf' : 'پتے سے شروع کریں'}<ExplorerIcon name="arrow" size={16} /></button><button type="button" className="lze-welcome-tour" onClick={onDone}>{en ? 'Explore freely' : 'آزاد دریافت'}</button></div>
    <div className="lze-welcome-hint">{touch ? (en ? 'Pinch to zoom · drag to orbit · Menu holds every option' : 'پنچ سے زوم · گھسیٹ کر گھمائیں · تمام اختیارات مینیو میں') : (en ? 'Scroll toward your cursor · drag to orbit · double-click to enter' : 'کرسر کی طرف اسکرول کریں · گھسیٹ کر گھمائیں · ڈبل کلک سے اندر جائیں')}</div>
    <button type="button" onClick={onTour} className="lze-welcome-tour" style={{ marginTop: 10, border: 0, background: 'none', padding: '6px 0', minHeight: 35, fontSize: 10, cursor: 'pointer' }}>{en ? 'Or take the guided photosynthesis tour →' : 'یا ضیائی تالیف کا رہنمائی والا سفر دیکھیں ←'}</button>
  </section>;
}
