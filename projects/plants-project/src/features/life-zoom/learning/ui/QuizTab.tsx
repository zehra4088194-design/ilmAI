'use client';
import { useMemo, useState } from 'react';
import { LEVEL_IDS } from '../../core/ids';
import { useHost } from '../../core/host';
import { T, tx, useLang } from '../../core/i18n';
import { getLevel, getLevels, getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { inspectNode, jumpToLevel } from '../../exploration/navigation';
import type { Bi, LevelId } from '../../core/types';
import { byDepth, getPool, poolForLevel, resolveDepth, type DepthFilter } from '../lib/pool';
import { EXAM_COUNT, EXAM_SEC_PER_Q, MIXED_COUNT, chosenOriginal, isRight, useLearn, type QuizSession } from '../lib/store';
import { Bar, Chip, Empty, L, SectionTitle, btn, btnPrimary, card, fmtTime, useNow } from './common';

const LETTERS = { en: ['A', 'B', 'C', 'D'], ur: ['الف', 'ب', 'ج', 'د'] };
const levelTitle = (id: LevelId): Bi => getLevel(id)?.title ?? L(id, id);

function useQuizEvents() {
  const host = useHost();
  return (r: { quizId: string; correct: boolean }[]) => r.forEach((x) => {
    try { host.onEvent?.({ t: 'quiz_answer', quizId: x.quizId, correct: x.correct }); } catch { /* host telemetry must not interrupt learning */ }
  });
}

/** Jump to the 3D scene for a question's node. */
function showIn3D(levelId: LevelId, nodeId?: string) {
  if (nodeId && getNode(nodeId)) inspectNode(nodeId);
  else jumpToLevel(levelId);
}

/* ───────────────────────── menu ───────────────────────── */
function Menu() {
  const lang = useLang();
  const appDepth = useLZ((s) => s.depth);
  const quiz = useLZ((s) => s.progress.quiz);
  const { quizLevel, quizDepth } = useLearn();
  const set = useLearn.getState();
  const [warn, setWarn] = useState<Bi | null>(null);
  const depth: DepthFilter = resolveDepth(quizDepth, appDepth);
  const pool = getPool();
  const levels = getLevels();

  const scoped = useMemo(() => byDepth(poolForLevel(quizLevel, pool), depth), [quizLevel, depth, pool]);
  const allScoped = useMemo(() => byDepth(pool, depth), [depth, pool]);
  const mistakes = allScoped.filter((q) => quiz[q.id] === false).length;
  const answered = pool.filter((q) => quiz[q.id] !== undefined).length;
  const correct = pool.filter((q) => quiz[q.id] === true).length;

  const start = (mode: Parameters<typeof set.startQuiz>[0], levelId?: LevelId | 'all') => {
    const ok = set.startQuiz(mode, { levelId });
    setWarn(ok ? null : mode === 'retry' ? L('No mistakes to retry — great job!', 'دوبارہ حل کرنے کے لیے کوئی غلطی نہیں، شاباش!') : L('No questions match this choice yet.', 'اس انتخاب کے لیے ابھی کوئی سوال نہیں۔'));
  };

  if (!pool.length) {
    return (
      <Empty icon="🚧" title={L('Quiz content is coming soon', 'کوئز کا مواد جلد آ رہا ہے')} hint={L('Meanwhile, explore the 3D levels and try the Board Q&A.', 'اس دوران تھری ڈی درجے دریافت کریں اور بورڈ سوال و جواب آزمائیں۔')}>
        <button className={btn} onClick={() => useLearn.getState().setTab('board')}><T v={L('Open Board Q&A', 'بورڈ سوال و جواب کھولیں')} /></button>
      </Empty>
    );
  }

  const depthOpts: { v: DepthFilter | 'auto'; l: Bi }[] = [
    { v: 'auto', l: L(appDepth === 'basic' ? 'Auto (Class 9–10)' : 'Auto (all)', appDepth === 'basic' ? 'خودکار (جماعت 9–10)' : 'خودکار (سب)') },
    { v: 'basic', l: L('Class 9–10', 'جماعت 9–10') },
    { v: 'advanced', l: L('Class 11–12 only', 'صرف جماعت 11–12') },
    { v: 'all', l: L('All', 'سب') },
  ];

  const modes: { id: string; icon: string; title: Bi; desc: Bi; run: () => void; n: number }[] = [
    { id: 'practice', icon: '🎯', title: L('Practice this level', 'اس درجے کی مشق'), desc: quizLevel === 'all' ? L('All levels, instant feedback', 'تمام درجے، فوری جواب') : L('Only the chosen level', 'صرف منتخب درجہ'), run: () => start('practice'), n: scoped.length },
    { id: 'mixed', icon: '🎲', title: L(`Mixed quiz (${MIXED_COUNT})`, `ملا جلا کوئز (${MIXED_COUNT})`), desc: L('Random questions from every level', 'ہر درجے سے بے ترتیب سوالات'), run: () => start('mixed', 'all'), n: Math.min(MIXED_COUNT, allScoped.length) },
    { id: 'smart', icon: '🧠', title: L('Smart review', 'سمارٹ ریویو'), desc: L('Missed and new questions first', 'پہلے غلط اور نئے سوالات'), run: () => start('smart', 'all'), n: Math.min(MIXED_COUNT, allScoped.length) },
    { id: 'retry', icon: '🔁', title: L('Retry my mistakes', 'اپنی غلطیاں دوبارہ حل کریں'), desc: L(`${mistakes} to review`, `${mistakes} سوالات جائزے کے لیے`), run: () => start('retry', 'all'), n: mistakes },
    { id: 'exam', icon: '⏱︎', title: L('Board exam mode', 'بورڈ امتحان موڈ'), desc: L(`${Math.min(EXAM_COUNT, allScoped.length)} questions · ${Math.min(EXAM_COUNT, allScoped.length)} min · no hints`, `${Math.min(EXAM_COUNT, allScoped.length)} سوالات · ${Math.min(EXAM_COUNT, allScoped.length)} منٹ · کوئی اشارہ نہیں`), run: () => start('exam', 'all'), n: Math.min(EXAM_COUNT, allScoped.length) },
  ];

  return (
    <div className="space-y-4">
      <div className={`${card} flex items-center justify-between gap-3`}>
        <div className="text-sm">
          <div className="font-semibold text-teal-100"><T v={L('Your quiz record', 'آپ کا کوئز ریکارڈ')} /></div>
          <div className="text-slate-300"><span dir="ltr">{answered}/{pool.length}</span> <T v={L('answered', 'حل شدہ')} /> · <span dir="ltr">{answered ? Math.round((correct / answered) * 100) : 0}%</span> <T v={L('correct', 'درست')} /></div>
        </div>
        <div className="w-28"><Bar value={correct} max={pool.length} label={tx(L('Mastered questions', 'مہارت یافتہ سوالات'), lang)} /></div>
      </div>

      <div>
        <SectionTitle><T v={L('Difficulty', 'مشکل کی سطح')} /></SectionTitle>
        <div className="flex flex-wrap gap-2" role="group" aria-label={tx(L('Question depth', 'سوالات کی سطح'), lang)}>
          {depthOpts.map((o) => <Chip key={o.v} active={quizDepth === o.v} onClick={() => set.setQuizDepth(o.v)}><T v={o.l} /></Chip>)}
        </div>
      </div>

      <div>
        <SectionTitle><T v={L('Level', 'درجہ')} /></SectionTitle>
        <div className="flex flex-wrap gap-2" role="group" aria-label={tx(L('Choose a level', 'درجہ منتخب کریں'), lang)}>
          <Chip active={quizLevel === 'all'} onClick={() => set.setQuizLevel('all')}><T v={L('All levels', 'تمام درجے')} /></Chip>
          {LEVEL_IDS.map((id) => {
            const n = byDepth(poolForLevel(id, pool), depth).length;
            const def = levels.find((l) => l.id === id);
            return (
              <Chip key={id} active={quizLevel === id} onClick={() => set.setQuizLevel(id)} label={`${id} ${def ? tx(def.title, lang) : ''} (${n})`}>
                <span dir="ltr" className="font-mono text-xs">{id.replace('L', '')}</span> <T v={levelTitle(id)} /> <span className="text-xs text-slate-400" dir="ltr">({n})</span>
              </Chip>
            );
          })}
        </div>
        {quizLevel !== 'all' && scoped.length === 0 && (
          <p className="mt-2 text-sm text-amber-200" role="status"><T v={L('Questions for this level are coming soon — try another level or explore it in 3D.', 'اس درجے کے سوالات جلد آ رہے ہیں — کوئی اور درجہ آزمائیں یا اسے تھری ڈی میں دیکھیں۔')} /></p>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {modes.map((m) => (
          <button key={m.id} type="button" disabled={m.n === 0} onClick={m.run}
            className={`min-h-16 rounded-2xl border p-3 text-start transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-40 ${m.id === 'exam' ? 'border-amber-300/40 bg-amber-300/10 hover:bg-amber-300/15' : 'border-white/10 bg-white/[0.04] hover:bg-white/10'}`}>
            <div className="flex items-center gap-2 font-semibold"><span aria-hidden className="text-xl">{m.icon}</span><T v={m.title} /></div>
            <div className="mt-0.5 text-sm text-slate-400"><T v={m.desc} /></div>
          </button>
        ))}
      </div>
      {warn && <p className="text-sm text-amber-200" role="alert"><T v={warn} /></p>}
    </div>
  );
}

/* ───────────────────────── question ───────────────────────── */
function Question({ s }: { s: QuizSession }) {
  const lang = useLang();
  const emit = useQuizEvents();
  const it = s.items[s.idx]!;
  const pick = s.picks[s.idx] ?? null;
  const exam = s.mode === 'exam';
  const revealed = !exam && pick !== null;
  const letters = LETTERS[lang];
  const set = useLearn.getState();
  const last = s.idx === s.items.length - 1;
  const node = it.q.nodeId ? getNode(it.q.nodeId) : undefined;

  const choose = (i: number) => { const r = set.answer(i); if (r) emit([r]); };
  const finish = () => emit(set.finishQuiz());

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 text-sm text-slate-300">
        <span><T v={L(`Question ${s.idx + 1} of ${s.items.length}`, `سوال ${s.idx + 1} از ${s.items.length}`)} /></span>
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs"><T v={levelTitle(it.q.levelId)} /> · <T v={it.q.depth === 'advanced' ? L('Class 11–12', 'جماعت 11–12') : L('Class 9–10', 'جماعت 9–10')} />{it.q.boardStyle ? ' · 🏫' : ''}</span>
      </div>
      <Bar value={s.idx + (revealed ? 1 : 0)} max={s.items.length} label={tx(L('Quiz progress', 'کوئز کی پیش رفت'), lang)} />
      <h3 className="text-lg font-semibold leading-snug"><T v={it.q.question} /></h3>
      <div role="radiogroup" aria-label={tx(it.q.question, lang)} className="space-y-2">
        {it.perm.map((orig, di) => {
          const opt = it.q.options[orig]!;
          const isPick = pick === di;
          const right = orig === it.q.correct;
          const tone = revealed
            ? right ? 'border-emerald-400 bg-emerald-400/15' : isPick ? 'border-rose-400 bg-rose-400/15' : 'border-white/10 opacity-70'
            : isPick ? 'border-teal-300 bg-teal-400/15' : 'border-white/15 bg-white/[0.04] hover:bg-white/10';
          return (
            <button key={di} type="button" role="radio" aria-checked={isPick} disabled={revealed} onClick={() => choose(di)}
              className={`flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2 text-start transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${tone}`}>
              <span className="grid h-7 min-w-7 place-items-center rounded-full bg-white/10 px-1 text-xs font-semibold" aria-hidden>{letters[di]}</span>
              <span className="flex-1"><T v={opt} /></span>
              {revealed && right && <span aria-label={tx(L('Correct answer', 'درست جواب'), lang)}>✓</span>}
              {revealed && isPick && !right && <span aria-label={tx(L('Your wrong answer', 'آپ کا غلط جواب'), lang)}>✗</span>}
            </button>
          );
        })}
      </div>

      {revealed && (
        <div role="status" className={`rounded-xl border p-3 text-sm ${isRight(it, pick) ? 'border-emerald-400/50 bg-emerald-400/10' : 'border-rose-400/50 bg-rose-400/10'}`}>
          <p className="font-semibold"><T v={isRight(it, pick) ? L('✓ Correct!', '✓ درست!') : L('✗ Not quite', '✗ درست نہیں')} /></p>
          <p className="mt-1 text-slate-200"><T v={it.q.explanation} /></p>
          {node && (
            <button type="button" className={`${btn} mt-2`} onClick={() => showIn3D(it.q.levelId, it.q.nodeId)}>🔍 <T v={L('See it in 3D', 'تھری ڈی میں دیکھیں')} /> — <T v={node.label} /></button>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-1">
        <button type="button" className={btn} disabled={s.idx === 0 || (!exam)} onClick={() => set.setIdx(s.idx - 1)} hidden={!exam}><T v={L('← Previous', '← پچھلا')} /></button>
        {!exam && <button type="button" className={btn} onClick={() => set.closeQuiz()}><T v={L('Quit', 'ختم کریں')} /></button>}
        <div className="flex gap-2">
          {exam && !last && <button type="button" className={btn} onClick={() => set.setIdx(s.idx + 1)}><T v={L('Next →', 'اگلا →')} /></button>}
          {exam && last && <button type="button" className={btnPrimary} onClick={finish}><T v={L('Submit exam', 'امتحان جمع کریں')} /></button>}
          {!exam && (last
            ? <button type="button" className={btnPrimary} disabled={pick === null} onClick={finish}><T v={L('See results', 'نتیجہ دیکھیں')} /></button>
            : <button type="button" className={btnPrimary} disabled={pick === null} onClick={() => set.setIdx(s.idx + 1)}><T v={L('Next →', 'اگلا →')} /></button>)}
        </div>
      </div>
    </div>
  );
}

function ExamBar({ s }: { s: QuizSession }) {
  const lang = useLang();
  const now = useNow(!s.finished);
  const left = Math.max(0, Math.ceil((s.startedAt + (s.limitSec ?? 0) * 1000 - now) / 1000));
  return (
    <div className="mb-3 space-y-2">
      <div className="flex items-center justify-between rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-sm">
        <span className="font-semibold">⏱︎ <T v={L('Board exam mode', 'بورڈ امتحان موڈ')} /></span>
        <span dir="ltr" className={`font-mono text-base ${left < 60 ? 'text-rose-300' : 'text-amber-200'}`} role="timer" aria-label={tx(L('Time left', 'باقی وقت'), lang)}>{fmtTime(left)}</span>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={tx(L('Jump to question', 'سوال پر جائیں'), lang)}>
        {s.items.map((_, i) => (
          <button key={i} type="button" onClick={() => useLearn.getState().setIdx(i)} aria-current={i === s.idx}
            aria-label={`${i + 1} ${s.picks[i] !== null ? tx(L('answered', 'حل شدہ'), lang) : tx(L('not answered', 'حل نہیں'), lang)}`}
            className={`grid h-9 w-9 place-items-center rounded-lg border text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${i === s.idx ? 'border-teal-300 bg-teal-400/25' : s.picks[i] !== null ? 'border-white/30 bg-white/15' : 'border-white/10 bg-transparent text-slate-400'}`}>
            {s.picks[i] !== null ? `${i + 1}•` : i + 1}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── results ───────────────────────── */
function Results({ s }: { s: QuizSession }) {
  const [review, setReview] = useState(false);
  const set = useLearn.getState();
  const total = s.items.length;
  const answered = s.picks.filter((p) => p !== null).length;
  const correct = s.items.filter((it, i) => isRight(it, s.picks[i] ?? null)).length;
  const pct = total ? Math.round((correct / total) * 100) : 0;
  const secs = Math.round(((s.finishedAt ?? Date.now()) - s.startedAt) / 1000);
  const wrongItems = s.items.filter((it, i) => s.picks[i] !== null && !isRight(it, s.picks[i] ?? null));
  const verdict = pct >= 80 ? L('Excellent work! 🌟', 'بہت عمدہ! 🌟') : pct >= 50 ? L('Good effort — review the misses.', 'اچھی کوشش — غلطیوں کا جائزہ لیں۔') : L('Keep going — practice makes perfect.', 'ہمت نہ ہاریں — مشق سے مہارت آتی ہے۔');

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-sm text-slate-400"><T v={s.mode === 'exam' ? L('Board exam results', 'بورڈ امتحان کا نتیجہ') : L('Results', 'نتیجہ')} /></p>
        <p className="text-5xl font-bold text-teal-200" dir="ltr">{pct}%</p>
        <p className="mt-1 text-slate-200"><T v={verdict} /></p>
      </div>
      <div className="grid grid-cols-3 gap-2 text-center text-sm">
        <div className={card}><div className="text-xl font-semibold text-emerald-300" dir="ltr">{correct}</div><T v={L('Correct', 'درست')} /></div>
        <div className={card}><div className="text-xl font-semibold text-rose-300" dir="ltr">{answered - correct}</div><T v={L('Wrong', 'غلط')} /></div>
        <div className={card}><div className="text-xl font-semibold text-slate-300" dir="ltr">{total - answered}</div><T v={L('Skipped', 'چھوڑے')} /></div>
      </div>
      <p className="text-center text-sm text-slate-400"><T v={L('Time', 'وقت')} />: <span dir="ltr">{fmtTime(secs)}</span>{s.limitSec ? <span dir="ltr"> / {fmtTime(s.limitSec)}</span> : null}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button className={btn} onClick={() => setReview((v) => !v)} aria-expanded={review}>🔎 <T v={L('Review answers', 'جوابات کا جائزہ')} /></button>
        <button className={btnPrimary} disabled={!wrongItems.length} onClick={() => { set.startQuiz('retry', { items: wrongItems.map((w) => w.q) }); }}>🔁 <T v={L('Retry mistakes', 'غلطیاں دوبارہ حل کریں')} /> ({wrongItems.length})</button>
        <button className={btn} onClick={() => set.closeQuiz()}><T v={L('Back to menu', 'مینو پر واپس')} /></button>
      </div>
      {review && (
        <ol className="space-y-3">
          {s.items.map((it, i) => {
            const p = s.picks[i] ?? null;
            const ok = isRight(it, p);
            const mine = chosenOriginal(it, p);
            return (
              <li key={it.q.id} className={`${card} text-sm`}>
                <p className="font-semibold"><span aria-hidden>{p === null ? '➖' : ok ? '✅' : '❌'}</span> <span dir="ltr" className="text-slate-400">{i + 1}.</span> <T v={it.q.question} /></p>
                <p className="mt-1 text-emerald-200"><T v={L('Correct answer', 'درست جواب')} />: <T v={it.q.options[it.q.correct]} /></p>
                {mine !== null && !ok && <p className="text-rose-200"><T v={L('Your answer', 'آپ کا جواب')} />: <T v={it.q.options[mine]!} /></p>}
                {p === null && <p className="text-slate-400"><T v={L('Not answered', 'جواب نہیں دیا')} /></p>}
                <p className="mt-1 text-slate-300"><T v={it.q.explanation} /></p>
                {it.q.nodeId && getNode(it.q.nodeId) && <button className={`${btn} mt-2`} onClick={() => showIn3D(it.q.levelId, it.q.nodeId)}>🔍 <T v={L('See it in 3D', 'تھری ڈی میں دیکھیں')} /></button>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

export function QuizTab() {
  const s = useLearn((st) => st.session);
  if (!s) return <Menu />;
  if (s.finished) return <Results s={s} />;
  return (
    <div>
      {s.mode === 'exam' && <ExamBar s={s} />}
      <Question key={`${s.id}-${s.idx}`} s={s} />
      {s.mode === 'exam' && <p className="mt-3 text-center text-xs text-slate-500"><T v={L(`${EXAM_SEC_PER_Q}s per question · no hints · answers shown at the end`, `ہر سوال کے لیے ${EXAM_SEC_PER_Q} سیکنڈ · کوئی اشارہ نہیں · جوابات آخر میں`)} /></p>}
    </div>
  );
}
