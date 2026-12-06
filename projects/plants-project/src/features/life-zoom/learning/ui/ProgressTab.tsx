'use client';
import { useMemo } from 'react';
import { T, tx, useLang } from '../../core/i18n';
import { useLZ } from '../../core/store';
import type { LevelId } from '../../core/types';
import { LEVEL_IDS } from '../../core/ids';
import { BADGES } from '../data/badges';
import { boardQA } from '../data/board-qa';
import { buildStats, learningBadgeCount, readinessLabel, type LevelStat } from '../lib/stats';
import { useLearn } from '../lib/store';
import { Bar, L, SectionTitle, btn, btnPrimary, card } from './common';

function Ring({ value, label }: { value: number; label: string }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <svg width="112" height="112" viewBox="0 0 112 112" role="img" aria-label={`${label}: ${value}%`}>
      <circle cx="56" cy="56" r={r} fill="none" stroke="rgba(255,255,255,.12)" strokeWidth="10" />
      <circle cx="56" cy="56" r={r} fill="none" stroke="#2dd4bf" strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 56 56)" />
      <text x="56" y="63" textAnchor="middle" fontSize="24" fontWeight="700" fill="#e2e8f0">{value}%</text>
    </svg>
  );
}

function goExplore(id: LevelId) {
  const lz = useLZ.getState();
  lz.goToLevel(id);
  lz.setOpenModal(null);
}
function practice(id: LevelId) {
  const l = useLearn.getState();
  l.setTab('quiz');
  l.setQuizLevel(id);
  l.startQuiz('practice', { levelId: id });
}
function boardFor(id: LevelId) {
  const l = useLearn.getState();
  l.setBoard({ level: id, practiced: 'todo', q: '', kind: 'all', band: 'all' });
  l.setTab('board');
}

function Reasons({ l }: { l: LevelStat }) {
  const parts: ReturnType<typeof L>[] = [];
  if (l.wrong > 0) parts.push(L(`${l.wrong} missed question${l.wrong > 1 ? 's' : ''}`, `${l.wrong} غلط سوالات`));
  if (l.unanswered > 0) parts.push(L(`${l.unanswered} not tried`, `${l.unanswered} ابھی حل نہیں کیے`));
  if (l.nodePct < 0.7) parts.push(L(`${l.nodesTotal - l.nodesVisited} parts unexplored`, `${l.nodesTotal - l.nodesVisited} حصے ابھی دیکھنے باقی`));
  if (!parts.length) parts.push(boardQA.some((q) => q.levelId === l.id)
    ? L('Keep practising Board Q&A', 'بورڈ سوال و جواب کی مشق جاری رکھیں')
    : L('Review the quiz and explored parts', 'کوئز اور دریافت شدہ حصوں کا جائزہ لیں'));
  return <>{parts.map((p, i) => <span key={i}>{i > 0 ? ' · ' : ''}<T v={p} /></span>)}</>;
}

export function ProgressTab() {
  const lang = useLang();
  const progress = useLZ((s) => s.progress);
  const current = useLZ((s) => s.currentLevel);
  const st = useMemo(() => buildStats(progress), [progress]);
  const lab = readinessLabel(st.readiness);
  const weak = [...st.levels].sort((a, b) => a.readiness - b.readiness).slice(0, 3);
  const visited = st.levels.filter((l) => l.visited).length;

  return (
    <div className="space-y-5">
      <div className={`${card} flex items-center gap-4`}>
        <Ring value={st.readiness} label={tx(L('Exam readiness', 'امتحان کی تیاری'), lang)} />
        <div className="space-y-1 text-sm">
          <div className="text-xs uppercase tracking-wide text-slate-400"><T v={L('Exam readiness', 'امتحان کی تیاری')} /></div>
          <div className={`text-lg font-semibold ${lab.tone}`}><T v={lab} /></div>
          <p className="text-slate-400"><T v={L('Quiz mastery 50 % · 3D exploration 30 % · Board Q&A practice 20 %', 'کوئز میں مہارت 50 فیصد · تھری ڈی دریافت 30 فیصد · بورڈ مشق 20 فیصد')} /></p>
          <p className="text-xs text-slate-500"><T v={L('Weights adjust for levels without Board Q&A.', 'بورڈ سوالات کے بغیر درجوں میں تناسب بدلتا ہے۔')} /></p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-center text-sm sm:grid-cols-4">
        {[
          { v: `${visited}/${LEVEL_IDS.length}`, l: L('Levels visited', 'دیکھے گئے درجے') },
          { v: `${st.nodesTotal ? Math.round((st.nodesVisited / st.nodesTotal) * 100) : 0}%`, l: L('Parts explored', 'دریافت شدہ حصے') },
          { v: `${st.quizAnswered ? Math.round((st.quizCorrect / st.quizAnswered) * 100) : 0}%`, l: L('Quiz accuracy', 'کوئز کی درستگی') },
          { v: `${st.bqaPracticed}`, l: L('Board Q&A practiced', 'بورڈ مشق شدہ') },
          { v: `${progress.missionsDone.length}`, l: L('Missions done', 'مکمل مشن') },
          { v: `${progress.labsDone.length}`, l: L('Labs done', 'مکمل لیبز') },
          { v: `${learningBadgeCount(progress.badges)}/${BADGES.length}`, l: L('Badges', 'بیج') },
          { v: `${st.quizAnswered}/${st.quizTotal}`, l: L('Questions tried', 'حل شدہ سوالات') },
        ].map((x, i) => <div key={i} className={card}><div className="text-xl font-semibold text-teal-200" dir="ltr">{x.v}</div><div className="text-xs text-slate-300"><T v={x.l} /></div></div>)}
      </div>

      <div>
        <SectionTitle><T v={L('Level map — from the Sun to the atomic nucleus', 'درجوں کا نقشہ — سورج سے ایٹم کے مرکزے تک')} /></SectionTitle>
        <ol className="space-y-2">
          {st.levels.map((l) => (
            <li key={l.id}>
              <button type="button" onClick={() => goExplore(l.id)} aria-current={l.id === current}
                className={`w-full rounded-xl border p-2.5 text-start transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 ${l.id === current ? 'border-teal-300/60 bg-teal-400/10' : 'border-white/10 bg-white/[0.03]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span aria-hidden className={`grid h-6 w-6 place-items-center rounded-full text-xs ${l.visited ? 'bg-emerald-400 text-slate-950' : 'border border-white/25 text-slate-400'}`}>{l.visited ? '✓' : l.id.replace('L', '')}</span>
                    <span className="sr-only">{tx(l.visited ? L('Visited', 'دیکھا گیا') : L('Not visited', 'نہیں دیکھا'), lang)}</span>
                    <T v={l.title} />
                  </span>
                  <span dir="ltr" className="text-xs text-slate-400">{l.nodesVisited}/{l.nodesTotal} · {l.accuracy === null ? '–' : `${Math.round(l.accuracy * 100)}%`}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <Bar value={l.nodePct * 100} tone="bg-sky-400" label={`${l.id} ${tx(L('parts explored', 'دریافت شدہ حصے'), lang)}`} />
                  <Bar value={(l.accuracy ?? 0) * 100} tone="bg-emerald-400" label={`${l.id} ${tx(L('quiz accuracy', 'کوئز کی درستگی'), lang)}`} />
                </div>
              </button>
            </li>
          ))}
        </ol>
        <p className="mt-1 text-xs text-slate-500"><span className="text-sky-300">■</span> <T v={L('parts explored', 'دریافت شدہ حصے')} /> · <span className="text-emerald-300">■</span> <T v={L('quiz accuracy', 'کوئز کی درستگی')} /></p>
      </div>

      <div>
        <SectionTitle><T v={L('Weak spots', 'کمزور حصے')} /></SectionTitle>
        <ul className="space-y-2">
          {weak.map((l) => (
            <li key={l.id} className={`${card} space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold"><T v={l.title} /></span>
                <span dir="ltr" className="text-sm text-amber-200">{l.readiness}%</span>
              </div>
              <p className="text-sm text-slate-300"><Reasons l={l} /></p>
              <div className="flex flex-wrap gap-2">
                <button className={btnPrimary} disabled={l.quizTotal === 0} onClick={() => practice(l.id)}>📝 <T v={L('Practice quiz', 'کوئز کی مشق')} /></button>
                <button className={btn} onClick={() => goExplore(l.id)}>🔍 <T v={L('Explore in 3D', 'تھری ڈی میں دیکھیں')} /></button>
                {boardQA.some((q) => q.levelId === l.id) && <button className={btn} onClick={() => boardFor(l.id)}>🏫 <T v={L('Board Q&A', 'بورڈ سوال و جواب')} /></button>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
