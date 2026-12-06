'use client';
import { useMemo } from 'react';
import { T, tx, useLang } from '../../core/i18n';
import { getLevel, getLevels, getNode } from '../../core/registry';
import { inspectNode, jumpToLevel } from '../../exploration/navigation';
import type { LevelId } from '../../core/types';
import { extraGlossary } from '../data/glossary';
import type { GlossaryEntry } from '../data/types';
import { useLearn } from '../lib/store';
import { Chip, Empty, L, btn, card, stopKeys } from './common';

const CATS: { id: string; l: ReturnType<typeof L> }[] = [
  { id: 'all', l: L('All', 'سب') },
  { id: 'light', l: L('Light', 'روشنی') },
  { id: 'structure', l: L('Structures', 'ساختیں') },
  { id: 'transport', l: L('Transport', 'نقل') },
  { id: 'light-reactions', l: L('Light reactions', 'روشنی کے تعاملات') },
  { id: 'calvin', l: L('Calvin & carbon', 'کیلون اور کاربن') },
  { id: 'ecology', l: L('Ecology', 'ماحولیات') },
  { id: 'method', l: L('Methods', 'طریقے') },
  { id: 'scene', l: L('From 3D scenes', 'تھری ڈی مناظر سے') },
];
const PLACEHOLDER = 'TODO(placeholder)';
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9α-ω]+/g, '');
const norm = (s: string) => s.toLowerCase().normalize('NFKC');

/** Extra terms + every node label from the levels (deduplicated by English term; the richer extra entry wins). */
function buildGlossary(): GlossaryEntry[] {
  const map = new Map<string, GlossaryEntry>();
  for (const e of extraGlossary) {
    const node = e.nodeId && getNode(e.nodeId) ? e.nodeId : undefined;
    map.set(key(e.term.en), { ...e, nodeId: node, levelId: node ? e.levelId : undefined });
  }
  for (const lv of getLevels()) {
    for (const n of lv.nodes) {
      const k = key(n.label.en);
      if (!k) continue;
      const summary = n.card.summary;
      const def = summary.en.includes(PLACEHOLDER) ? n.card.role : summary;
      const entry: GlossaryEntry = {
        id: `n-${n.id}`, term: n.label, category: 'scene', nodeId: n.id, levelId: lv.id,
        def: def.en.includes(PLACEHOLDER) ? { en: 'Part of the 3D scene — open it to explore.', ur: 'تھری ڈی منظر کا حصہ — دیکھنے کے لیے کھولیں۔' } : def,
      };
      const prev = map.get(k);
      if (!prev) map.set(k, entry);
      else if (!prev.nodeId) map.set(k, { ...prev, nodeId: n.id, levelId: lv.id }); // link an extra term to its scene node
    }
  }
  return [...map.values()].sort((a, b) => a.term.en.localeCompare(b.term.en));
}

function show3D(levelId?: LevelId, nodeId?: string) {
  if (!levelId) return;
  if (nodeId && getNode(nodeId)) inspectNode(nodeId);
  else jumpToLevel(levelId);
}

export function GlossaryTab() {
  const lang = useLang();
  const q = useLearn((s) => s.glossaryQ);
  const cat = useLearn((s) => s.glossaryCat);
  const set = useLearn.getState();
  const all = useMemo(buildGlossary, []);
  const list = useMemo(() => {
    const s = norm(q.trim());
    return all.filter((e) => (cat === 'all' || e.category === cat) && (!s || norm(`${e.term.en} ${e.term.ur} ${e.def.en} ${e.def.ur}`).includes(s)));
  }, [all, q, cat]);

  return (
    <div className="space-y-3">
      <input type="search" value={q} onChange={(e) => set.setGlossaryQ(e.target.value)} onKeyDown={stopKeys}
        placeholder={tx(L('Search terms in English or اردو…', 'انگریزی یا اردو میں اصطلاح تلاش کریں…'), lang)} aria-label={tx(L('Search glossary', 'لغت میں تلاش کریں'), lang)}
        className="min-h-11 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-base text-slate-100 placeholder:text-slate-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300" />
      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={tx(L('Category', 'زمرہ'), lang)}>
        {CATS.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => set.setGlossaryCat(c.id)}><T v={c.l} /></Chip>)}
      </div>
      <p className="text-sm text-slate-400" role="status"><span dir="ltr">{list.length}</span> <T v={L('terms', 'اصطلاحات')} /></p>
      {list.length === 0 ? (
        <Empty icon="🔎" title={L('No terms found', 'کوئی اصطلاح نہیں ملی')} hint={L('Check the spelling or pick another category.', 'ہجے دیکھیں یا کوئی اور زمرہ چنیں۔')} />
      ) : (
        <ul className="space-y-2">
          {list.map((e) => {
            const primary = lang === 'ur' ? e.term.ur : e.term.en;
            const secondary = lang === 'ur' ? e.term.en : e.term.ur;
            const lv = e.levelId ? getLevel(e.levelId) : undefined;
            return (
              <li key={e.id} className={`${card} space-y-1`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 lang={lang} className={`text-base font-semibold text-teal-100 ${lang === 'ur' ? 'lz-ur' : ''}`}>{primary}</h3>
                  <span lang={lang === 'ur' ? 'en' : 'ur'} dir={lang === 'ur' ? 'ltr' : 'rtl'} className={`text-sm text-slate-400 ${lang === 'ur' ? '' : 'lz-ur'}`}>{secondary}</span>
                </div>
                <p className="text-sm text-slate-200"><T v={e.def} /></p>
                {e.levelId && (
                  <button type="button" className={btn} onClick={() => show3D(e.levelId, e.nodeId)}>
                    🔍 <T v={L('Show in 3D', 'تھری ڈی میں دیکھیں')} />{lv ? <> · <T v={lv.title} /></> : null}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
