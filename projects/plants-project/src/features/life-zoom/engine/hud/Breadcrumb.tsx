'use client';
import { useEffect, useRef } from 'react';
import { getLevel } from '../../core/registry';
import { T } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { S } from '../strings';
import { glass } from './ui';
import { useExplore } from '../../exploration/state';
import { scaleForLevel } from '../../exploration/selectors';

/** Zoom path with scale chips. Horizontally scrollable on phones; the current crumb is kept in view. */
export function Breadcrumb() {
  const history = useLZ((s) => s.history);
  const current = useLZ((s) => s.currentLevel);
  const jump = useLZ((s) => s.jumpToCrumb);
  const crumbs = [...history, current];
  const context = useExplore();
  const curRef = useRef<HTMLLIElement>(null);
  useEffect(() => { curRef.current?.scrollIntoView({ inline: 'end', block: 'nearest' }); }, [current, history.length]);
  const cur = getLevel(current);
  return (
    <nav aria-label="Zoom path" className="pointer-events-none min-w-0 max-w-full">
      <ol className={`${glass} lz-hide-scroll pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full p-1`}>
        {crumbs.map((id, i) => {
          const l = getLevel(id);
          if (!l) return null;
          const last = i === crumbs.length - 1;
          const scale = scaleForLevel(l, last ? context : (context.contextTrail[i] ?? context));
          return (
            <li key={`${id}-${i}`} ref={last ? curRef : undefined} className="flex shrink-0 items-center gap-1">
              {i > 0 && <span aria-hidden className="text-slate-500">›</span>}
              <button
                type="button"
                aria-current={last ? 'page' : undefined}
                disabled={last}
                onClick={() => jump(i)}
                className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm focus-visible:outline-2 focus-visible:outline-teal-300 ${last ? 'bg-teal-400/20 font-medium text-teal-100' : 'text-slate-300 hover:bg-white/10'}`}
              >
                <span className="max-w-[9rem] truncate md:max-w-[12rem]"><T v={l.title} /></span>
                <span className={`font-mono text-[10px] text-amber-300 ${last ? '' : 'hidden md:inline'}`}>{scale.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {cur && <p className="sr-only"><T v={S.level} /> {cur.order}</p>}
    </nav>
  );
}
