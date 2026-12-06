'use client';
import { useEffect, useRef } from 'react';
import { getLevel, getLevels } from '../../core/registry';
import { tx } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { jumpToLevel } from '../../exploration/navigation';
import { useEngine } from '../state';
import { useExplore } from '../../exploration/state';
import { scaleForLevel } from '../../exploration/selectors';

/** A scale atlas: fixed-height, scrollable destinations keep closely spaced microscopic scales legible. */
export function Ruler() {
  const cur = useLZ((s) => s.currentLevel);
  const lang = useLZ((s) => s.lang);
  const visited = useLZ((s) => s.progress.visitedLevels);
  const busy = useEngine((s) => s.transitioning);
  const activeRef = useRef<HTMLButtonElement>(null);
  const context = useExplore();
  const levels = getLevels().map((l) => ({ level: l, scale: scaleForLevel(l, context) })).sort((a, b) => b.scale.log10m - a.scale.log10m || a.level.order - b.level.order);
  const level = getLevel(cur);
  useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [cur]);
  if (!level) return null;

  return (
    <nav className="lz-ruler lze-atlas" aria-label={lang === 'ur' ? 'مختلف پیمانوں پر جائیں' : 'Explore by scale'} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
      <header className="lze-atlas-head">
        <span>{lang === 'ur' ? 'بڑے سے چھوٹے تک' : 'A WORLD WITHIN'}</span>
        <span className="lze-atlas-count">{visited.length}/{levels.length}</span>
      </header>
      <div className="lze-atlas-list">
        {levels.map(({ level: l, scale }) => {
          const on = l.id === cur;
          return (
            <button key={l.id} ref={on ? activeRef : undefined} type="button" className={`lze-atlas-item ${on ? 'is-current' : ''}`}
              aria-current={on ? 'location' : undefined} title={`${tx(l.title, lang)} · ${scale.label}`}
              disabled={busy} onClick={() => jumpToLevel(l.id)}>
              <span className={`lze-atlas-dot ${visited.includes(l.id) ? 'is-visited' : ''}`} aria-hidden />
              <span className="lze-atlas-label">{tx(l.title, lang)}<small dir="ltr">{scale.label}</small></span>
              {on && <span className="lze-atlas-arrow" aria-hidden>‹</span>}
            </button>
          );
        })}
      </div>
      <p className="lze-atlas-note">{lang === 'ur' ? 'جس پیمانے پر چاہیں جائیں' : 'Choose a scale. Find your own path.'}</p>
    </nav>
  );
}
