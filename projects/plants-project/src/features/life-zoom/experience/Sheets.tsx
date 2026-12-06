'use client';
import { useEffect, useState } from 'react';
import { useLZ } from '../core/store';
import { T, tx } from '../core/i18n';
import type { Bi } from '../core/types';
import { S } from './strings';
import { MODAL, useExp, type CaptionSize, type MotionPref } from './store';
import { ExperienceIcon, Seg, Sheet } from './ui';
import { fullscreenSupported, isFullscreen, toggleFullscreen } from './device';
import { setSoundOn } from './audio/controller';
import { chooseQuality, type QualityChoice } from '../engine/quality';
import { useEngine } from '../engine/state';
import { useMenu } from '../exploration/menuState';
import { useView } from '../exploration/viewState';

const close = () => useLZ.getState().setOpenModal(null);

/* ---------------- Help & legend ---------------- */
const b = (en: string, ur: string): Bi => ({ en, ur });
const CONTROLS: Record<'touch' | 'mouse' | 'keyboard', { k: string; v: Bi }[]> = {
  touch: [
    { k: '👆', v: b('Tap to select. Choose Details to read about it in Menu.', 'منتخب کرنے کے لیے ٹیپ کریں۔ معلومات مینیو میں تفصیلات سے پڑھیں۔') },
    { k: '👆👆', v: b('Double-tap an object — enter its next layer', 'کسی چیز پر دو بار ٹیپ — اگلی تہہ کے اندر') },
    { k: '↔↔', v: b('Two-finger drag — pan across the view', 'دو انگلیوں سے گھسیٹیں — منظر کو سرکائیں') },
    { k: '☝︎↔', v: b('Drag with one finger — orbit', 'ایک انگلی سے گھسیٹیں — گھمائیں') },
    { k: '🤏', v: b('Pinch over a detail — zoom toward / away from it', 'حصے پر پنچ کریں — اسی کی طرف قریب یا دور') },
    { k: '↩', v: b('Back button or breadcrumb — zoom out', 'پیچھے بٹن یا راستے کی پٹی — باہر نکلیں') },
  ],
  mouse: [
    { k: '🖱', v: b('Click to select. Choose Details to read about it in Menu.', 'منتخب کرنے کے لیے کلک کریں۔ معلومات مینیو میں تفصیلات سے پڑھیں۔') },
    { k: '🖱🖱', v: b('Double-click an object — enter its next layer', 'کسی چیز پر ڈبل کلک — اگلی تہہ کے اندر') },
    { k: 'Shift + drag', v: b('Right-drag or Shift-drag — pan across the view', 'دائیں بٹن یا شفٹ کے ساتھ گھسیٹیں — منظر سرکائیں') },
    { k: '🖱↔', v: b('Left-drag — orbit', 'بایاں بٹن دبا کر گھسیٹیں — گھمائیں') },
    { k: '⚙︎', v: b('Point and scroll — zoom toward the cursor; keep zooming to enter', 'اشارہ اور اسکرول — کرسر کی طرف زوم؛ اندر جانے کے لیے جاری رکھیں') },
    { k: '↩', v: b('Back button or breadcrumb — zoom out', 'پیچھے بٹن یا راستے کی پٹی — باہر نکلیں') },
  ],
  keyboard: [
    { k: '+ / −', v: b('Zoom in / out of the current view', 'موجودہ منظر میں اندر یا باہر زوم کریں') },
    { k: 'R', v: b('Reset the camera without leaving this scene', 'منظر چھوڑے بغیر کیمرا بحال کریں') },
    { k: 'Z', v: b('Enter the selected object', 'منتخب چیز کے اندر جائیں') },
    { k: 'Esc', v: b('Close a panel, or zoom out one level', 'پینل بند کریں، یا ایک سطح باہر نکلیں') },
    { k: 'Backspace', v: b('Zoom out one level', 'ایک سطح باہر نکلیں') },
    { k: 'Tab / Shift+Tab', v: b('Move between buttons and panels', 'بٹنوں اور پینلز کے درمیان جائیں') },
    { k: 'Enter / Space', v: b('Press the focused button', 'فوکس شدہ بٹن دبائیں') },
    { k: '← →  Space', v: b('Grand Tour: previous / next / pause', 'عظیم سیر: پچھلا / اگلا / روکیں') },
  ],
};

/** Colour code — matches docs/ARCHITECTURE.md "Visual language". Each item also has a symbol (never colour alone). */
const LEGEND: { c: string; sym: string; name: Bi; shape: 'dot' | 'ring' | 'square' | 'diamond' }[] = [
  { c: '#fde68a', sym: '☀︎', name: b('Light (photons)', 'روشنی (فوٹان)'), shape: 'dot' },
  { c: '#22d3ee', sym: 'e⁻', name: b('Electron', 'الیکٹران'), shape: 'dot' },
  { c: '#fb923c', sym: 'H⁺', name: b('Proton', 'پروٹان'), shape: 'ring' },
  { c: '#fb7185', sym: 'O₂', name: b('Oxygen', 'آکسیجن'), shape: 'dot' },
  { c: '#a5a3c8', sym: 'CO₂', name: b('Carbon dioxide', 'کاربن ڈائی آکسائیڈ'), shape: 'square' },
  { c: '#3b82f6', sym: 'H₂O', name: b('Water', 'پانی'), shape: 'dot' },
  { c: '#f59e0b', sym: 'ATP', name: b('ATP (energy)', 'اے ٹی پی (توانائی)'), shape: 'diamond' },
  { c: '#d946ef', sym: 'NADPH', name: b('NADPH (reducing power)', 'این اے ڈی پی ایچ (تخفیفی طاقت)'), shape: 'diamond' },
];

const Swatch = ({ c, shape }: { c: string; shape: string }) => (
  <svg viewBox="0 0 20 20" className="h-6 w-6 shrink-0" aria-hidden>
    {shape === 'ring' ? <circle cx="10" cy="10" r="7" fill="none" stroke={c} strokeWidth="3" />
      : shape === 'square' ? <rect x="3" y="3" width="14" height="14" rx="3" fill={c} />
      : shape === 'diamond' ? <path d="M10 1 L19 10 L10 19 L1 10 Z" fill={c} />
      : <circle cx="10" cy="10" r="8" fill={c} />}
  </svg>
);

/** Reusable help body; the side Menu owns its header, scrolling and focus. */
export function HelpContent() {
  const coarse = useExp((s) => s.inputMode) === 'touch';
  const [tab, setTab] = useState<'touch' | 'mouse' | 'keyboard'>(coarse ? 'touch' : 'mouse');
  return (
    <div className="lzx-root lzx-help">
      <Seg label={S.controls} value={tab} onChange={setTab} options={[{ v: 'touch', label: S.touch }, { v: 'mouse', label: S.mouse }, { v: 'keyboard', label: S.keyboard }]} />
      <ul className="mb-5 space-y-1.5">
        {CONTROLS[tab].map((r, i) => (
          <li key={i} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2 text-sm">
            <span dir="ltr" className="grid min-w-14 shrink-0 place-items-center rounded-lg bg-black/30 px-2 py-1 font-mono text-xs text-amber-200">{r.k}</span>
            <span className="min-w-0"><T v={r.v} /></span>
          </li>
        ))}
      </ul>
      <h3 className="mb-1 text-sm font-bold text-teal-200"><T v={S.legend} /></h3>
      <p className="mb-2 text-xs text-slate-400"><T v={S.legendNote} /></p>
      <ul className="grid grid-cols-1 gap-1.5 min-[420px]:grid-cols-2">
        {LEGEND.map((l) => (
          <li key={l.sym} className="flex items-center gap-2 rounded-xl bg-white/5 px-2.5 py-2 text-sm">
            <Swatch c={l.c} shape={l.shape} />
            <span dir="ltr" className="min-w-10 font-mono text-xs font-bold" style={{ color: l.c }}>{l.sym}</span>
            <span className="min-w-0 text-slate-200"><T v={l.name} /></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HelpSheet() {
  return <Sheet title={S.helpTitle} onClose={close}><HelpContent /></Sheet>;
}

/* ---------------- Settings ---------------- */
type SettingsContentProps = { onReplayIntro?: () => void; onReplayGuide?: () => void };

const replayIntro = () => {
  useLZ.getState().setOpenModal(null);
  useMenu.getState().close();
  useExp.getState().set({ introOpen: true, coachOpen: false, tourOpen: false });
};
const replayGuide = () => {
  useLZ.getState().setOpenModal(null);
  useMenu.getState().close();
  useExp.getState().set({ introOpen: false, coachOpen: true, tourOpen: false });
};

/** Settings are embedded in the one side Menu, with optional compatibility wrappers below. */
export function SettingsContent({ onReplayIntro = replayIntro, onReplayGuide = replayGuide }: SettingsContentProps = {}) {
  const lang = useLZ((s) => s.lang);
  const depth = useLZ((s) => s.depth);
  const quality = useLZ((s) => s.quality);
  const qualityMode = useEngine((s) => s.qualityMode);
  const choice: QualityChoice = qualityMode === 'auto' ? 'auto' : quality;
  const labels = useView((s) => s.labels);
  const showControls = useView((s) => s.showControls);
  const { muted, volume, captionSize, motionPref } = useExp();
  const set = useExp((s) => s.set);
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const f = () => setFs(isFullscreen());
    f(); document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); };
  }, []);
  const st = useLZ.getState();
  const setMotion = (m: MotionPref) => {
    set({ motionPref: m });
    st.setReducedMotion(m === 'auto' ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : m === 'on');
  };
  return (
    <div className="lzx-root lzx-settings">
      <Seg label={S.language} value={lang} onChange={(v) => st.setLang(v)} options={[{ v: 'en', label: b('English', 'English') }, { v: 'ur', label: b('اردو', 'اردو') }]} />
      <Seg label={b('Scene labels', 'منظر میں نام')} value={labels} onChange={(v) => useView.getState().setLabels(v)} options={[{ v: 'context', label: b('Selected & hovered', 'منتخب یا اشارہ کردہ') }, { v: 'all', label: b('All labels', 'تمام نام') }]} />
      <Seg label={b('Camera controls', 'کیمرے کے کنٹرولز')} value={showControls ? 'visible' : 'hidden'} onChange={(v) => useView.getState().setShowControls(v === 'visible')} options={[{ v: 'visible', label: b('Visible', 'دکھائیں') }, { v: 'hidden', label: b('Hidden', 'چھپائیں') }]} />
      <p className="lzx-setting-note">{lang === 'en' ? 'Menu stays available in both views.' : 'دونوں حالتوں میں مینیو دستیاب رہتا ہے۔'}</p>
      <Seg label={S.depth} value={depth} onChange={(v) => st.setDepth(v)} options={[{ v: 'basic', label: S.basic }, { v: 'advanced', label: S.advanced }]} />
      <Seg<QualityChoice> label={S.quality} value={choice} onChange={chooseQuality} options={[{ v: 'auto', label: S.auto }, { v: 'low', label: S.low }, { v: 'medium', label: S.medium }, { v: 'high', label: S.high }]} />
      <p className="lzx-setting-note" role="status">{lang === 'en'
        ? `Currently ${quality}. ${qualityMode === 'auto' ? 'Auto adjusts to your device.' : 'Your chosen quality stays selected.'}`
        : `موجودہ کوالٹی: ${tx(quality === 'low' ? S.low : quality === 'medium' ? S.medium : S.high, lang)}۔ ${qualityMode === 'auto' ? 'خودکار موڈ آپ کے آلے کے مطابق بدلتا ہے۔' : 'آپ کی منتخب کوالٹی برقرار رہتی ہے۔'}`}</p>
      <Seg label={S.motion} value={motionPref} onChange={setMotion} options={[{ v: 'auto', label: S.auto }, { v: 'on', label: S.on }, { v: 'off', label: S.off }]} />
      <Seg label={S.captions} value={captionSize} onChange={(v: CaptionSize) => set({ captionSize: v })} options={[{ v: 'sm', label: S.small }, { v: 'md', label: S.mediumSize }, { v: 'lg', label: S.large }]} />
      <div className="mb-4">
        <div className="mb-1.5 flex items-center justify-between text-sm text-slate-300">
          <span><T v={S.audio} /></span>
          <button type="button" className="lzx-btn" aria-pressed={!muted} onClick={() => setSoundOn(muted)}><ExperienceIcon name={muted ? 'mute' : 'sound'} /> <T v={muted ? S.soundOff : S.soundOn} /></button>
        </div>
        <label className="flex items-center gap-3 text-sm text-slate-300">
          <span className="shrink-0"><T v={S.volume} /></span>
          <input type="range" min={0} max={100} value={Math.round(volume * 100)} aria-label={tx(S.volume, lang)}
            onChange={(e) => set({ volume: Number(e.target.value) / 100 })} className="h-11 min-w-0 flex-1 accent-teal-400" />
        </label>
        <p className="mt-1 text-xs text-slate-500"><T v={S.soundNote} /></p>
      </div>
      <div className="flex flex-wrap gap-2">
        {fullscreenSupported() && <button type="button" className="lzx-btn" onClick={() => void toggleFullscreen()}><ExperienceIcon name="expand" /><T v={fs ? S.exitFullscreen : S.fullscreen} /></button>}
        <button type="button" className="lzx-btn" onClick={onReplayIntro}><ExperienceIcon name="replay" /><T v={S.replayIntro} /></button>
        <button type="button" className="lzx-btn" onClick={onReplayGuide}><ExperienceIcon name="guide" /><T v={S.replayGuide} /></button>
      </div>
    </div>
  );
}

export function SettingsSheet(props: SettingsContentProps) {
  return <Sheet title={S.settingsTitle} onClose={close}><SettingsContent {...props} /></Sheet>;
}

/* ---------------- Menu ---------------- */
export function MenuSheet({ onTour, onPhoto }: { onTour: () => void; onPhoto: () => void }) {
  const [fs, setFs] = useState(false);
  useEffect(() => {
    const f = () => setFs(isFullscreen());
    f(); document.addEventListener('fullscreenchange', f);
    document.addEventListener('webkitfullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); };
  }, []);
  const tile = (icon: string, t: Bi, sub: Bi, on: () => void) => (
    <li key={t.en}>
      <button type="button" className="lzx-tile" onClick={on}>
        <span className="text-2xl" aria-hidden>{icon}</span>
        <span className="min-w-0"><span className="block font-semibold"><T v={t} /></span><span className="block text-xs text-slate-400"><T v={sub} /></span></span>
      </button>
    </li>
  );
  return (
    <Sheet title={S.menu} onClose={close}>
      <ul className="space-y-2">
        {tile('🎬', S.tour, S.tourSub, onTour)}
        {tile('📷', S.photo, S.photoSub, onPhoto)}
        {tile('❓', S.help, S.helpSub, () => useLZ.getState().setOpenModal(MODAL.help))}
        {tile('⚙︎', S.settings, S.settingsSub, () => useLZ.getState().setOpenModal(MODAL.settings))}
        {fullscreenSupported() && tile('⛶', fs ? S.exitFullscreen : S.fullscreen, { en: 'Immersive view', ur: 'گہرا منظر' }, () => void toggleFullscreen())}
      </ul>
    </Sheet>
  );
}
