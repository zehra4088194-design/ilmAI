'use client';
import { memo, useDeferredValue, useMemo, useRef, useState } from 'react';
import type { Bi, PlantType, SimInputs } from '../../core/types';
import { useLZ } from '../../core/store';
import { T, useT } from '../../core/i18n';
import { PLANT_OPT_RANGE, daylight, evaluate, sweep, type SweepVar } from '../model';
import { AXES, CAM_DAY_NOTE, UI, ZONES } from '../text';
import { LineChart, type Series, type Zone } from './LineChart';

const COL = { net: '#2dd4bf', gross: '#fbbf24', c3: '#38bdf8', c4: '#fbbf24', cam: '#4ade80' };
const VARS: { v: SweepVar; icon: string }[] = [{ v: 'light', icon: '☀︎' }, { v: 'co2', icon: '💨' }, { v: 'temp', icon: '🌡️' }, { v: 'water', icon: '💧' }, { v: 'hour', icon: '🕒' }];
const VAR_LABEL: Record<SweepVar, Bi> = { light: { en: 'Light', ur: 'روشنی' }, co2: { en: 'CO₂', ur: 'CO₂' }, temp: { en: 'Temperature', ur: 'درجۂ حرارت' }, water: { en: 'Water', ur: 'پانی' }, hour: { en: '24 hours', ur: '24 گھنٹے' } };
const DOMAIN: Record<SweepVar, [number, number]> = { light: [0, 100], co2: [0, 1500], temp: [5, 50], water: [0, 100], hour: [0, 24] };

const chip = (on: boolean) => `min-h-11 rounded-full border px-3 text-sm ${on ? 'border-teal-300 bg-teal-400/20 text-teal-100' : 'border-white/15 bg-slate-800/60 text-slate-200 hover:bg-slate-700/70'}`;

/** Marker x for the swept variable at the current inputs. */
function markerX(v: SweepVar, s: SimInputs) {
  return v === 'light' ? s.lightPct * daylight(s.hourOfDay) : v === 'co2' ? s.co2Ppm : v === 'temp' ? s.tempC : v === 'water' ? s.waterPct : s.hourOfDay;
}
/** Stable key of everything that influences the curve EXCEPT the swept variable (so dragging that slider does not recompute it). */
function curveKey(v: SweepVar, s: SimInputs, includesCam = false) {
  const o: Record<string, unknown> = { ...s, autoDayNight: 0 };
  if (v === 'light') { delete o.lightPct; if (s.plantType !== 'cam' && !includesCam) delete o.hourOfDay; } else if (v === 'co2') delete o.co2Ppm; else if (v === 'temp') delete o.tempC; else if (v === 'water') delete o.waterPct; else delete o.hourOfDay;
  return JSON.stringify(o);
}

/** Keep a hidden graph's selected axis and last image without recomputing curves on every clock tick. */
function useChartSim(active: boolean) {
  const live = useLZ((s) => active ? s.sim : null);
  const held = useRef(useLZ.getState().sim);
  if (live) held.current = live;
  return [held.current, useDeferredValue(held.current)] as const;
}

function zonesFor(v: SweepVar, pts: { x: number; y: number }[], plant: PlantType): Zone[] {
  const ys = pts.map((p) => p.y);
  const lo = Math.min(...ys), hi = Math.max(...ys);
  const [x0, x1] = DOMAIN[v];
  if (hi - lo < 0.4) return [];
  if (v === 'hour') return [{ x0: 0, x1: 6, fill: 'rgba(30,41,59,0.75)', label: UI.night }, { x0: 18, x1: 24, fill: 'rgba(30,41,59,0.75)', label: UI.night }];
  if (v === 'temp') {
    const thr = lo + 0.9 * (hi - lo);
    const inOpt = pts.filter((p) => p.y >= thr);
    const a = inOpt[0].x, c = inOpt[inOpt.length - 1].x;
    void plant;
    return [
      { x0, x1: a, fill: 'rgba(56,189,248,0.14)', label: ZONES.cold },
      { x0: a, x1: c, fill: 'rgba(74,222,128,0.16)', label: ZONES.optimum },
      { x0: c, x1, fill: 'rgba(248,113,113,0.14)', label: ZONES.hot },
    ];
  }
  const thr = lo + 0.9 * (hi - lo);
  const sat = pts.find((p) => p.y >= thr)?.x ?? x1;
  return [
    { x0, x1: sat, fill: 'rgba(45,212,191,0.14)', label: v === 'water' ? ZONES.dry : ZONES.limited },
    { x0: sat, x1, fill: 'rgba(251,191,36,0.10)', label: ZONES.plateau },
  ];
}

export const GraphsTab = memo(function GraphsTab({ active = true }: { active?: boolean }) {
  const [simNow, sim] = useChartSim(active);
  const [v, setV] = useState<SweepVar>('light');
  const t = useT();
  const key = curveKey(v, sim);
  const pts = useMemo(() => sweep(sim, v, v === 'hour' ? 97 : 61), [key, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const net: Series = useMemo(() => ({ id: 'net', color: COL.net, pts: pts.map((p) => ({ x: p.x, y: p.net })), label: UI.net24, width: 2.4 }), [pts]);
  const gross: Series = useMemo(() => ({ id: 'gross', color: COL.gross, dash: '5 4', pts: pts.map((p) => ({ x: p.x, y: p.gross })), label: UI.grossLine, width: 1.8 }), [pts]);
  const zoneSeries = useMemo(() => {
    const rn = Math.max(...net.pts.map((p) => p.y)) - Math.min(...net.pts.map((p) => p.y));
    const rg = Math.max(...gross.pts.map((p) => p.y)) - Math.min(...gross.pts.map((p) => p.y));
    return rg > rn * 1.5 && sim.plantType === 'cam' ? gross.pts : net.pts;
  }, [net, gross, sim.plantType]);
  const zones = useMemo(() => zonesFor(v, zoneSeries, sim.plantType), [v, zoneSeries, sim.plantType]);
  const cur = evaluate(simNow);
  const mx = markerX(v, simNow);
  const lab = `${cur.netRate.toFixed(1)}`;
  const xt = v === 'hour' ? [0, 3, 6, 9, 12, 15, 18, 21, 24] : undefined;
  return (
    <div className="space-y-2">
      <div role="tablist" aria-label="graph" className="flex flex-wrap gap-1.5">
        {VARS.map((o) => (
          <button key={o.v} role="tab" aria-selected={v === o.v} className={chip(v === o.v)} onClick={() => setV(o.v)}><span aria-hidden>{o.icon} </span><T v={VAR_LABEL[o.v]} /></button>
        ))}
      </div>
      <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2">
        <div className="mb-1 text-xs font-semibold text-teal-200"><T v={AXES[v].title} /></div>
        <LineChart series={[net, gross]} xDomain={DOMAIN[v]} xTicks={xt} zones={zones} marker={{ x: mx, label: lab, dotSeries: ['net'] }} xLabel={AXES[v].x} yLabel={AXES.y}
          ariaLabel={`${t(AXES[v].title)}: ${t(UI.net)} ${lab} ${UI.netUnit}`} />
      </div>
      <p className="text-[11px] leading-snug text-slate-400"><T v={UI.graphHelp} /></p>
      {sim.plantType === 'cam' && <p className="rounded-lg bg-emerald-400/10 p-2 text-[11px] leading-snug text-emerald-100"><T v={UI.camGraphNote} /></p>}
    </div>
  );
});

const CMP_VARS: SweepVar[] = ['temp', 'co2', 'light', 'hour'];
export const CompareTab = memo(function CompareTab({ active = true }: { active?: boolean }) {
  const [simNow, sim] = useChartSim(active);
  const [v, setV] = useState<SweepVar>('temp');
  const t = useT();
  const key = curveKey(v, sim, true);
  const series: Series[] = useMemo(() => (['c3', 'c4', 'cam'] as PlantType[]).map((p) => ({
    id: p, color: COL[p], width: p === sim.plantType ? 3 : 1.8, pts: sweep({ ...sim, plantType: p }, v, v === 'hour' ? 97 : 61).map((q) => ({ x: q.x, y: q.net })),
    label: { en: p.toUpperCase(), ur: p.toUpperCase() },
  })), [key, v]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = (['c3', 'c4', 'cam'] as PlantType[]).map((p) => ({ p, d: evaluate({ ...simNow, plantType: p }) }));
  const xt = v === 'hour' ? [0, 3, 6, 9, 12, 15, 18, 21, 24] : undefined;
  const opt = PLANT_OPT_RANGE;
  return (
    <div className="space-y-2">
      <div role="tablist" className="flex flex-wrap gap-1.5">
        {CMP_VARS.map((x) => <button key={x} role="tab" aria-selected={v === x} className={chip(v === x)} onClick={() => setV(x)}><T v={VAR_LABEL[x]} /></button>)}
      </div>
      <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2">
        <div className="mb-1 text-xs font-semibold text-teal-200"><T v={UI.compare} /> — <T v={AXES[v].title} /></div>
        <LineChart series={series} xDomain={DOMAIN[v]} xTicks={xt} marker={{ x: markerX(v, simNow), dotSeries: [simNow.plantType] }} xLabel={AXES[v].x} yLabel={UI.net24}
          ariaLabel={`${t(UI.compare)} ${t(AXES[v].title)}`} />
      </div>
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-center text-xs text-slate-200" dir="ltr">
          <thead className="bg-slate-800/70 text-slate-300"><tr><th className="p-1.5 text-start">&nbsp;</th>{rows.map((r) => <th key={r.p} className="p-1.5" style={{ color: COL[r.p] }}>{r.p.toUpperCase()}</th>)}</tr></thead>
          <tbody>
            <tr className="border-t border-white/10"><td className="p-1.5 text-start"><T v={UI.net} /></td>{rows.map((r) => <td key={r.p} className="p-1.5 font-mono">{r.d.netRate.toFixed(1)}</td>)}</tr>
            <tr className="border-t border-white/10"><td className="p-1.5 text-start"><T v={UI.photoresp} /> %</td>{rows.map((r) => <td key={r.p} className="p-1.5 font-mono">{Math.round(r.d.photorespirationFrac * 100)}</td>)}</tr>
            <tr className="border-t border-white/10"><td className="p-1.5 text-start"><T v={UI.stomata} /> %</td>{rows.map((r) => <td key={r.p} className="p-1.5 font-mono">{Math.round(r.d.stomatalOpenness * 100)}</td>)}</tr>
            <tr className="border-t border-white/10"><td className="p-1.5 text-start"><T v={{ en: 'Optimum °C', ur: 'موزوں °C' }} /></td>{rows.map((r) => <td key={r.p} className="p-1.5 font-mono">{opt[r.p][0]}–{opt[r.p][1]}</td>)}</tr>
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-snug text-slate-400"><T v={{ en: 'Thick line = the plant type you selected. C4 beats C3 in heat, bright light and low CO₂; C3 wins in cool, moist conditions; CAM saves water by taking CO₂ at night.', ur: 'موٹی لکیر آپ کے منتخب پودے کی ہے۔ گرمی، تیز روشنی اور کم CO₂ میں C4، C3 سے بہتر ہے؛ ٹھنڈے نم موسم میں C3 آگے رہتا ہے؛ CAM رات کو CO₂ لے کر پانی بچاتا ہے۔' }} /></p>
      {sim.plantType === 'cam' && simNow.hourOfDay > 6 && simNow.hourOfDay < 18 && <p className="rounded-lg bg-emerald-400/10 p-2 text-[11px] text-emerald-100"><T v={CAM_DAY_NOTE} /></p>}
    </div>
  );
});
