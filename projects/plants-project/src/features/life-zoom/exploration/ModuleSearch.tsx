'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { getLevels } from '../core/registry';
import { tx } from '../core/i18n';
import { useLZ } from '../core/store';
import { useEngine } from '../engine/state';
import { ExplorerIcon } from './ExplorerHUD';
import { useMenu } from './menuState';
import { buildSearchIndex, searchIndex, type SearchCategory } from './search';
import { openSearchTarget, searchTargetNeedsScene } from './searchActions';

const PAGE_SIZE = 18;
const FILTERS: { id: SearchCategory; en: string; ur: string }[] = [
  { id: 'all', en: 'All', ur: 'سب' },
  { id: 'modules', en: 'Modules', ur: 'ماڈیولز' },
  { id: 'models', en: '3D worlds', ur: 'تھری ڈی دنیائیں' },
  { id: 'objects', en: 'Objects', ur: 'اشیا' },
];

/** Always inside the side menu; opening the menu does not summon the phone keyboard. */
export function MenuSearchField() {
  const query = useMenu((s) => s.searchQuery);
  const lang = useLZ((s) => s.lang);
  const en = lang === 'en';
  return <div className="lzm-search-field" role="search" aria-label={en ? 'Search Life Zoom' : 'لائف زوم میں تلاش'}>
    <ExplorerIcon name="search" size={18} />
    <input id="lzm-search-input" type="search" value={query} autoComplete="off" spellCheck={false} enterKeyHint="go"
      placeholder={en ? 'Search modules, models, objects…' : 'ماڈیول، ماڈل یا چیز تلاش کریں…'}
      aria-label={en ? 'Search modules, models and objects' : 'ماڈیول، ماڈل اور اشیا تلاش کریں'}
      aria-controls={query.trim() ? 'lzm-search-results' : undefined}
      onChange={(e) => useMenu.getState().setSearchQuery(e.target.value)}
      onKeyDown={(e) => {
        if ((e.key !== 'ArrowDown' && e.key !== 'Enter') || e.nativeEvent.isComposing) return;
        const first = document.querySelector<HTMLButtonElement>('#lzm-search-results [data-search-result]:not(:disabled)');
        if (!first) return;
        e.preventDefault();
        if (e.key === 'Enter') first.click(); else first.focus();
      }} />
    {query ? <button type="button" className="lzm-search-clear" aria-label={en ? 'Clear search' : 'تلاش صاف کریں'} onClick={() => { useMenu.getState().setSearchQuery(''); document.getElementById('lzm-search-input')?.focus(); }}><ExplorerIcon name="close" size={16} /></button> : <kbd aria-hidden>/</kbd>}
  </div>;
}

export function ModuleSearchResults() {
  const query = useMenu((s) => s.searchQuery);
  const lang = useLZ((s) => s.lang);
  const busy = useEngine((s) => s.transitioning);
  const [category, setCategory] = useState<SearchCategory>('all');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const region = useRef<HTMLDivElement>(null);
  const en = lang === 'en';
  const levels = getLevels();
  const index = useMemo(() => buildSearchIndex(levels), [levels]);
  const matches = useMemo(() => searchIndex(index, query), [index, query]);
  const results = category === 'all' ? matches : matches.filter((entry) => entry.category === category);
  const shown = results.slice(0, limit);
  useEffect(() => { setLimit(PAGE_SIZE); }, [query, category]);
  useEffect(() => { if (!query.trim()) setCategory('all'); }, [query]);

  const moveResult = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    if (!(event.target as HTMLElement).matches('[data-search-result]')) return;
    const buttons = Array.from(region.current?.querySelectorAll<HTMLButtonElement>('[data-search-result]:not(:disabled)') ?? []);
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : current + (event.key === 'ArrowDown' ? 1 : -1);
    if (next < 0) document.getElementById('lzm-search-input')?.focus();
    else buttons[Math.min(next, buttons.length - 1)]?.focus();
  };
  return <div id="lzm-search-results" ref={region} className="lzm-search-results" onKeyDown={moveResult}>
    <div className="lzm-search-filters" role="group" aria-label={en ? 'Filter search results' : 'تلاش کے نتائج چھانٹیں'}>
      {FILTERS.map((filter) => {
        const count = filter.id === 'all' ? matches.length : matches.filter((entry) => entry.category === filter.id).length;
        return <button type="button" key={filter.id} aria-pressed={category === filter.id} onClick={() => setCategory(filter.id)}>{en ? filter.en : filter.ur}<span aria-hidden>{count}</span></button>;
      })}
    </div>
    <p className="lzm-search-count" role="status" aria-live="polite" aria-atomic="true">{en ? `${results.length} result${results.length === 1 ? '' : 's'}${results.length > shown.length ? ` · showing ${shown.length}` : ''}` : `${results.length} نتائج${results.length > shown.length ? ` · ${shown.length} دکھائے گئے` : ''}`}</p>
    {results.length === 0 ? <div className="lzm-search-empty">
      <ExplorerIcon name="search" size={28} />
      <h3>{en ? 'No matching results' : 'کوئی نتیجہ نہیں ملا'}</h3>
      <p>{en ? 'Try “quiz”, “Sachs”, “DNA”, “paani” or “پتا”. English, Urdu and common Roman Urdu names work.' : 'کوئز، ساکس، DNA، paani یا پتا تلاش کریں۔ انگریزی، اردو اور عام رومن اردو نام استعمال کر سکتے ہیں۔'}</p>
      {category !== 'all' && matches.length > 0 && <button type="button" className="lzm-search-more" onClick={() => setCategory('all')}>{en ? `Show all ${matches.length} matches` : `تمام ${matches.length} نتائج دکھائیں`}</button>}
    </div> : <ul className="lzm-search-list" aria-label={en ? 'Search results' : 'تلاش کے نتائج'}>
      {shown.map((entry) => <li key={entry.id}><button type="button" className="lzm-search-result" data-search-result={entry.id}
        disabled={busy && searchTargetNeedsScene(entry.target)} onClick={() => openSearchTarget(entry.target)}>
        <span className={`lzm-search-result-mark is-${entry.category}`} aria-hidden><ExplorerIcon name={entry.category === 'modules' ? 'map' : entry.category === 'models' ? 'atom' : 'in'} size={19} /></span>
        <span className="lzm-search-result-copy"><small>{tx(entry.type, lang)}</small><b>{tx(entry.title, lang)}</b><span>{tx(entry.description, lang)}</span></span>
        <ExplorerIcon name="arrow" size={15} />
      </button></li>)}
    </ul>}
    {results.length > shown.length && <button type="button" className="lzm-search-more" onClick={() => setLimit((count) => count + PAGE_SIZE)}>{en ? `Show more · ${results.length - shown.length} remaining` : `مزید دکھائیں · ${results.length - shown.length} باقی`}</button>}
    {busy && <p className="lzm-search-count" role="status">{en ? 'The next 3D view is preparing…' : 'اگلا تھری ڈی منظر تیار ہو رہا ہے…'}</p>}
  </div>;
}
