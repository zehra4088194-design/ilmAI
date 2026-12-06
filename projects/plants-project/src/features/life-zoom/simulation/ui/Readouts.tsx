'use client';
import { useMemo } from 'react';
import { useLZ } from '../../core/store';
import { useSimOutputs } from '../../core/sim';
import { T } from '../../core/i18n';
import { evaluate } from '../model';
import { CAM_DAY_NOTE, UI, limitingText } from '../text';

function Tile({ icon, title, value, unit, sub, bar, color }: { icon: string; title: React.ReactNode; value: string; unit?: string; sub?: React.ReactNode; bar: number; color: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-800/60 p-2.5">
      <div className="flex items-center gap-1.5 text-[11px] text-slate-300"><span aria-hidden>{icon}</span>{title}</div>
      <div className="lzs-rate-number mt-0.5 flex items-baseline gap-1" dir="ltr"><span className="font-mono text-xl font-semibold text-white">{value}</span>{unit && <span className="text-[10px] text-slate-400">{unit}</span>}</div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-700" aria-hidden><div className="lz-anim h-full rounded-full transition-[width] duration-150" style={{ width: `${Math.round(Math.min(1, Math.max(0, bar)) * 100)}%`, background: color }} /></div>
      {sub && <div className="mt-1 text-[10px] leading-snug text-slate-400">{sub}</div>}
    </div>
  );
}

export function Readouts({ compact = false }: { compact?: boolean }) {
  const sim = useLZ((s) => s.sim);
  const depth = useLZ((s) => s.depth);
  const out = useSimOutputs();
  const d = useMemo(() => evaluate(sim), [sim]);
  const lim = limitingText(out.limiting, sim, out.isNight);
  const camDay = sim.plantType === 'cam' && !out.isNight;
  return (
    <div className="space-y-2">
      <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 lg:grid-cols-4'}`}>
        <Tile icon="🍃" title={<T v={UI.net} />} value={out.netRate.toFixed(1)} unit={UI.netUnit} bar={Math.max(0, out.netRate) / 40} color="#2dd4bf"
          sub={out.netRate < 0 ? <T v={UI.respiring} /> : undefined} />
        <Tile icon="♨︎" title={<T v={UI.photoresp} />} value={`${Math.round(out.photorespirationFrac * 100)}`} unit="%" bar={out.photorespirationFrac / 0.4} color="#f97316" sub={<T v={UI.photorespHint} />} />
        <Tile icon="👄" title={<T v={UI.stomata} />} value={`${Math.round(out.stomatalOpenness * 100)}`} unit="%" bar={out.stomatalOpenness} color="#60a5fa" />
        <Tile icon="💡" title={<T v={UI.effLight} />} value={`${Math.round(d.par)}`} unit="µmol m⁻² s⁻¹" bar={d.par / 2000} color="#fbbf24" sub={out.isNight ? <T v={UI.night} /> : <T v={UI.day} />} />
      </div>
      <div className="rounded-xl border border-teal-300/30 bg-teal-400/10 p-3" aria-live="polite">
        <div className="flex items-start gap-2">
          <span aria-hidden className="text-2xl">{lim.icon}</span>
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wide text-teal-200/80"><T v={UI.limiting} /></div>
            <div className="text-sm font-semibold text-white"><T v={lim.title} /></div>
            <p className="mt-1 text-xs leading-relaxed text-slate-200"><T v={lim.body} /></p>
            <p className="mt-1 text-xs font-medium text-amber-200"><T v={lim.tip} /></p>
          </div>
        </div>
        {camDay && <p className="mt-2 rounded-lg bg-emerald-400/10 p-2 text-[11px] leading-snug text-emerald-100"><T v={CAM_DAY_NOTE} /></p>}
      </div>
      {depth === 'advanced' && (
        <dl className="lzs-advanced-readouts grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl border border-white/10 bg-slate-900/50 p-2 text-[11px] text-slate-300 sm:grid-cols-4" dir="ltr">
          <div><dt className="text-slate-500">Ci</dt><dd className="font-mono">{d.ci.toFixed(0)} ppm</dd></div>
          <div><dt className="text-slate-500">g<sub>s</sub></dt><dd className="font-mono">{d.gs.toFixed(3)} mol m⁻² s⁻¹</dd></div>
          <div><dt className="text-slate-500">Gross</dt><dd className="font-mono">{d.grossRate.toFixed(1)}</dd></div>
          <div><dt className="text-slate-500">R<sub>d</sub></dt><dd className="font-mono">{d.respiration.toFixed(2)}</dd></div>
        </dl>
      )}
    </div>
  );
}
