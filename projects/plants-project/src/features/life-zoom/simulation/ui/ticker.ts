'use client';
import { useEffect, useRef } from 'react';
import { useLZ } from '../../core/store';

/**
 * The ONE day/night ticker. A module-level owner token guarantees that, even if the host mounts the control panel twice
 * (React StrictMode, hot reload, duplicated slots), only one requestAnimationFrame loop advances `sim.hourOfDay`.
 * - runs only while sim.autoDayNight is true and the tab is visible
 * - commits to the store at ≤ 25 Hz (smooth enough, cheap for the 3-D scenes that subscribe)
 * - reducedMotion: no smooth sweep; the clock jumps in whole hours at the same average rate
 */
let owner = 0;
let seq = 0;
const waiting = new Map<number, () => void>();

export function useDayNightTicker(speed: number) {
  const speedRef = useRef(speed);
  speedRef.current = speed;
  useEffect(() => {
    const me = ++seq;
    let release = () => {};
    const acquire = () => {
      if (owner !== 0) return;
      owner = me;
      let raf = 0, last = 0, lastCommit = 0, pending = 0, hourAcc = 0, running = false;
      const BASE_HPS = 0.5; // hours per second at 1× → a full day in 48 s

      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        const st = useLZ.getState();
        if (document.hidden || !st.sim.autoDayNight) { last = 0; if (!st.sim.autoDayNight) stop(); return; }
        if (!last) { last = t; lastCommit = t; return; }
        const dt = Math.min(0.1, (t - last) / 1000);
        last = t;
        const hours = dt * BASE_HPS * speedRef.current;
        if (st.reducedMotion) {
          hourAcc += hours;
          if (hourAcc >= 1) { const n = Math.floor(hourAcc); hourAcc -= n; pending += n; lastCommit = 0; }
        } else pending += hours;
        if (pending > 0 && t - lastCommit >= 40) {
          const h = (((st.sim.hourOfDay + pending) % 24) + 24) % 24;
          pending = 0; lastCommit = t;
          st.setSim({ hourOfDay: h });
        }
      };
      const start = () => { if (!running && !document.hidden) { running = true; last = 0; raf = requestAnimationFrame(loop); } };
      const stop = () => { running = false; cancelAnimationFrame(raf); last = 0; pending = 0; };
      const unsub = useLZ.subscribe((s) => { if (s.sim.autoDayNight) start(); else stop(); });
      if (useLZ.getState().sim.autoDayNight) start();
      const onVis = () => { if (document.hidden) stop(); else if (useLZ.getState().sim.autoDayNight) start(); };
      document.addEventListener('visibilitychange', onVis);
      release = () => { unsub(); stop(); document.removeEventListener('visibilitychange', onVis); };
    };
    waiting.set(me, acquire);
    acquire();
    return () => {
      waiting.delete(me);
      if (owner !== me) return;
      release();
      owner = 0;
      waiting.values().next().value?.();
    };
  }, []);
}
