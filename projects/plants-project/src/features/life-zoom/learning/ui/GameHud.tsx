'use client';
import { useCallback, useEffect } from 'react';
import { LEVEL_IDS } from '../../core/ids';
import { T, tx, useLang } from '../../core/i18n';
import { getLevel, getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { useEngine } from '../../engine/state';
import { useExp } from '../../experience/store';
import { useMenu } from '../../exploration/menuState';
import { useExplore } from '../../exploration/state';
import { gameContextKey, useLearn } from '../lib/store';
import { btn, btnPrimary, fmtTime, L, useKeyGuard, useNow } from './common';

/** Overlay slot: compact bottom panel for the label game (the Learn sheet closes while playing so the scene stays visible). */
export function GameHud() {
  const lang = useLang();
  const game = useLearn((s) => s.game);
  const current = useLZ((s) => s.currentLevel);
  const modalOpen = useLZ((s) => !!s.openModal);
  const menuOpen = useMenu((s) => s.open);
  const experienceOpen = useExp((s) => s.tourOpen || s.introOpen || s.coachOpen);
  const sceneReady = useEngine((s) => s.renderedLevel === current && !s.transitioning && s.webgl === 'ok' && !s.levelError);
  const contextKey = useExplore((s) => gameContextKey(current, s));
  const active = !!game && game.levelId === current && game.contextKey === contextKey;
  const blocked = modalOpen || menuOpen || experienceOpen || !sceneReady;
  const end = useCallback(() => useLearn.getState().endGame(), []);
  const onEsc = useCallback(() => {
    const g = useLearn.getState().game;
    if (g?.selected) useLearn.getState().selectPin(null); else end();
  }, [end]);
  useKeyGuard(active && !blocked, onEsc);
  const now = useNow(!!game && !game.finishedAt);

  // Replacing a specimen within one level also invalidates its numbered targets.
  useEffect(() => { if (game && !active) useLearn.getState().endGame(); }, [game, active]);

  if (!game || !active) return null;
  const hideAnswers = !game.finishedAt ? <style>{'[data-lz-node-label]{display:none!important}'}</style> : null;
  if (blocked) return hideAnswers;
  const level = getLevel(game.levelId);
  const set = useLearn.getState();
  const done = game.pins.filter((p) => p.state === 'done').length;
  const sel = game.pins.find((p) => p.nodeId === game.selected) ?? null;
  const elapsed = Math.round(((game.finishedAt ?? now) - game.startedAt) / 1000);
  const idx = LEVEL_IDS.indexOf(game.levelId);
  const nextId = LEVEL_IDS[idx + 1];
  const firstTry = game.pins.filter((p) => p.firstTry).length;

  const playNext = () => {
    if (!nextId) return;
    useLZ.getState().goToLevel(nextId);
    if (!set.startGame(nextId)) set.endGame();
  };

  return (
    <>{hideAnswers}
    <div className="absolute inset-x-0 bottom-0 flex justify-center px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]" dir={lang === 'ur' ? 'rtl' : 'ltr'}>
      <section aria-label={tx(L('Label game', 'نام لکھنے کا کھیل'), lang)} className="pointer-events-auto w-full max-w-xl rounded-2xl border border-teal-300/30 bg-slate-950/90 p-3 text-slate-100 shadow-2xl backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-teal-200">🏷️ {level ? <T v={level.title} /> : null}</span>
          <span className="flex items-center gap-3" aria-live="off">
            <span>⭐ <span dir="ltr">{game.score}</span></span>
            <span>🔥 <span dir="ltr">{game.streak}</span></span>
            <span dir="ltr" className="font-mono">⏱︎ {fmtTime(elapsed)}</span>
            <span dir="ltr" className="text-slate-400">{done}/{game.pins.length}</span>
          </span>
          <button type="button" className={btn} onClick={end} aria-label={tx(L('Exit game', 'کھیل سے باہر'), lang)}>✕ <T v={L('Exit', 'باہر')} /></button>
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {game.flash ? tx(game.flash.ok ? L('Correct!', 'درست!') : L('Not quite, try again', 'درست نہیں، دوبارہ کوشش کریں'), lang) : ''}
        </p>

        {game.finishedAt ? (
          <div className="mt-3 space-y-2 text-center">
            <p className="text-xl font-bold text-amber-200">🎉 <T v={L('All labelled!', 'سب نام لگ گئے!')} /></p>
            <p className="text-sm text-slate-300">
              <T v={L('Score', 'اسکور')} /> <b dir="ltr">{game.score}</b> · <T v={L('First-try', 'پہلی کوشش')} /> <b dir="ltr">{firstTry}/{game.pins.length}</b> · <T v={L('Best streak', 'بہترین سلسلہ')} /> <b dir="ltr">{game.best}</b> · <b dir="ltr">{fmtTime(elapsed)}</b>
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className={btn} onClick={() => { if (!set.startGame(game.levelId)) set.endGame(); }}>↻ <T v={L('Play again', 'دوبارہ کھیلیں')} /></button>
              {nextId && getLevel(nextId) && <button type="button" className={btnPrimary} onClick={playNext}>➡ <T v={L('Next level', 'اگلا درجہ')} />: <T v={getLevel(nextId)!.title} /></button>}
              <button type="button" className={btn} onClick={end}><T v={L('Done', 'مکمل')} /></button>
            </div>
          </div>
        ) : sel ? (
          <div className="mt-2 space-y-2">
            <p className="text-base font-semibold"><T v={L(`What is pin ${sel.n}?`, `پن ${sel.n} کیا ہے؟`)} /></p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" role="group" aria-label={tx(L(`Answers for pin ${sel.n}`, `پن ${sel.n} کے جوابات`), lang)}>
              {sel.options.map((id) => {
                const n = getNode(id);
                const wrong = sel.wrong.includes(id);
                return (
                  <button key={id} type="button" disabled={wrong} onClick={() => set.choose(id)}
                    className={`min-h-11 rounded-xl border px-3 py-2 text-start text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${wrong ? 'border-rose-400/40 bg-rose-400/10 line-through opacity-70' : 'border-white/15 bg-white/5 hover:bg-white/10'}`}>
                    {wrong ? '✗ ' : ''}{n ? <T v={n.label} /> : id}
                  </button>
                );
              })}
            </div>
            <button type="button" className="text-sm text-slate-400 underline" onClick={() => set.selectPin(null)}><T v={L('← Back to pins', '← پنوں کی فہرست پر')} /></button>
          </div>
        ) : (
          <div className="mt-2 space-y-2">
            <p className="text-sm text-slate-300"><T v={L('Tap a numbered pin on the scene (or choose one below).', 'منظر میں نمبر والا پن دبائیں (یا نیچے سے چنیں)۔')} /></p>
            <ul className="flex flex-wrap gap-2" aria-label={tx(L('Pins', 'پن'), lang)}>
              {game.pins.map((p) => (
                <li key={p.nodeId}>
                  <button type="button" disabled={p.state === 'done'} onClick={() => set.selectPin(p.nodeId)}
                    aria-label={p.state === 'done' ? `${tx(L('Pin', 'پن'), lang)} ${p.n}: ${tx(getNode(p.nodeId)?.label ?? L(p.nodeId, p.nodeId), lang)} ✓` : `${tx(L('Pin', 'پن'), lang)} ${p.n}`}
                    className={`grid h-11 min-w-11 place-items-center rounded-full border px-3 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${p.state === 'done' ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200' : 'border-teal-300/60 bg-teal-400/10 hover:bg-teal-400/20'}`}>
                    {p.state === 'done' ? '✓' : p.n}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
    </>
  );
}
