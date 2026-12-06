'use client';
/**
 * Session 7 — completion card: congratulations, the badge, the route through the levels, and a 3-question recap built at
 * runtime from the touched levels' quizzes (each level's data.ts → quiz) via getLevel(). If the levels ship no quiz items yet,
 * the card still congratulates and shows the route.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHost } from '../core/host';
import { getLevel } from '../core/registry';
import { T, tx, useLang } from '../core/i18n';
import { useLZ } from '../core/store';
import { useEscape } from './hooks';
import { RECAP_MODAL_ID } from './runner';
import { OPTION_LETTERS, S } from './strings';
import { useMissionUI } from './ui';
import { buildRecap, getMission, missionColor, touchedLevels } from './util';

/** S11: authored quizzes lean to options A/B (60/83/23/1 over A–D) — shuffle per presentation and remap `correct`. */
function shuffleOptions<Q extends { options: readonly unknown[]; correct: number }>(q: Q): Q {
  const perm = [0, 1, 2, 3];
  for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [perm[i], perm[j]] = [perm[j]!, perm[i]!]; }
  return { ...q, options: perm.map((k) => q.options[k]) as unknown as Q['options'], correct: perm.indexOf(q.correct) };
}

export function MissionRecap({ missionId }: { missionId: string }) {
  const def = getMission(missionId);
  const lang = useLang();
  const depth = useLZ((s) => s.depth);
  const host = useHost();
  const ref = useRef<HTMLDivElement>(null);
  const questions = useMemo(() => (def ? buildRecap(def, depth).map(shuffleOptions) : []), [def, depth]);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const close = useCallback(() => {
    useMissionUI.getState().closeRecap();
    if (useLZ.getState().openModal === RECAP_MODAL_ID) useLZ.getState().setOpenModal(null);
  }, []);
  useEscape(true, close);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus({ preventScroll: true });
    const trap = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') { e.stopPropagation(); return; }
      if (e.key !== 'Tab') return;
      const items = Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]') ?? [])
        .filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[hidden],[inert]'));
      if (!items.length) { e.preventDefault(); ref.current?.focus(); return; }
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === items[0] || !active || !items.includes(active))) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && (active === items[items.length - 1] || !active || !items.includes(active))) { e.preventDefault(); items[0].focus(); }
    };
    window.addEventListener('keydown', trap, true);
    return () => {
      window.removeEventListener('keydown', trap, true);
      const modal = useLZ.getState().openModal;
      if (modal && modal !== RECAP_MODAL_ID) return;
      const canRestore = previous && previous !== document.body && previous !== document.documentElement
        && previous.tabIndex >= 0 && !previous.matches(':disabled') && previous.isConnected
        && previous.getClientRects().length > 0 && !previous.closest('[hidden],[inert]');
      (canRestore ? previous : document.getElementById('lz-menu-trigger'))?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => () => { if (useLZ.getState().openModal === RECAP_MODAL_ID) useLZ.getState().setOpenModal(null); }, []);

  if (!def) return null;
  const color = missionColor(def.id);
  const q = questions[i];
  const finished = questions.length > 0 && i >= questions.length;

  const answer = (k: number) => {
    if (!q || picked !== null) return;
    const ok = k === q.correct;
    setPicked(k);
    if (ok) setScore((s) => s + 1);
    const prev = useLZ.getState().progress.quiz[q.id];
    if (ok || prev === undefined) useLZ.getState().recordQuiz(q.id, ok); // never overwrite an earlier correct answer with a miss
    host.onEvent?.({ t: 'quiz_answer', quizId: q.id, correct: ok });
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/65 p-3" onClick={close}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={tx(S.complete, lang)}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl border bg-slate-900/95 p-4 text-slate-100 shadow-2xl outline-none backdrop-blur"
        style={{ borderColor: `${color}66` }}
      >
        <div className="text-center">
          <div className="text-4xl" aria-hidden="true">🎉</div>
          <h2 className="mt-1 text-xl font-bold" style={{ color }}><T v={S.complete} /></h2>
          <p className="mt-1 text-sm text-slate-200"><span aria-hidden="true">{def.icon} </span><T v={def.title} /></p>
          <p className="mx-auto mt-2 inline-flex items-center gap-2 rounded-full border border-amber-300/40 bg-amber-300/10 px-3 py-1 text-xs font-medium text-amber-100">
            <span aria-hidden="true">🏅</span><T v={S.badge} />
          </p>
        </div>

        <div className="mt-3">
          <div className="text-[11px] uppercase tracking-wide text-slate-400"><T v={S.route} /></div>
          <ol className="mt-1 flex flex-wrap items-center gap-1 text-xs">
            {touchedLevels(def).map((id, k) => {
              const l = getLevel(id);
              return (
                <li key={id} className="flex items-center gap-1">
                  {k > 0 && <span className="text-slate-500" aria-hidden="true">›</span>}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-slate-200">{l ? <T v={l.title} /> : id}</span>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="mt-4 border-t border-white/10 pt-3">
          <h3 className="text-sm font-semibold text-teal-200"><T v={S.recap} /></h3>
          {questions.length === 0 && <p className="mt-2 text-xs text-slate-400"><T v={S.noQuiz} /></p>}

          {q && !finished && (
            <div className="mt-2" key={q.id}>
              <div className="text-[11px] text-slate-400"><T v={S.question} /> {i + 1} <T v={S.of} /> {questions.length}</div>
              <p className="mt-1 text-sm font-medium"><T v={q.question} /></p>
              <ul className="mt-2 flex flex-col gap-2">
                {q.options.map((o, k) => {
                  const isPicked = picked === k;
                  const isRight = picked !== null && k === q.correct;
                  const wrong = isPicked && k !== q.correct;
                  return (
                    <li key={k}>
                      <button
                        type="button"
                        disabled={picked !== null}
                        onClick={() => answer(k)}
                        className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 py-2 text-start text-sm transition ${isRight ? 'border-emerald-300/70 bg-emerald-400/15' : wrong ? 'border-rose-300/70 bg-rose-400/15' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                      >
                        <span className="grid h-6 min-w-6 place-items-center rounded-full bg-white/10 px-1 text-[11px] font-semibold" lang={lang}>{OPTION_LETTERS[lang][k]}</span>
                        <span className="flex-1"><T v={o} /></span>
                        {isRight && <span aria-hidden="true">✓</span>}
                        {wrong && <span aria-hidden="true">✗</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {picked !== null && (
                <div role="status" className="mt-2 rounded-lg bg-white/5 p-2 text-xs text-slate-200">
                  <b className={picked === q.correct ? 'text-emerald-300' : 'text-rose-300'}><T v={picked === q.correct ? S.correct : S.notQuite} /></b>{' '}
                  <T v={q.explanation} />
                  <div className="mt-2 flex justify-end">
                    <button type="button" onClick={() => { setI(i + 1); setPicked(null); }} className="min-h-11 rounded-full bg-teal-300 px-4 text-sm font-semibold text-slate-900 hover:bg-teal-200">
                      <T v={i + 1 < questions.length ? S.nextQ : S.seeScore} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {finished && (
            <p role="status" className="mt-2 rounded-lg bg-white/5 p-3 text-center text-sm">
              <T v={S.score} /> <b className="text-teal-200">{score} / {questions.length}</b> <T v={S.scoreOf} />
            </p>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            className="min-h-11 rounded-full border border-white/15 px-4 text-sm text-slate-100 hover:bg-white/10"
            onClick={() => { close(); useLZ.getState().startMission(def.id); }}
          ><T v={S.replay} /></button>
          <button
            type="button"
            className="min-h-11 rounded-full border border-white/15 px-4 text-sm text-slate-100 hover:bg-white/10"
            onClick={() => { close(); useMissionUI.getState().setPickerOpen(true); }}
          ><T v={S.moreMissions} /></button>
          <button type="button" className="min-h-11 rounded-full bg-teal-300 px-5 text-sm font-semibold text-slate-900 hover:bg-teal-200" onClick={close}><T v={S.close} /></button>
        </div>
      </div>
    </div>
  );
}
