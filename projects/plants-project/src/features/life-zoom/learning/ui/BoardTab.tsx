'use client';
import { useMemo, useState } from 'react';
import { PHOTOSYNTHESIS_LEVEL_IDS } from '../../core/ids';
import { T, tx, useLang } from '../../core/i18n';
import { getLevel, getNode } from '../../core/registry';
import { useLZ } from '../../core/store';
import { inspectNode, jumpToLevel } from '../../exploration/navigation';
import type { LevelId } from '../../core/types';
import { boardQA, type BoardQAItem } from '../data/board-qa';
import { isPracticed, practicedKey } from '../lib/stats';
import { useLearn } from '../lib/store';
import { Bar, Chip, Empty, L, btn, card, stopKeys } from './common';

const PAGE = 15;
const norm = (s: string) => s.toLowerCase().normalize('NFKC');

function Item({ it }: { it: BoardQAItem }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const practiced = useLZ((s) => isPracticed(s.progress, it.id));
  const level = getLevel(it.levelId);
  const node = it.nodeId ? getNode(it.nodeId) : undefined;
  const got = Object.values(checked).filter(Boolean).length;

  const see3D = () => {
    if (node) inspectNode(node.id);
    else jumpToLevel(it.levelId);
  };

  return (
    <li className={`${card} space-y-2`}>
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="rounded-full bg-teal-400/15 px-2 py-0.5 text-teal-100">{level ? <T v={level.title} /> : it.levelId}</span>
        <span className="rounded-full bg-amber-300/15 px-2 py-0.5 text-amber-100"><T v={L(`${it.marks} marks`, `${it.marks} نمبر`)} /></span>
        <span className="rounded-full bg-white/10 px-2 py-0.5"><T v={it.kind === 'short' ? L('Short question', 'مختصر سوال') : L('Long question', 'تفصیلی سوال')} /></span>
        <span className="rounded-full bg-white/10 px-2 py-0.5"><T v={it.band === '9-10' ? L('Class 9–10', 'جماعت 9–10') : L('Class 11–12', 'جماعت 11–12')} /></span>
        {practiced && <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-emerald-200">✓ <T v={L('Practiced', 'مشق شدہ')} /></span>}
      </div>
      <h3 className="text-base font-semibold leading-snug"><T v={it.question} /></h3>
      <button type="button" className={btn} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? '▲' : '▼'} <T v={open ? L('Hide model answer', 'جواب چھپائیں') : L('Show model answer', 'نمونہ جواب دیکھیں')} />
      </button>
      {open && (
        <div className="space-y-3 text-sm">
          <p className="rounded-xl bg-black/25 p-3 leading-relaxed text-slate-100"><T v={it.answer} /></p>
          <fieldset>
            <legend className="mb-1 font-semibold text-teal-200"><T v={L('Key points checklist', 'اہم نکات کی فہرست')} /> <span dir="ltr" className="text-xs text-slate-400">({got}/{it.keyPoints.length})</span></legend>
            <ul className="space-y-1">
              {it.keyPoints.map((k, i) => (
                <li key={i}>
                  <label className="flex min-h-9 cursor-pointer items-start gap-2">
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-teal-400" checked={!!checked[i]} onChange={(e) => setChecked((c) => ({ ...c, [i]: e.target.checked }))} />
                    <span className={checked[i] ? 'text-emerald-200' : 'text-slate-200'}><T v={k} /></span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-xs text-slate-500"><T v={L('Tick the points your own answer covered.', 'جو نکات آپ کے جواب میں تھے ان پر نشان لگائیں۔')} /></p>
          </fieldset>
          <p className="flex flex-wrap gap-1 text-xs text-slate-400" dir="ltr">{it.boardTags.map((t) => <span key={t} className="rounded bg-white/5 px-1.5 py-0.5">#{t}</span>)}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} aria-pressed={practiced} onClick={() => useLZ.getState().recordQuiz(practicedKey(it.id), !practiced)}>
          {practiced ? '✅' : '☐'} <T v={practiced ? L('Practiced', 'مشق شدہ') : L('Mark as practiced', 'مشق شدہ نشان زد کریں')} />
        </button>
        {node && <button type="button" className={btn} onClick={see3D} aria-label={`${tx(L('See in 3D', 'تھری ڈی میں دیکھیں'), lang)}: ${tx(node.label, lang)}`}>🔍 <T v={L('See in 3D', 'تھری ڈی میں دیکھیں')} /></button>}
      </div>
    </li>
  );
}

export function BoardTab() {
  const lang = useLang();
  const f = useLearn((s) => s.board);
  const set = useLearn.getState();
  const quiz = useLZ((s) => s.progress.quiz);
  const [shown, setShown] = useState(PAGE);

  const done = boardQA.filter((q) => quiz[practicedKey(q.id)] === true).length;
  const list = useMemo(() => {
    const q = norm(f.q.trim());
    return boardQA.filter((it) => {
      if (f.level !== 'all' && it.levelId !== f.level) return false;
      if (f.kind !== 'all' && it.kind !== f.kind) return false;
      if (f.band !== 'all' && it.band !== f.band) return false;
      const p = quiz[practicedKey(it.id)] === true;
      if (f.practiced === 'todo' && p) return false;
      if (f.practiced === 'done' && !p) return false;
      if (!q) return true;
      const lv = getLevel(it.levelId);
      const hay = norm([it.question.en, it.question.ur, it.answer.en, it.answer.ur, it.boardTags.join(' '), lv?.title.en ?? '', lv?.title.ur ?? '', ...it.keyPoints.flatMap((k) => [k.en, k.ur])].join(' '));
      return hay.includes(q);
    });
  }, [f, quiz]);

  const update = (p: Partial<typeof f>) => { set.setBoard(p); setShown(PAGE); };

  return (
    <div className="space-y-3">
      <div className={`${card} flex items-center justify-between gap-3`}>
        <div className="text-sm"><div className="font-semibold text-teal-100"><T v={L('Board exam Q&A', 'بورڈ امتحان سوال و جواب')} /></div>
          <div className="text-slate-300"><span dir="ltr">{done}/{boardQA.length}</span> <T v={L('practiced', 'مشق شدہ')} /></div></div>
        <div className="w-28"><Bar value={done} max={boardQA.length} label={tx(L('Practiced items', 'مشق شدہ سوالات'), lang)} /></div>
      </div>

      <input type="search" value={f.q} onChange={(e) => update({ q: e.target.value })} onKeyDown={stopKeys}
        placeholder={tx(L('Search questions, answers, tags…', 'سوال، جواب، ٹیگ تلاش کریں…'), lang)} aria-label={tx(L('Search Board Q&A', 'بورڈ سوال و جواب تلاش کریں'), lang)}
        className="min-h-11 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-base text-slate-100 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300" />

      <div className="space-y-2">
        <select aria-label={tx(L('Level', 'درجہ'), lang)} value={f.level} onChange={(e) => update({ level: e.target.value as LevelId | 'all' })}
          onKeyDown={stopKeys} className="min-h-11 w-full rounded-xl border border-white/15 bg-slate-900 px-3 text-sm text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300">
          <option value="all">{tx(L('All levels', 'تمام درجے'), lang)}</option>
          {PHOTOSYNTHESIS_LEVEL_IDS.map((id) => <option key={id} value={id}>{id} — {tx(getLevel(id)?.title ?? L(id, id), lang)}</option>)}
        </select>
        <div className="flex flex-wrap gap-2" role="group" aria-label={tx(L('Filters', 'فلٹر'), lang)}>
          <Chip active={f.kind === 'all'} onClick={() => update({ kind: 'all' })}><T v={L('All types', 'تمام اقسام')} /></Chip>
          <Chip active={f.kind === 'short'} onClick={() => update({ kind: 'short' })}><T v={L('Short', 'مختصر')} /></Chip>
          <Chip active={f.kind === 'long'} onClick={() => update({ kind: 'long' })}><T v={L('Long', 'تفصیلی')} /></Chip>
          <Chip active={f.band === '9-10'} onClick={() => update({ band: f.band === '9-10' ? 'all' : '9-10' })}><T v={L('Class 9–10', 'جماعت 9–10')} /></Chip>
          <Chip active={f.band === '11-12'} onClick={() => update({ band: f.band === '11-12' ? 'all' : '11-12' })}><T v={L('Class 11–12', 'جماعت 11–12')} /></Chip>
          <Chip active={f.practiced === 'todo'} onClick={() => update({ practiced: f.practiced === 'todo' ? 'all' : 'todo' })}><T v={L('Not practiced', 'مشق باقی')} /></Chip>
          <Chip active={f.practiced === 'done'} onClick={() => update({ practiced: f.practiced === 'done' ? 'all' : 'done' })}><T v={L('Practiced', 'مشق شدہ')} /></Chip>
        </div>
      </div>

      <p className="text-sm text-slate-400" role="status"><span dir="ltr">{list.length}</span> <T v={L('questions', 'سوالات')} /></p>
      {list.length === 0 ? (
        <Empty icon="🔎" title={L('No questions match', 'کوئی سوال نہیں ملا')} hint={L('Try clearing a filter or the search box.', 'کوئی فلٹر یا تلاش کا خانہ صاف کر کے دیکھیں۔')}>
          <button className={btn} onClick={() => update({ level: 'all', kind: 'all', band: 'all', q: '', practiced: 'all' })}><T v={L('Clear filters', 'فلٹر صاف کریں')} /></button>
        </Empty>
      ) : (
        <ul className="space-y-3">
          {list.slice(0, shown).map((it) => <Item key={it.id} it={it} />)}
        </ul>
      )}
      {list.length > shown && <div className="text-center"><button className={btn} onClick={() => setShown((n) => n + PAGE)}><T v={L('Show more', 'مزید دکھائیں')} /></button></div>}
    </div>
  );
}
