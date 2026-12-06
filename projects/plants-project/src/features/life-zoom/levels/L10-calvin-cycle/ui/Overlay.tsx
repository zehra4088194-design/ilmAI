'use client';
import type { ReactNode } from 'react';
import { T } from '../../../core/i18n';
import type { Bi, PlantType } from '../../../core/types';
import { useLZ, useSimOutputs } from '../../../engine/kit';
import { useCycle } from '../cycleStore';
import { PHASE_COLOR } from '../layout';
import { LAST_STEP, PHASE_LABEL, STEPS, carbonsExpected, carbonsExported, carbonsInCycle, stepAt, type Pools } from '../stoich';

const btn = 'pointer-events-auto inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10 px-3 text-sm text-slate-100 hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-300 disabled:opacity-40';
const chip = 'rounded-full border border-white/10 bg-black/30 px-2 py-0.5 text-[11px] text-slate-200';

const PLANTS: { id: PlantType; en: string; ur: string; sub: Bi }[] = [
  { id: 'c3', en: 'C3', ur: 'C3', sub: { en: 'wheat, rice', ur: 'گندم، چاول' } },
  { id: 'c4', en: 'C4', ur: 'C4', sub: { en: 'maize, sugarcane', ur: 'مکئی، گنا' } },
  { id: 'cam', en: 'CAM', ur: 'CAM', sub: { en: 'cactus, pineapple', ur: 'ناگ پھنی، انناس' } },
];

function PlantSwitch() {
  const plant = useLZ((s) => s.sim.plantType);
  const lang = useLZ((s) => s.lang);
  return (
    <div role="radiogroup" aria-label={lang === 'ur' ? 'پودے کی قسم' : 'Plant type'} className="grid grid-cols-3 gap-1.5">
      {PLANTS.map((p) => (
        <button key={p.id} role="radio" aria-checked={plant === p.id} onClick={() => useLZ.getState().setSim({ plantType: p.id })}
          className={`pointer-events-auto min-h-11 rounded-xl border px-1 py-1 text-center leading-tight ${plant === p.id ? 'border-teal-300 bg-teal-400/25 text-white' : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'}`}>
          <div className="text-sm font-semibold" dir="ltr">{p.en}</div>
          <div className="text-[10px] opacity-80"><T v={p.sub} /></div>
        </button>
      ))}
    </div>
  );
}

function Readouts() {
  const sim = useLZ((s) => s.sim);
  const out = useSimOutputs();
  return (
    <div className="flex flex-wrap gap-1" aria-label="Simulation readouts">
      <span className={chip} dir="ltr">🌡 {Math.round(sim.tempC)} °C</span>
      <span className={chip} dir="ltr">CO₂ {Math.round(sim.co2Ppm)} ppm</span>
      <span className={chip}><T v={{ en: 'stomata', ur: 'روزنے' }} /> <span dir="ltr">{Math.round(out.stomatalOpenness * 100)}%</span></span>
      <span className={chip}><T v={{ en: 'photorespiration', ur: 'ضیائی تنفس' }} /> <span dir="ltr">{Math.round(out.photorespirationFrac * 100)}%</span></span>
      <span className={chip}><T v={{ en: 'ATP/NADPH supply', ur: 'ATP/NADPH کی فراہمی' }} /> <span dir="ltr">{Math.round(out.lightReactionActivity * 100)}%</span></span>
    </div>
  );
}

function DayNight() {
  const plant = useLZ((s) => s.sim.plantType);
  const out = useSimOutputs();
  if (plant !== 'cam') return null;
  const set = (h: number) => useLZ.getState().setSim({ autoDayNight: true, hourOfDay: h });
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label="Time of day">
      <button className={`${btn} ${out.isNight ? 'border-teal-300 bg-teal-400/25' : ''}`} aria-pressed={out.isNight} onClick={() => set(1)}>🌙 <T v={{ en: 'Night', ur: 'رات' }} /></button>
      <button className={`${btn} ${!out.isNight ? 'border-teal-300 bg-teal-400/25' : ''}`} aria-pressed={!out.isNight} onClick={() => set(12)}>☀︎ <T v={{ en: 'Day', ur: 'دن' }} /></button>
    </div>
  );
}

const ROWS: { key: keyof Pools; label: Bi; fmt: (n: number) => string }[] = [
  { key: 'co2Fixed', label: { en: 'CO₂ fixed (1C each)', ur: 'جذب شدہ CO₂ (ہر ایک 1C)' }, fmt: (n) => `${n}` },
  { key: 'rubp', label: { en: 'RuBP (5C)', ur: 'RuBP (5C)' }, fmt: (n) => `${n} × 5 = ${5 * n} C` },
  { key: 'c6', label: { en: 'unstable 6C', ur: 'غیر مستحکم 6C' }, fmt: (n) => `${n} × 6 = ${6 * n} C` },
  { key: 'pga', label: { en: '3-PGA (3C)', ur: '3-PGA (3C)' }, fmt: (n) => `${n} × 3 = ${3 * n} C` },
  { key: 'bpg', label: { en: '1,3-BPG (3C)', ur: '1,3-BPG (3C)' }, fmt: (n) => `${n} × 3 = ${3 * n} C` },
  { key: 'g3p', label: { en: 'G3P in cycle (3C)', ur: 'سائیکل میں G3P (3C)' }, fmt: (n) => `${n} × 3 = ${3 * n} C` },
  { key: 'exported', label: { en: 'G3P exported (net gain)', ur: 'برآمد شدہ G3P (خالص حاصل)' }, fmt: (n) => `${n} × 3 = ${3 * n} C` },
  { key: 'atp', label: { en: 'ATP used (total)', ur: 'صرف شدہ ATP (کل)' }, fmt: (n) => `${n}` },
  { key: 'nadph', label: { en: 'NADPH used (total)', ur: 'صرف شدہ NADPH (کل)' }, fmt: (n) => `${n}` },
];

function Ledger() {
  const idx = useCycle((s) => s.step);
  const open = useCycle((s) => s.tableOpen);
  const lang = useLZ((s) => s.lang);
  const cur = stepAt(idx).pools;
  const prev = idx > 0 ? (STEPS[idx - 1] as (typeof STEPS)[number]).pools : cur;
  const inC = carbonsInCycle(cur), exC = carbonsExported(cur), exp = carbonsExpected(cur);
  return (
    <div className="mt-2">
      <button className="pointer-events-auto flex min-h-11 w-full items-center justify-between rounded-lg bg-white/5 px-2 text-start text-xs font-semibold text-amber-200" aria-expanded={open}
        onClick={() => useCycle.getState().setTableOpen(!open)}>
        <span><T v={{ en: 'Bookkeeping table', ur: 'حساب کتاب کا جدول' }} /></span><span aria-hidden>{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <table className="mt-1 w-full border-separate border-spacing-y-0.5 text-[11px]" dir={lang === 'ur' ? 'rtl' : 'ltr'}>
          <tbody>
            {ROWS.map((r) => {
              const changed = cur[r.key] !== prev[r.key];
              const up = cur[r.key] > prev[r.key];
              return (
                <tr key={r.key} className={changed ? 'bg-amber-300/20' : 'bg-white/5'}>
                  <td className="rounded-s px-1.5 py-0.5 text-slate-200"><T v={r.label} /></td>
                  <td dir="ltr" className="rounded-e px-1.5 py-0.5 text-end font-mono text-amber-100">{changed ? (up ? '▲ ' : '▼ ') : ''}{r.fmt(cur[r.key])}</td>
                </tr>
              );
            })}
            <tr className="bg-teal-400/10">
              <td colSpan={2} className="rounded px-1.5 py-1 text-teal-100">
                <div><T v={{ en: 'Carbon check', ur: 'کاربن کی جانچ' }} /></div>
                <div dir="ltr" className="font-mono">{inC} (cycle) + {exC} (exported) = {inC + exC} {inC + exC === exp ? '✔︎' : '✖︎'} <span className="opacity-70">= 15 + {cur.co2Fixed} CO₂</span></div>
              </td>
            </tr>
            {cur.glucose > 0 && (
              <tr className="bg-pink-400/15">
                <td colSpan={2} className="rounded px-1.5 py-1 text-pink-100"><T v={{ en: '6 CO₂ → 2 G3P → 1 glucose (C₆H₁₂O₆): 18 ATP + 12 NADPH', ur: '6 CO₂ ← 2 G3P ← 1 گلوکوز (C₆H₁₂O₆): 18 ATP + 12 NADPH' }} /></td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Stepper() {
  const mode = useCycle((s) => s.mode);
  const idx = useCycle((s) => s.step);
  const playing = useCycle((s) => s.playing);
  const speed = useCycle((s) => s.speed);
  const lang = useLZ((s) => s.lang);
  const c = useCycle.getState;
  if (mode === 'live') {
    return (
      <div className="mt-2">
        <button className={`${btn} w-full border-teal-300/60 bg-teal-400/20 font-semibold`} onClick={() => c().enterStepMode()}>
          ▶︎ <T v={{ en: 'Step through the cycle', ur: 'سائیکل کو قدم بہ قدم دیکھیں' }} />
        </button>
        <p className="mt-1.5 text-[11px] text-slate-300"><T v={{ en: 'Live: the ring turns at the speed set by light, CO₂, temperature and water. Press the button to go one CO₂ at a time.', ur: 'براہِ راست: سائیکل کی رفتار روشنی، CO₂، درجۂ حرارت اور پانی سے طے ہوتی ہے۔ ایک ایک CO₂ کے ساتھ چلنے کے لیے بٹن دبائیں۔' }} /></p>
        <p dir="ltr" className="mt-1 font-mono text-[10px] text-amber-200">3 CO₂ → 1 G3P: 9 ATP + 6 NADPH · 6 CO₂ → 1 glucose: 18 ATP + 12 NADPH</p>
      </div>
    );
  }
  const st = stepAt(idx);
  const col = st.phase === 'fixation' || st.phase === 'reduction' || st.phase === 'regeneration' ? PHASE_COLOR[st.phase] : '#fbbf24';
  const aria = (en: string, ur: string) => (lang === 'ur' ? ur : en);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-slate-950" style={{ background: col }}><T v={PHASE_LABEL[st.phase]} /></span>
        <span dir="ltr" className="font-mono text-[11px] text-slate-300">{idx} / {LAST_STEP}{st.turn ? ` · CO₂ #${st.turn}` : ''}</span>
      </div>
      <h3 className="mt-1 text-sm font-semibold text-white"><T v={st.title} /></h3>
      <p className="mt-1 text-xs leading-5 text-slate-200"><T v={st.text} /></p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button className={btn} onClick={() => c().reset()} aria-label={aria('Restart', 'دوبارہ شروع')}>⏮︎</button>
        <button className={btn} onClick={() => c().prev()} disabled={idx === 0} aria-label={aria('Previous step', 'پچھلا قدم')}>◀︎</button>
        <button className={`${btn} border-teal-300/60 bg-teal-400/25`} onClick={() => c().togglePlay()} aria-label={playing ? aria('Pause', 'روکیں') : aria('Play', 'چلائیں')}>{playing ? '⏸︎' : '▶︎'}</button>
        <button className={btn} onClick={() => c().next()} disabled={idx >= LAST_STEP} aria-label={aria('Next step', 'اگلا قدم')}>▶︎|</button>
        <button className={btn} onClick={() => c().setSpeed(speed === 1 ? 2 : speed === 2 ? 0.5 : 1)} aria-label={aria('Speed', 'رفتار')}><span dir="ltr">{speed}×</span></button>
        <button className={btn} onClick={() => c().goLive()}><T v={{ en: 'Live', ur: 'براہِ راست' }} /></button>
      </div>
      <div className="mt-2 flex gap-0.5" aria-hidden>
        {STEPS.map((s) => <span key={s.id} className="h-1 flex-1 rounded-full" style={{ background: s.index <= idx ? col : 'rgba(255,255,255,0.15)' }} />)}
      </div>
      <Ledger />
    </div>
  );
}

function Legend() {
  const dot = (c: string, label: ReactNode) => (<span className="inline-flex items-center gap-1"><span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />{label}</span>);
  return (
    <div className="mt-2 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-slate-300" dir="ltr">
      {dot('#cbd5e1', 'C')}{dot('#a78bfa', <span>C from CO₂</span>)}{dot('#f43f5e', 'O')}{dot('#fbbf24', <span>phosphate / ATP</span>)}{dot('#e879f9', 'NADPH')}<span className="opacity-70">H not shown</span>
    </div>
  );
}

export function Overlay() {
  const open = useCycle((s) => s.panelOpen);
  const expanded = open;
  return (
    <div className="pointer-events-none absolute inset-0 text-slate-100">
      <section aria-label="Calvin cycle controls" className="pointer-events-auto absolute start-2 top-14 flex max-h-[calc(100%-7.5rem)] w-[min(21rem,calc(100%-1rem))] flex-col overflow-y-auto rounded-2xl border border-white/10 bg-slate-900/80 p-2.5 text-xs backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-teal-200"><T v={{ en: 'Calvin cycle · stroma', ur: 'کیلون سائیکل · سٹروما' }} /></h2>
          <button className={btn} aria-expanded={expanded} onClick={() => useCycle.getState().setPanelOpen(!expanded)} aria-label="Toggle panel">{expanded ? '▾' : '▸'}</button>
        </div>
        <PlantSwitch />
        {expanded && (
          <>
            <div className="mt-2"><Readouts /></div>
            <div className="mt-2 empty:hidden"><DayNight /></div>
            <Stepper />
            <Legend />
          </>
        )}
      </section>
    </div>
  );
}
