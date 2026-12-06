'use client';
/** Dependency-free SVG chart. Numbers are SVG text; every bilingual label is HTML (DOM) text laid over the SVG so Urdu shapes correctly. */
import { memo, useMemo } from 'react';
import type { Bi } from '../../core/types';
import { T } from '../../core/i18n';

export interface Pt { x: number; y: number }
export interface Series { id: string; pts: Pt[]; color: string; dash?: string; width?: number; label?: Bi; dots?: boolean; noLine?: boolean }
export interface Zone { x0: number; x1: number; fill: string; label?: Bi }
export interface Marker { x: number; label?: string; color?: string; dotSeries?: string[] }

const W = 340, H = 200, PL = 36, PR = 10, PT = 12, PB = 26;

function niceStep(range: number, target: number) {
  const raw = range / target;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / p;
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p;
}
export function interp(pts: Pt[], x: number): number {
  if (!pts.length) return 0;
  if (x <= pts[0].x) return pts[0].y;
  for (let k = 1; k < pts.length; k++) {
    if (x <= pts[k].x) {
      const a = pts[k - 1], c = pts[k];
      return c.x === a.x ? c.y : a.y + ((c.y - a.y) * (x - a.x)) / (c.x - a.x);
    }
  }
  return pts[pts.length - 1].y;
}

interface Props {
  series: Series[];
  xDomain: [number, number];
  yDomain?: [number, number];
  zones?: Zone[];
  marker?: Marker;
  xLabel?: Bi;
  yLabel?: Bi | string;
  xTicks?: number[];
  ariaLabel: string;
  className?: string;
  legend?: boolean;
}

function LineChartImpl({ series, xDomain, yDomain, zones = [], marker, xLabel, yLabel, xTicks, ariaLabel, className = '', legend = true }: Props) {
  const geo = useMemo(() => {
    let lo = Infinity, hi = -Infinity;
    for (const s of series) for (const p of s.pts) { if (p.y < lo) lo = p.y; if (p.y > hi) hi = p.y; }
    if (!Number.isFinite(lo)) { lo = 0; hi = 1; }
    let [y0, y1] = yDomain ?? [Math.min(0, lo), Math.max(1, hi * 1.12)];
    if (!yDomain && lo < 0) y0 = lo * 1.15;
    const step = niceStep(y1 - y0, 4);
    y0 = yDomain ? y0 : Math.floor(y0 / step) * step;
    y1 = yDomain ? y1 : Math.ceil(y1 / step) * step;
    const [x0, x1] = xDomain;
    const sx = (x: number) => PL + ((x - x0) / (x1 - x0)) * (W - PL - PR);
    const sy = (y: number) => PT + (1 - (y - y0) / (y1 - y0)) * (H - PT - PB);
    const yt: number[] = [];
    for (let v = Math.ceil(y0 / step) * step; v <= y1 + 1e-9; v += step) yt.push(Math.round(v * 1e6) / 1e6);
    const xs = xTicks ?? (() => { const st = niceStep(x1 - x0, 5); const a: number[] = []; for (let v = Math.ceil(x0 / st) * st; v <= x1 + 1e-9; v += st) a.push(v); return a; })();
    return { sx, sy, yt, xs, y0, y1 };
  }, [series, xDomain, yDomain, xTicks]);
  const { sx, sy, yt, xs } = geo;
  const pct = (x: number) => ((x - 0) / W) * 100;
  const pctY = (y: number) => (y / H) * 100;
  const mx = marker ? Math.min(xDomain[1], Math.max(xDomain[0], marker.x)) : 0;
  return (
    <div className={`w-full ${className}`}>
      <div className="relative w-full select-none" style={{ aspectRatio: `${W} / ${H}` }} role="img" aria-label={ariaLabel}>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
          {zones.map((z, k) => <rect key={k} x={sx(z.x0)} y={PT} width={Math.max(0, sx(z.x1) - sx(z.x0))} height={H - PT - PB} fill={z.fill} />)}
          {yt.map((v) => (
            <g key={'y' + v}>
              <line x1={PL} x2={W - PR} y1={sy(v)} y2={sy(v)} stroke={v === 0 ? '#94a3b8' : '#334155'} strokeWidth={v === 0 ? 0.9 : 0.5} />
              <text x={PL - 4} y={sy(v) + 3} textAnchor="end" fontSize="9" fill="#94a3b8">{Number.isInteger(v) ? v : v.toFixed(1)}</text>
            </g>
          ))}
          {xs.map((v) => (
            <g key={'x' + v}>
              <line x1={sx(v)} x2={sx(v)} y1={H - PB} y2={H - PB + 3} stroke="#64748b" strokeWidth="0.8" />
              <text x={sx(v)} y={H - PB + 12} textAnchor="middle" fontSize="9" fill="#94a3b8">{Number.isInteger(v) ? v : v.toFixed(1)}</text>
            </g>
          ))}
          <line x1={PL} x2={PL} y1={PT} y2={H - PB} stroke="#64748b" strokeWidth="0.8" />
          <line x1={PL} x2={W - PR} y1={H - PB} y2={H - PB} stroke="#64748b" strokeWidth="0.8" />
          {series.map((s) => !s.noLine && s.pts.length > 1 && (
            <path key={s.id} d={s.pts.map((p, k) => `${k ? 'L' : 'M'}${sx(p.x).toFixed(1)} ${sy(p.y).toFixed(1)}`).join('')} fill="none" stroke={s.color} strokeWidth={s.width ?? 2} strokeDasharray={s.dash} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {series.map((s) => s.dots && s.pts.map((p, k) => <circle key={s.id + k} cx={sx(p.x)} cy={sy(p.y)} r={3} fill={s.color} stroke="#0b1220" strokeWidth="0.8" />))}
          {marker && (
            <g>
              <line x1={sx(mx)} x2={sx(mx)} y1={PT} y2={H - PB} stroke={marker.color ?? '#fbbf24'} strokeWidth="1" strokeDasharray="3 3" />
              {series.filter((s) => !marker.dotSeries || marker.dotSeries.includes(s.id)).map((s) => (
                <circle key={s.id} cx={sx(mx)} cy={sy(interp(s.pts, mx))} r={4.2} fill={s.color} stroke="#fff" strokeWidth="1.3" />
              ))}
            </g>
          )}
        </svg>
        {zones.map((z, k) => z.label && sx(z.x1) - sx(z.x0) > 44 && (
          <div key={k} className="pointer-events-none absolute text-center text-[9px] leading-tight text-slate-200/90" style={{ left: `${pct(sx(z.x0))}%`, width: `${pct(sx(z.x1)) - pct(sx(z.x0))}%`, top: `${pctY(PT) + 1}%` }}>
            <T v={z.label} />
          </div>
        ))}
        {marker?.label && (
          <div className="pointer-events-none absolute -translate-x-1/2 rounded bg-amber-400/90 px-1 text-[9px] font-semibold text-slate-900" dir="ltr" style={{ left: `${Math.min(88, Math.max(12, pct(sx(mx))))}%`, bottom: `${pctY(PB) - 1}%`, transform: 'translate(-50%, 0)' }}>{marker.label}</div>
        )}
      </div>
      <div className="mt-0.5 flex flex-wrap items-center justify-between gap-x-3 text-[10px] text-slate-400">
        {yLabel && <span className="text-slate-300">↑ {typeof yLabel === 'string' ? <span dir="ltr">{yLabel}</span> : <T v={yLabel} />}</span>}
        {xLabel && <span className="ms-auto text-slate-300">{<T v={xLabel} />} →</span>}
      </div>
      {legend && series.some((s) => s.label) && (
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-slate-200">
          {series.filter((s) => s.label).map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1">
              <svg width="18" height="6" aria-hidden><line x1="0" x2="18" y1="3" y2="3" stroke={s.color} strokeWidth="2.2" strokeDasharray={s.dash} /></svg>
              <T v={s.label as Bi} />
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
export const LineChart = memo(LineChartImpl);
