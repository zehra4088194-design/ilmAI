'use client';
/** Guided missions expand inside the side menu; they never create a second floating menu. */
import { useEffect } from 'react';
import { useLZ } from '../core/store';
import { T, tx, useLang } from '../core/i18n';
import { useMenu } from '../exploration/menuState';
import { missions } from './data';
import { IconCheck } from './icons';
import { S } from './strings';
import { useMissionUI } from './ui';
import { estimateTotalMs, fmtDuration, getMission, missionColor } from './util';

function Compass() {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="m16 8-2.5 5.5L8 16l2.5-5.5L16 8Z" /></svg>;
}

export function MissionPicker() {
  const mission = useLZ((s) => s.mission);
  const lang = useLang();
  const active = mission ? getMission(mission.id) : undefined;
  if (active) return (
    <button type="button" className="pointer-events-auto flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border border-teal-300/20 bg-teal-300/5 p-3 text-start text-slate-100 transition hover:bg-teal-300/10 focus-visible:outline-2 focus-visible:outline-teal-300"
      onClick={() => useMenu.getState().openSection('scene')}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-300/10 text-teal-200"><Compass /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-medium"><T v={active.title} /></span><span className="mt-1 block text-xs leading-relaxed text-slate-400">{lang === 'ur' ? 'جاری مشن کے کنٹرول کھولیں' : 'Open the current mission controls'}</span></span>
      <span aria-hidden className="shrink-0 text-teal-200">→</span>
    </button>
  );
  return <Launcher />;
}

function Launcher() {
  const open = useMissionUI((s) => s.pickerOpen);
  const lang = useLang();
  // The recap's "More missions" action uses this same state while the menu is closed.
  useEffect(() => {
    if (open && !useMenu.getState().open && !useLZ.getState().openModal) useMenu.getState().openSection('learn');
  }, [open]);
  return (
    <section className="pointer-events-auto min-w-0 w-full">
      <button type="button" aria-expanded={open} aria-controls="lzm-mission-list"
        onClick={() => useMissionUI.getState().setPickerOpen(!open)}
        className="flex min-h-16 w-full min-w-0 items-center gap-3 rounded-xl border border-white/10 bg-white/[.035] p-3 text-start text-slate-100 transition hover:border-teal-300/25 hover:bg-white/[.065] focus-visible:outline-2 focus-visible:outline-teal-300">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-teal-300/[.08] text-teal-200"><Compass /></span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{lang === 'ur' ? 'رہنمائی والے مشن' : 'Guided missions'}</span><span className="mt-1 block text-xs leading-relaxed text-slate-400">{lang === 'ur' ? 'ایک ذرّے کے ساتھ اندر کی دنیا تک سفر کریں' : 'Follow a particle through the living world'}</span></span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={`shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && <MissionList />}
    </section>
  );
}

function MissionList() {
  const lang = useLang();
  const depth = useLZ((s) => s.depth);
  const done = useLZ((s) => s.progress.missionsDone);
  const advancedFirst = depth === 'advanced';
  const list = missions
    .filter((m) => advancedFirst || m.depth === 'basic')
    .sort((a, b) => (advancedFirst ? Number(b.depth === 'advanced') - Number(a.depth === 'advanced') : 0));
  const hidden = missions.length - list.length;

  const start = (id: string) => {
    useMissionUI.getState().setPickerOpen(false);
    useLZ.getState().focusNode(null);
    useMenu.getState().close();
    useLZ.getState().startMission(id);
  };

  return (
    <div id="lzm-mission-list" className="mt-2 min-w-0 rounded-xl border border-white/10 bg-black/10 p-2" role="region" aria-label={tx(S.pickerTitle, lang)}>
      <p className="px-1 pb-2 text-xs leading-relaxed text-slate-400"><T v={S.pickerHint} /></p>
      <ul className="flex min-w-0 flex-col gap-2">
        {list.length === 0 && <li className="p-4 text-center text-sm text-slate-400"><T v={S.noMissions} /></li>}
        {list.map((m) => {
          const color = missionColor(m.id);
          const isDone = done.includes(m.id);
          return <li key={m.id}>
            <button type="button" onClick={() => start(m.id)} className="group flex min-h-16 w-full min-w-0 items-start gap-2.5 rounded-xl border border-white/[.07] bg-white/[.025] p-2.5 text-start transition hover:border-white/20 hover:bg-white/[.06] focus-visible:outline-2 focus-visible:outline-teal-300">
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg" style={{ background: `${color}15`, color }}>{m.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="flex items-start justify-between gap-2"><span className="text-sm font-medium text-slate-100"><T v={m.title} /></span>{isDone && <span className="shrink-0 text-emerald-200" aria-label={tx(S.done, lang)}><IconCheck /></span>}</span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-400"><T v={m.summary} /></span>
                <span className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-400"><span>{fmtDuration(estimateTotalMs(m), lang)}</span><span>{m.steps.length} <T v={S.steps} /></span><span className={m.depth === 'advanced' ? 'text-fuchsia-200/80' : 'text-teal-200/80'}><T v={m.depth === 'advanced' ? S.advanced : S.basic} /></span></span>
              </span>
            </button>
          </li>;
        })}
      </ul>
      {hidden > 0 && <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 text-xs text-slate-400"><span>{hidden} <T v={S.moreAdvanced} /></span><button type="button" onClick={() => useLZ.getState().setDepth('advanced')} className="min-h-11 rounded-lg border border-white/10 px-3 text-teal-200 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-teal-300"><T v={S.switchDepth} /></button></div>}
    </div>
  );
}
