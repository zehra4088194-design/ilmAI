'use client';
import { useEffect, useRef } from 'react';
import { getLevel } from '../../core/registry';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { useEngine } from '../state';
import { KIND_ICON, KIND_LABEL, S } from '../strings';
import { glass } from './ui';
import { exploreNode } from '../../exploration/navigation';
import { useExplore } from '../../exploration/state';
import { visibleNodes } from '../../exploration/selectors';

/** "What's here?" — every node of the level as a plain list: the accessible alternative to 3D picking. */
export function NodeDrawer() {
  const t = useT();
  const open = useEngine((s) => s.drawerOpen);
  const levelId = useLZ((s) => s.currentLevel);
  const focused = useLZ((s) => s.focusedNode);
  const lang = useLZ((s) => s.lang);
  const level = getLevel(levelId);
  const context = useExplore();
  const nodes = level ? visibleNodes(level, context) : [];
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) closeRef.current?.focus(); }, [open]);
  if (!open || !level) return null;
  const close = () => useEngine.setState({ drawerOpen: false });
  const isPhone = () => window.matchMedia('(max-width: 767px)').matches;

  return (
    <aside
      role="dialog"
      aria-label={t(S.whatsHere)}
      dir={lang === 'ur' ? 'rtl' : 'ltr'}
      className={`${glass} lz-pop pointer-events-auto absolute inset-x-2 bottom-2 z-30 flex max-h-[68dvh] flex-col md:inset-x-auto md:bottom-3 md:right-3 md:top-16 md:max-h-none md:w-80`}
    >
      <header className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2">
        <div>
          <h2 className="text-sm font-semibold text-teal-100"><T v={S.whatsHere} /></h2>
          <p className="text-[11px] text-slate-400"><T v={level.title} /> · {nodes.length}</p>
        </div>
        <button ref={closeRef} type="button" onClick={close} aria-label={t(S.close)}
          className="grid min-h-11 min-w-11 place-items-center rounded-full text-slate-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300">✕</button>
      </header>
      <ul className="lz-thin-scroll flex-1 space-y-1 overflow-y-auto overscroll-contain p-2">
        {nodes.map((n) => {
          const on = n.id === focused;
          return (
            <li key={n.id} className="flex items-stretch gap-1">
              <button type="button" aria-current={on ? 'true' : undefined}
                onClick={() => { useLZ.getState().focusNode(n.id); if (isPhone()) close(); }}
                className={`flex min-h-11 flex-1 items-center gap-2 rounded-xl px-3 text-start text-sm focus-visible:outline-2 focus-visible:outline-teal-300 ${on ? 'bg-teal-400/20 text-teal-100' : 'text-slate-200 hover:bg-white/10'}`}>
                <span aria-hidden>{KIND_ICON[n.kind]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate"><T v={n.label} /></span>
                  <span className="block text-[11px] text-slate-400"><T v={KIND_LABEL[n.kind]} /></span>
                </span>
              </button>
              {n.zoomTo && (
                <button type="button" onClick={() => { exploreNode(n.id); close(); }}
                  aria-label={`${t(S.zoomIn)}: ${t(n.label)}`} title={t(S.canZoom)}
                  className="grid min-h-11 min-w-11 place-items-center rounded-xl text-teal-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-teal-300">🔍</button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="border-t border-white/10 px-4 py-2 text-[11px] text-slate-400"><T v={S.hint} /></p>
    </aside>
  );
}
