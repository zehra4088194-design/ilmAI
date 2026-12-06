'use client';
import { useEffect } from 'react';
import { useLZ } from '../../core/store';
import { useSimOutputs } from '../../core/sim';
import { useExp } from '../store';
import { AudioEngine, dayness } from './engine';

let engine: AudioEngine | null = null;
const get = () => (engine ??= new AudioEngine());

/** Call from a click/tap handler. Creates + resumes the AudioContext inside the user gesture. */
export function setSoundOn(on: boolean) {
  const e = get();
  if (on && !e.supported) return;
  const ok = e.setMuted(!on);
  useExp.getState().set({ muted: !on || !ok });
}

/** Headless: syncs level / sim / settings into the engine and plays UI sounds. Disposes everything on unmount. */
export function AudioController() {
  const level = useLZ((s) => s.currentLevel);
  const hour = useLZ((s) => s.sim.hourOfDay);
  const quality = useLZ((s) => s.quality);
  const reduced = useLZ((s) => s.reducedMotion);
  const volume = useExp((s) => s.volume);
  const out = useSimOutputs();

  useEffect(() => { get().setLevel(level); }, [level]);
  useEffect(() => { get().setVolume(volume); }, [volume]);
  useEffect(() => {
    get().setParams({ day: dayness(hour), activity: out.lightReactionActivity, turnover: out.calvinTurnover, stomata: out.stomatalOpenness, reduced, quality });
  }, [hour, out.lightReactionActivity, out.calvinTurnover, out.stomatalOpenness, reduced, quality]);

  useEffect(() => {
    const unsub = useLZ.subscribe((s, p) => {
      if (s.focusedNode && s.focusedNode !== p.focusedNode) get().focusTick();
      if (s.transitionKey !== p.transitionKey) get().zoomSweep(s.direction);
    });
    return () => {
      unsub();
      engine?.dispose();
      engine = null;
      useExp.getState().set({ muted: true });
    };
  }, []);
  return null;
}
