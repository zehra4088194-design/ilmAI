'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getLevel, getLevels, getNode } from '../core/registry';
import { useLZ } from '../core/store';
import { T, tx } from '../core/i18n';
import type { LevelId, SimInputs } from '../core/types';
import { useEngine } from '../engine/state';
import { useMenu } from '../exploration/menuState';
import { BEATS, SETTLE_MS, TOUR_BASE_SIM, TOUR_TOTAL_MS } from './tourScript';
import { S } from './strings';
import { CAPTION_PX, useExp } from './store';
import { WakeLock, fullscreenSupported, toggleFullscreen } from './device';
import { useEscape } from './ui';

interface Start { level: LevelId; histLen: number; sim: SimInputs; focused: string | null }
const fmt = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** ~3-minute auto-play cinematic. Driven ONLY via store actions (goToLevel, focusNode, setSim). Independent of missions. */
export function Tour({ onExit }: { onExit: () => void }) {
  const lang = useLZ((s) => s.lang);
  const cap = useExp((s) => s.captionSize);
  const modalOpen = useLZ((s) => !!s.openModal);
  const menuOpen = useMenu((s) => s.open);
  const renderedLevel = useEngine((s) => s.renderedLevel);
  const transitioning = useEngine((s) => s.transitioning);
  const webgl = useEngine((s) => s.webgl);
  const sceneError = useEngine((s) => !!s.levelError);
  const blocked = modalOpen || menuOpen;
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [fsOk, setFsOk] = useState(false);
  const [run, setRun] = useState(0);

  const timers = useRef<number[]>([]);
  const startedIdx = useRef(-1);
  const elapsed = useRef(0);
  const t0 = useRef(0);
  const epoch = useRef(0);
  const focusAt = useRef(0);
  const expected = useRef<LevelId | null>(null);
  const start = useRef<Start | null>(null);
  const wake = useRef<WakeLock | null>(null);
  const exiting = useRef(false);

  const clear = () => { timers.current.forEach((t) => clearTimeout(t)); timers.current = []; };

  /* begin: remember where the student was, tidy the HUD state, keep the screen awake */
  useEffect(() => {
    const s = useLZ.getState();
    start.current ??= { level: s.currentLevel, histLen: s.history.length, sim: s.sim, focused: s.focusedNode };
    if (s.mission) s.stopMission();
    s.setOpenModal(null);
    wake.current = new WakeLock();
    wake.current.acquire();
    setFsOk(fullscreenSupported());
    return () => { clear(); wake.current?.release(); wake.current = null; };
  }, []);

  /* guard: user takes over (navigates, opens a modal, starts a mission) */
  useEffect(() => useLZ.subscribe((s) => {
    if (exiting.current) return;
    if (s.mission) { exit(false); return; }
    if (s.openModal) setPaused(true);
    if (expected.current && s.currentLevel !== expected.current) setPaused(true);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  useEffect(() => {
    if (blocked) setPaused(true);
  }, [blocked]);
  useEffect(() => {
    const pauseHidden = () => { if (document.hidden) setPaused(true); };
    document.addEventListener('visibilitychange', pauseHidden);
    return () => document.removeEventListener('visibilitychange', pauseHidden);
  }, []);

  /* beat runner */
  useEffect(() => {
    if (paused || finished || blocked || exiting.current) return;
    const beat = BEATS[idx];
    if (!beat) return;
    const myEpoch = epoch.current;
    const st = useLZ.getState();
    if (st.currentLevel !== beat.level) { elapsed.current = 0; startedIdx.current = -1; }
    if (startedIdx.current !== idx) {
      startedIdx.current = idx;
      const changed = st.currentLevel !== beat.level;
      expected.current = beat.level;
      if (changed) st.goToLevel(beat.level);
      st.setSim({ ...TOUR_BASE_SIM, ...beat.sim });
      st.focusNode(null);
      focusAt.current = SETTLE_MS;
    }
    // Wait for the actual scene commit and camera transition; slow chunks must not consume a beat.
    const engine = useEngine.getState();
    if (engine.renderedLevel !== beat.level || engine.transitioning || engine.webgl !== 'ok' || engine.levelError) return;
    const off = elapsed.current;
    t0.current = performance.now();
    if (beat.focus && focusAt.current - off > -1) {
      const f = beat.focus;
      timers.current.push(window.setTimeout(() => { if (epoch.current === myEpoch && useLZ.getState().currentLevel === beat.level && getNode(f)) useLZ.getState().focusNode(f); }, Math.max(0, focusAt.current - off)));
    } else if (beat.focus && off > focusAt.current && getNode(beat.focus)) {
      useLZ.getState().focusNode(beat.focus);
    }
    timers.current.push(window.setTimeout(() => {
      if (idx + 1 >= BEATS.length) { useLZ.getState().focusNode(null); useLZ.getState().awardBadge('grand-tour-complete'); wake.current?.release(); setFinished(true); }
      else { epoch.current++; elapsed.current = 0; setIdx(idx + 1); }
    }, Math.max(0, beat.ms - off)));
    return () => {
      clear();
      if (epoch.current === myEpoch) elapsed.current += performance.now() - t0.current;
    };
  }, [idx, paused, finished, run, blocked, renderedLevel, transitioning, webgl, sceneError]);

  const go = useCallback((to: number) => {
    const n = Math.min(BEATS.length - 1, Math.max(0, to));
    epoch.current++; elapsed.current = 0; startedIdx.current = -1;
    wake.current?.acquire();
    setFinished(false); setPaused(false); setIdx(n); setRun((r) => r + 1);
  }, []);

  /** restore the student's own view, then close */
  function exit(restore: boolean) {
    if (exiting.current) return;
    exiting.current = true; clear();
    const s = useLZ.getState(); const b = start.current;
    if (b && restore) {
      s.focusNode(null);
      s.setSim(b.sim);
      const crumbs = [...s.history, s.currentLevel];
      if (crumbs[b.histLen] === b.level) s.jumpToCrumb(b.histLen); else s.goToLevel(b.level);
      if (b.focused && getNode(b.focused)) useLZ.getState().focusNode(b.focused);
    }
    wake.current?.release();
    onExit();
  }

  const replay = () => { exiting.current = false; epoch.current++; elapsed.current = 0; startedIdx.current = -1; setFinished(false); setPaused(false); setIdx(0); setRun((r) => r + 1); wake.current?.acquire(); };

  useEscape(!blocked, () => exit(true));
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented || blocked) return;
      const target = e.target as HTMLElement | null;
      if (target?.isContentEditable || target?.closest('input,textarea,select,[contenteditable=true]')) return;
      if (e.key === ' ' && target?.tagName !== 'BUTTON') { e.preventDefault(); e.stopImmediatePropagation(); setPaused((p) => !p); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); go(idx + (e.key === 'ArrowRight' ? 1 : -1)); }
    };
    window.addEventListener('keydown', h, true);
    return () => window.removeEventListener('keydown', h, true);
  }, [go, idx, blocked]);

  const beat = BEATS[Math.min(idx, BEATS.length - 1)]!;
  const lvl = getLevel(beat.level);
  const levels = getLevels().filter((l) => BEATS.some((b) => b.level === l.id));
  const doneMs = BEATS.slice(0, idx).reduce((a, x) => a + x.ms, 0);
  const lvlIdx = levels.findIndex((l) => l.id === beat.level);

  if (blocked) return null;

  return (
    <div dir={lang === 'ur' ? 'rtl' : 'ltr'} className="pointer-events-none absolute inset-x-0 top-0 z-30 text-slate-100">
      <div className="pointer-events-auto bg-gradient-to-b from-slate-950/90 via-slate-950/75 to-transparent px-3 pb-4 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-sm">
        <div className="flex gap-1" role="progressbar" aria-valuemin={0} aria-valuemax={BEATS.length} aria-valuenow={finished ? BEATS.length : idx + 1} aria-label={tx(S.tour, lang)}>
          {levels.map((l) => {
            const idxs = BEATS.map((b, k) => (b.level === l.id ? k : -1)).filter((k) => k >= 0);
            const done = finished || (idxs.length > 0 && idxs.every((k) => k < idx));
            const cur = !finished && l.id === beat.level;
            return <span key={l.id} className="h-1.5 flex-1 rounded-full" style={{ background: done ? '#2dd4bf' : cur ? l.theme.accent : 'rgba(255,255,255,.15)', opacity: cur ? 1 : done ? 0.9 : 1 }} />;
          })}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-teal-200">{lvl ? <T v={lvl.title} /> : beat.level}</div>
            <div className="truncate text-xs text-slate-400"><span aria-hidden>🎬</span> <span className="sr-only"><T v={S.tour} /> </span>{finished ? <T v={S.tourDone} /> : <><span dir="ltr">{lvlIdx + 1}/{levels.length} · {fmt(TOUR_TOTAL_MS - doneMs)}</span>{lvl && <span dir="ltr" className="hidden font-mono text-amber-300 sm:inline"> · {lvl.scaleLabel}</span>}</>}</div>
          </div>
          {!finished && (<>
            <button type="button" className="lzx-btn" aria-label={tx(S.prev, lang)} onClick={() => go(idx - 1)}>⏮︎</button>
            <button type="button" className="lzx-btn" aria-label={tx(paused ? S.play : S.pause, lang)} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>{paused ? '▶︎' : '⏸︎'}</button>
            <button type="button" className="lzx-btn" aria-label={tx(S.skipBeat, lang)} onClick={() => go(idx + 1)}>⏭︎</button>
          </>)}
          {fsOk && <span className="hidden sm:inline-flex"><button type="button" className="lzx-btn" aria-label={tx(S.fullscreen, lang)} onClick={() => void toggleFullscreen()}>⛶</button></span>}
          <button type="button" className="lzx-btn" aria-label={tx(S.exit, lang)} onClick={() => exit(true)}>✕</button>
        </div>
        <div role="status" aria-live="polite" className="mt-1.5 min-h-[2.75rem] max-w-3xl leading-snug text-slate-100 drop-shadow" style={{ fontSize: CAPTION_PX[cap] }}>
          {finished ? (
            <div>
              <div className="font-bold text-amber-300"><T v={S.tourDone} /></div>
              <div className="text-slate-300" style={{ fontSize: CAPTION_PX[cap] - 2 }}><T v={S.tourDoneSub} /></div>
              <div className="mt-2 flex gap-2">
                <button type="button" className="lzx-btn" onClick={replay}>↻ <T v={S.replay} /></button>
                <button type="button" className="lzx-btn lzx-primary" onClick={() => exit(true)}><T v={S.keepExploring} /></button>
              </div>
            </div>
          ) : (
            <><T v={beat.caption} />{paused && <span className="ms-2 rounded bg-amber-400/20 px-1.5 text-xs text-amber-200"><T v={S.tourPaused} /></span>}</>
          )}
        </div>
      </div>
    </div>
  );
}
