'use client';
import { memo, useId, type ReactNode } from 'react';
import type { Bi, PlantType } from '../../core/types';
import { DEFAULT_SIM, useLZ } from '../../core/store';
import { T, useT } from '../../core/i18n';
import { daylight } from '../model';
import { PLANT_LABEL, PRESETS, SLIDER_HELP, UI, WAVELENGTHS } from '../text';

export const LZ_CSS = `
.lz-range{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:transparent;cursor:pointer;touch-action:pan-y;margin:0}
.lz-range::-webkit-slider-runnable-track{height:8px;border-radius:9999px;background:var(--lz-fill,#334155)}
.lz-range::-moz-range-track{height:8px;border-radius:9999px;background:var(--lz-fill,#334155)}
.lz-range::-webkit-slider-thumb{-webkit-appearance:none;width:28px;height:28px;margin-top:-10px;border-radius:9999px;background:#2dd4bf;border:3px solid #0b1220;box-shadow:0 0 0 2px rgba(45,212,191,.45)}
.lz-range::-moz-range-thumb{width:22px;height:22px;border-radius:9999px;background:#2dd4bf;border:3px solid #0b1220;box-shadow:0 0 0 2px rgba(45,212,191,.45)}
.lz-range:focus-visible{outline:none}
.lz-range:focus-visible::-webkit-slider-thumb{outline:3px solid #fbbf24;outline-offset:1px}
.lz-range:focus-visible::-moz-range-thumb{outline:3px solid #fbbf24;outline-offset:1px}
.lz-scroll{scrollbar-width:thin;scrollbar-color:#475569 transparent;overscroll-behavior:contain}
.lzm-panel .lzs-control-grid{grid-template-columns:minmax(0,1fr)}
.lzm-panel .lzs-wavelength-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
.lzm-panel .lzs-preset-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
.lzm-panel .lzs-dock-body{max-height:none;overflow:visible}
.lzm-panel .lzs-advanced-readouts{grid-template-columns:repeat(2,minmax(0,1fr))}
.lzm-panel .lzs-rate-number{flex-wrap:wrap;min-width:0}
.lzm-panel .lzs-rate-number>span{max-width:100%;overflow-wrap:anywhere}
.lzm-panel .lzs-sim-dock{box-shadow:none;background:rgba(9,19,29,.5);border-color:rgba(255,255,255,.09)}
.lzm-panel .lzs-sim-tab{flex:1;min-width:0;padding-inline:7px;font-size:12px;white-space:normal}
@media (prefers-reduced-motion: reduce){.lz-anim{transition:none!important;animation:none!important}}
`;

interface SliderProps {
  icon: string; label: Bi; help: Bi; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; display: ReactNode; sub?: ReactNode; onGrab?: () => void; fillFrom?: string;
}
export const Slider = memo(function Slider({ icon, label, help, value, min, max, step, onChange, display, sub, onGrab }: SliderProps) {
  const id = useId();
  const t = useT();
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="rounded-xl border border-white/10 bg-slate-800/50 px-3 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-100">
          <span aria-hidden className="text-lg">{icon}</span><T v={label} />
        </label>
        <span dir="ltr" className="font-mono text-sm font-semibold text-teal-200">{display}</span>
      </div>
      <input
        id={id} type="range" dir="ltr" className="lz-range" min={min} max={max} step={step} value={value}
        aria-label={t(label)} aria-describedby={id + 'h'} aria-valuetext={typeof display === 'string' ? display : undefined}
        style={{ ['--lz-fill' as string]: `linear-gradient(to right,#2dd4bf ${pct}%,#334155 ${pct}%)` }}
        onPointerDown={onGrab} onChange={(e) => onChange(Number(e.target.value))}
      />
      <div id={id + 'h'} className="-mt-1 pb-2 text-[11px] leading-snug text-slate-400"><T v={help} />{sub && <span className="ms-1 text-slate-300">{sub}</span>}</div>
    </div>
  );
});

export const fmtHour = (h: number) => {
  const minutes = ((Math.round(h * 60) % 1440) + 1440) % 1440;
  const hh = Math.floor(minutes / 60), mm = minutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
};

const chip = (on: boolean) => `min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${on ? 'border-teal-300 bg-teal-400/20 text-teal-100' : 'border-white/15 bg-slate-800/60 text-slate-200 hover:bg-slate-700/70'}`;

export function ControlsTab({ speed, setSpeed }: { speed: number; setSpeed: (n: number) => void }) {
  const sim = useLZ((s) => s.sim);
  const set = useLZ((s) => s.setSim);
  const t = useT();
  const day = daylight(sim.hourOfDay);
  const eff = Math.round(sim.lightPct * day);
  return (
    <div className="space-y-3">
      <div className="lzs-control-grid grid min-w-0 gap-2 sm:grid-cols-2">
        <Slider icon="☀︎" label={UI.light} help={SLIDER_HELP.light} value={sim.lightPct} min={0} max={100} step={1} display={`${sim.lightPct}%`} onChange={(v) => set({ lightPct: v })}
          sub={<span>· <T v={UI.effLight} />: <span dir="ltr">{eff}%</span></span>} />
        <Slider icon="💨" label={UI.co2} help={SLIDER_HELP.co2} value={sim.co2Ppm} min={100} max={1500} step={10} display={`${sim.co2Ppm} ppm`} onChange={(v) => set({ co2Ppm: v })} />
        <Slider icon="🌡️" label={UI.temp} help={SLIDER_HELP.temp} value={sim.tempC} min={5} max={50} step={0.5} display={`${sim.tempC.toFixed(1)} °C`} onChange={(v) => set({ tempC: v })} />
        <Slider icon="💧" label={UI.water} help={SLIDER_HELP.water} value={sim.waterPct} min={0} max={100} step={1} display={`${sim.waterPct}%`} onChange={(v) => set({ waterPct: v })} />
        <Slider icon={day > 0.03 ? '🌞' : '🌙'} label={UI.time} help={SLIDER_HELP.time} value={sim.hourOfDay} min={0} max={24} step={0.25} display={fmtHour(sim.hourOfDay)}
          onGrab={() => sim.autoDayNight && set({ autoDayNight: false })} onChange={(v) => set({ autoDayNight: false, hourOfDay: v >= 24 ? 0 : v })} />
        <div className="rounded-xl border border-white/10 bg-slate-800/50 p-3">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-100"><span aria-hidden className="text-lg">⏯︎</span><T v={b2(UI.autoPlay, UI.autoPause, sim.autoDayNight)} /></div>
          <div className="flex flex-wrap items-center gap-2">
            <button className={chip(sim.autoDayNight)} aria-pressed={sim.autoDayNight} onClick={() => set({ autoDayNight: !sim.autoDayNight })}>
              {sim.autoDayNight ? '⏸︎ ' : '▶︎ '}<T v={b2(UI.autoPlay, UI.autoPause, sim.autoDayNight)} />
            </button>
            <div role="group" aria-label={t(UI.speed)} className="flex gap-1">
              {[1, 2, 4, 8].map((s) => <button key={s} className={chip(speed === s) + ' !px-2.5'} aria-pressed={speed === s} onClick={() => setSpeed(s)} dir="ltr">{s}×</button>)}
            </div>
          </div>
        </div>
      </div>

      <div className="lzs-control-grid grid min-w-0 gap-2 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-slate-800/50 p-3">
          <div className="mb-2 text-sm font-medium text-slate-100"><T v={UI.plantType} /></div>
          <div role="radiogroup" aria-label={t(UI.plantType)} className="grid grid-cols-3 gap-1.5">
            {(['c3', 'c4', 'cam'] as PlantType[]).map((p) => (
              <button key={p} role="radio" aria-checked={sim.plantType === p} className={chip(sim.plantType === p) + ' flex flex-col items-center leading-tight'} onClick={() => set({ plantType: p })}>
                <span className="text-base font-bold" dir="ltr">{PLANT_LABEL[p].short}</span>
                <span className="text-[10px] font-normal opacity-80"><T v={{ en: PLANT_LABEL[p].long.en.split('· ')[1], ur: PLANT_LABEL[p].long.ur.split('· ')[1] }} /></span>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-800/50 p-3">
          <div className="mb-2 text-sm font-medium text-slate-100"><T v={UI.wavelength} /></div>
          <div role="radiogroup" aria-label={t(UI.wavelength)} className="lzs-wavelength-grid grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {WAVELENGTHS.map((w) => {
              const on = sim.wavelengthNm === w.nm;
              return (
                <button key={String(w.nm)} role="radio" aria-checked={on} className={chip(on) + ' flex flex-col items-center gap-1 !px-1'} onClick={() => set({ wavelengthNm: w.nm })}>
                  <span aria-hidden className="h-4 w-4 rounded-full border border-white/40" style={{ background: w.swatch }} />
                  <span className="text-[11px]"><T v={w.label} /></span>
                  {w.nm && <span className="text-[9px] opacity-60" dir="ltr">{w.nm} nm</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div>
        <div className="mb-1.5 text-sm font-medium text-slate-100"><T v={UI.presets} /></div>
        <div className="lzs-preset-grid grid grid-cols-2 gap-2 lg:grid-cols-3">
          {PRESETS.map((p) => (
            <button key={p.id} className="min-h-11 rounded-xl border border-white/10 bg-slate-800/60 p-2 text-start hover:bg-slate-700/70" onClick={() => set(p.set)}>
              <div className="flex items-center gap-2 text-sm font-medium text-slate-100"><span aria-hidden className="text-lg">{p.icon}</span><T v={p.name} /></div>
              <div className="mt-0.5 text-[11px] leading-snug text-slate-400"><T v={p.blurb} /></div>
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <button className={chip(false)} onClick={() => set({ ...DEFAULT_SIM })}>↺ <T v={UI.reset} /></button>
      </div>
    </div>
  );
}
const b2 = (a: Bi, c: Bi, first: boolean): Bi => (first ? c : a);
