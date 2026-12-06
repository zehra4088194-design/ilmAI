'use client';
import { lazy, Suspense, useCallback, useEffect } from 'react';
import { useLZ } from '../core/store';
import { tx } from '../core/i18n';
import { CSS, ExperienceIcon } from './ui';
import { MODAL, useExp } from './store';
import { S } from './strings';
import { Intro } from './Intro';
import { Coach } from './Coach';
import { useMenu } from '../exploration/menuState';
const Tour = lazy(() => import('./Tour').then((m) => ({ default: m.Tour })));
const PhotoSheet = lazy(() => import('./Photo').then((m) => ({ default: m.PhotoSheet })));
import { AudioController, setSoundOn } from './audio/controller';
import { isFullscreen } from './device';

/** On-demand experiences and audio. The scene opens without an automatic welcome overlay. */
export function ExperienceRoot() {
  const modal = useLZ((s) => s.openModal);
  const reduced = useLZ((s) => s.reducedMotion);
  const lang = useLZ((s) => s.lang);
  const { introOpen, coachOpen, tourOpen, motionPref } = useExp();
  const set = useExp((s) => s.set);

  // Older callers share the same side Menu instead of opening a second settings/menu sheet.
  useEffect(() => {
    const section = modal === MODAL.menu ? 'home' : modal === MODAL.help ? 'help' : modal === MODAL.settings ? 'settings' : null;
    if (!section) return;
    useLZ.getState().setOpenModal(null);
    useMenu.getState().openSection(section);
  }, [modal]);

  useEffect(() => {
    const h = (e: PointerEvent) => {
      const m = e.pointerType === 'touch' || e.pointerType === 'pen' ? 'touch' : 'mouse';
      if (useExp.getState().inputMode !== m) set({ inputMode: m });
    };
    window.addEventListener('pointerdown', h, true);
    return () => window.removeEventListener('pointerdown', h, true);
  }, [set]);

  useEffect(() => {
    if (motionPref !== 'auto') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const h = () => useLZ.getState().setReducedMotion(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [motionPref]);

  useEffect(() => {
    const f = () => set({ fullscreen: isFullscreen() });
    f();
    document.addEventListener('fullscreenchange', f);
    document.addEventListener('webkitfullscreenchange', f);
    return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); };
  }, [set]);

  const finishIntro = useCallback(() => {
    useLZ.getState().awardBadge('intro-seen');
    useLZ.getState().awardBadge('onboarding-seen');
    set({ introOpen: false });
  }, [set]);
  const finishCoach = useCallback(() => {
    useLZ.getState().awardBadge('onboarding-seen');
    set({ coachOpen: false });
  }, [set]);
  const startTour = useCallback(() => {
    useMenu.getState().close();
    useLZ.getState().setOpenModal(null);
    set({ introOpen: false, coachOpen: false, tourOpen: true });
    useLZ.getState().awardBadge('intro-seen');
  }, [set]);

  return (
    <div className={`lzx-root ${reduced ? 'lzx-reduce' : ''}`} lang={lang} aria-label={tx(S.appTitle, lang)}>
      <style>{CSS}</style>
      <AudioController />
      <Suspense fallback={null}>
        {tourOpen && <Tour onExit={() => set({ tourOpen: false })} />}
        {coachOpen && !introOpen && !tourOpen && !modal && <Coach onDone={finishCoach} />}
        {modal === MODAL.photo && <PhotoSheet />}
      </Suspense>
      {introOpen && <Intro onDone={finishIntro} onTour={startTour} />}
    </div>
  );
}

/** Menu rows: every action has a visible name; there is no nested menu launcher. */
export function ExperienceToolbar() {
  const lang = useLZ((s) => s.lang);
  const muted = useExp((s) => s.muted);
  const tourOpen = useExp((s) => s.tourOpen);
  const set = useExp((s) => s.set);
  const startTour = () => {
    useMenu.getState().close();
    useLZ.getState().setOpenModal(null);
    set({ tourOpen: true, introOpen: false, coachOpen: false });
  };
  const openPhoto = () => {
    useMenu.getState().close();
    useLZ.getState().setOpenModal(MODAL.photo);
  };
  return (
    <div id="lzx-toolbar" className="lzx-root lzx-menu-actions" role="group" aria-label={tx({ en: 'Experience tools', ur: 'تجربے کے اوزار' }, lang)}>
      <style>{CSS}</style>
      <button type="button" className="lzx-menu-row" disabled={tourOpen} aria-label={tx(S.tour, lang)} onClick={startTour}>
        <ExperienceIcon name="tour" />
        <span><strong>{tx(S.tour, lang)}</strong><small>{tx(S.tourSub, lang)}</small></span>
        <span className="lzx-row-arrow" aria-hidden>↗</span>
      </button>
      <button type="button" className="lzx-menu-row" aria-label={tx(S.photo, lang)} onClick={openPhoto}>
        <ExperienceIcon name="photo" />
        <span><strong>{tx(S.photo, lang)}</strong><small>{tx(S.photoSub, lang)}</small></span>
        <span className="lzx-row-arrow" aria-hidden>↗</span>
      </button>
      <button type="button" className="lzx-menu-row" aria-label={tx(S.audio, lang)} aria-pressed={!muted} onClick={() => setSoundOn(muted)}>
        <ExperienceIcon name={muted ? 'mute' : 'sound'} />
        <span><strong>{tx(S.audio, lang)}</strong><small>{tx(muted ? S.soundOff : S.soundOn, lang)}</small></span>
        <span className={`lzx-sound-switch ${muted ? '' : 'is-on'}`} aria-hidden><i /></span>
      </button>
    </div>
  );
}
