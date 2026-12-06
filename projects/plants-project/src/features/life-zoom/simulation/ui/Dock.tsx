'use client';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useLZ } from '../../core/store';
import { useSimOutputs } from '../../core/sim';
import { T, useT } from '../../core/i18n';
import { UI, limitingText } from '../text';
import { useMenu } from '../../exploration/menuState';
import { useModuleNavigation, type SimulationTab } from '../../exploration/moduleNavigation';
import { ControlsTab, LZ_CSS } from './Controls';
import { CompareTab, GraphsTab } from './Graphs';
import { Readouts } from './Readouts';
import { useDayNightTicker } from './ticker';

type Tab = SimulationTab;
const TABS: { id: Tab; icon: string; label: typeof UI.controls }[] = [
  { id: 'controls', icon: '🎚️', label: UI.controls },
  { id: 'graphs', icon: '📈', label: UI.graphs },
  { id: 'compare', icon: '⚖︎', label: UI.compare },
];

/** Scene-menu panel: one expandable workspace for controls, readouts and graphs. Its ticker stays mounted. */
export function SimDock() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('controls');
  const [speed, setSpeed] = useState(2);
  const t = useT();
  const sim = useLZ((s) => s.sim);
  const lang = useLZ((s) => s.lang);
  const out = useSimOutputs();
  const modal = useLZ((s) => s.openModal);
  const visible = useMenu((s) => s.open && s.section === 'scene' && !s.searchQuery.trim());
  const requestedTab = useModuleNavigation((s) => s.simulation);
  const focusRequested = useRef(false);
  useEffect(() => {
    if (!visible || !requestedTab) return;
    focusRequested.current = true;
    setOpen(true);
    setTab(requestedTab.tab);
    useModuleNavigation.getState().consumeSimulation(requestedTab.key);
  }, [visible, requestedTab]);
  useEffect(() => {
    if (!visible || !open || !focusRequested.current) return;
    const frame = requestAnimationFrame(() => {
      focusRequested.current = false;
      const button = document.getElementById(`lzs-tab-${tab}`);
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: 'nearest' });
    });
    return () => cancelAnimationFrame(frame);
  }, [visible, open, tab]);
  useDayNightTicker(speed);
  const lim = limitingText(out.limiting, sim, out.isNight);
  // keep Backspace/Escape typed into our controls from triggering the app-level "zoom back" shortcut
  const swallow = (e: KeyboardEvent) => { if (e.key === 'Backspace' || e.key === 'Escape') e.stopPropagation(); };
  if (modal === 'labs') return null;
  return (
    <section aria-label={t(UI.title)} className="lzs-sim-dock pointer-events-auto w-full min-w-0 max-w-4xl overflow-hidden rounded-xl border border-white/15 bg-slate-950/85 text-slate-100 shadow-2xl backdrop-blur" onKeyDown={swallow}>
      <style>{LZ_CSS}</style>
      <div className="p-1.5">
        <button type="button" className="flex min-h-14 w-full min-w-0 items-center gap-3 rounded-lg px-2 py-2 text-start hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-teal-300" aria-expanded={open} aria-controls="lzs-simulation-body" onClick={() => setOpen(!open)} aria-label={t(open ? UI.collapse : UI.expand)}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-teal-300/[.08] text-teal-200" aria-hidden><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M5 4v5m0 4v7M12 4v10m0 4v2M19 4v3m0 4v9" /><path d="M2 9h6m1 5h6m1-7h6" /></svg></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-100"><T v={UI.title} /></span><span className="mt-1 block text-xs leading-relaxed text-slate-400">{lang === 'ur' ? 'روشنی، پانی، درجۂ حرارت اور دن رات' : 'Light, water, temperature and day cycles'}</span></span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </div>
      {open && (
        <div id="lzs-simulation-body" className="border-t border-white/10">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 pt-3 text-[11px] text-slate-400"><span className="font-mono text-teal-200" dir="ltr">{out.netRate.toFixed(1)} {UI.netUnit}</span><span><T v={lim.title} /></span></div>
          <div role="tablist" aria-label={t(UI.title)} className="flex gap-1 px-2 pt-2" onKeyDown={(e) => {
            const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
            if (!keys.includes(e.key)) return;
            e.preventDefault();
            const i = TABS.findIndex((x) => x.id === tab);
            const forward = e.key === (lang === 'ur' ? 'ArrowLeft' : 'ArrowRight');
            const next = e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : (i + (forward ? 1 : -1) + TABS.length) % TABS.length;
            setTab(TABS[next].id);
            document.getElementById(`lzs-tab-${TABS[next].id}`)?.focus();
          }}>
            {TABS.map((x) => (
              <button key={x.id} id={`lzs-tab-${x.id}`} type="button" role="tab" aria-selected={tab === x.id} aria-controls="lzs-sim-tabpanel" tabIndex={tab === x.id ? 0 : -1} onClick={() => setTab(x.id)}
                className={`lzs-sim-tab min-h-11 shrink-0 rounded-t-lg px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-teal-300 ${tab === x.id ? 'bg-slate-800 text-teal-200' : 'text-slate-300 hover:bg-slate-800/50'}`}>
                <T v={x.label} />
              </button>
            ))}
          </div>
          <div id="lzs-sim-tabpanel" role="tabpanel" aria-labelledby={`lzs-tab-${tab}`} className="lzs-dock-body lz-scroll max-h-[34vh] overflow-y-auto bg-slate-800/20 p-2.5 sm:p-3">
            <div className="space-y-3">
              {tab === 'controls' && <><Readouts compact /><ControlsTab speed={speed} setSpeed={setSpeed} /></>}
              {tab === 'graphs' && <><GraphsTab active={visible} /><Readouts compact /></>}
              {tab === 'compare' && <CompareTab active={visible} />}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
