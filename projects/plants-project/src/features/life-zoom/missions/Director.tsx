'use client';
/**
 * Session 7 — the cinematic director (panel slot "overlay", renders no chrome of its own except the recap dialog).
 * It wires the runner (runner.ts) to React: begins steps when the mission/step changes, runs the clock, notices when the
 * learner navigates away (manual back / breadcrumb / zoom → pause with a "Resume" banner in the player), pauses when another
 * module opens a modal, keeps voice narration in sync, and publishes the layout guard that lifts the HUD columns above the
 * player bar so nothing overlaps on a 360 px phone.
 */
import { useEffect } from 'react';
import { useHost } from '../core/host';
import { useLZ } from '../core/store';
import { MissionRecap } from './Recap';
import { RECAP_MODAL_ID, R, beginStep, currentStep, onMissionGone, setHost, syncSpeech, tick } from './runner';
import { cancelSpeech } from './speech';
import { useMissionUI } from './ui';

export function Director() {
  const host = useHost();
  useEffect(() => { setHost(host); }, [host]);

  const missionId = useLZ((s) => s.mission?.id ?? null);
  const stepIdx = useLZ((s) => s.mission?.step ?? -1);
  const playing = useLZ((s) => s.mission?.playing ?? false);
  const lang = useLZ((s) => s.lang);
  const level = useLZ((s) => s.currentLevel);
  const openModal = useLZ((s) => s.openModal);
  const restartToken = useMissionUI((s) => s.restartToken);
  const narrate = useMissionUI((s) => s.narrate);
  const speed = useMissionUI((s) => s.speed);
  const stepKey = useMissionUI((s) => s.stepKey);
  const phase = useMissionUI((s) => s.phase);
  const strayed = useMissionUI((s) => s.strayed);
  const bottomInset = useMissionUI((s) => s.bottomInset);
  const recap = useMissionUI((s) => s.recap);
  const active = missionId !== null;

  // begin the current step whenever the mission / step / restart token changes; clean up when the mission is gone
  useEffect(() => {
    if (missionId === null) onMissionGone();
    else beginStep();
  }, [missionId, stepIdx, restartToken]);

  // the clock: one rAF loop while a mission exists (dt capped so a background tab never skips a whole step)
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(100, now - last);
      last = now;
      tick(dt);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);

  // manual navigation (Back, Escape, breadcrumb, double-tap zoom…) away from the step's scene → pause gracefully
  useEffect(() => {
    const cur = currentStep();
    if (!cur) return;
    if (level !== cur.step.levelId && level !== R.expectedLevel) {
      useLZ.getState().setMissionPlaying(false);
      useMissionUI.getState().setStrayed(true);
    }
  }, [level]);

  // another module opened a modal (tutor, quiz, labs…) → pause rather than keep narrating behind it
  useEffect(() => {
    if (missionId && openModal && openModal !== RECAP_MODAL_ID) useLZ.getState().setMissionPlaying(false);
  }, [openModal, missionId]);

  // optional voice narration follows play/pause, language, speed and step changes; never blocks anything
  useEffect(() => { syncSpeech(); }, [playing, narrate, lang, speed, stepKey, phase, strayed, missionId]);

  // A hidden tab must not keep narrating while its animation clock is suspended by the browser.
  useEffect(() => {
    if (!active) return;
    const visibility = () => {
      if (document.hidden) { cancelSpeech(); R.speechBusy = false; }
      else syncSpeech();
    };
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, [active]);

  useEffect(() => () => cancelSpeech(), []);

  return (
    <>
      {active && bottomInset > 0 && (
        // Layout guard. The frozen HUD stacks the left/right columns at the bottom and the "bottom" slot is absolutely
        // positioned, so the player would cover the scale ruler / info card. The picker panel renders a `.lz-m-guard`
        // marker in the left column while a mission runs; these rules pad both columns by the player's measured height and
        // cap the info card's height and width so it still fits beside the left column. (Needs :has(); without it the player simply floats over them.)
        <style>{`
div:has(> div > .lz-m-guard), div:has(> div > .lz-m-guard) + div { padding-bottom: ${bottomInset}px; }
div:has(> div > .lz-m-guard) + div aside { max-height: min(55vh, calc(100dvh - ${bottomInset}px - 8rem)); width: min(24rem, calc(100vw - 8.5rem)); }
`}</style>
      )}
      {recap && <MissionRecap key={recap.run} missionId={recap.missionId} />}
    </>
  );
}
