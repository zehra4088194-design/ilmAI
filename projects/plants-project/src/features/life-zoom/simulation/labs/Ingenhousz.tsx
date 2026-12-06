'use client';
import { useEffect, useRef, useState } from 'react';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { b } from '../text';
import { LineChart } from '../ui/LineChart';
import { ING_DISTANCES, ingBubbles, inverseSquare } from './labscience';
import { Hot, LabFrame, Note, ObsTable, btn, useSvgPoint, type Step } from './shared';
import { VIVA_ING } from './viva';

const X0 = 214, PXCM = 2.9; // beaker right edge, px per cm on the bench
const xOf = (d: number) => X0 + 14 + d * PXCM;
type Rec = Partial<Record<number, number>>;

export function Ingenhousz({ onBack }: { onBack: () => void }) {
  const t = useT();
  const reduced = useLZ((s) => s.reducedMotion);
  const svg = useRef<SVGSVGElement>(null);
  const pt = useSvgPoint(svg);
  const [sprig, setSprig] = useState<'out' | 'in'>('out');
  const [funnel, setFunnel] = useState(false);
  const [tube, setTube] = useState(false);
  const [lampOn, setLampOn] = useState(false);
  const [lampX, setLampX] = useState(xOf(30));
  const [drag, setDrag] = useState<null | 'lamp' | 'sprig'>(null);
  const [sprigPos, setSprigPos] = useState({ x: 70, y: 60 });
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const didDrag = useRef(false);
  const [soda, setSoda] = useState(false);
  const [without, setWithout] = useState<Rec>({});
  const [withS, setWithS] = useState<Rec>({});
  const [dark, setDark] = useState<number | null>(null);
  const [splint, setSplint] = useState(false);
  const [counting, setCounting] = useState<null | { id: number; target: number; shown: number; d: number; soda: boolean; lamp: boolean }>(null);
  const [msg, setMsg] = useState<{ k: 'info' | 'warn' | 'good'; v: ReturnType<typeof b> }>({ k: 'info', v: b('Drag the Hydrilla sprig into the beaker (or tap it).', 'ہائیڈریلا کی ٹہنی کو بیکر میں گھسیٹیں (یا اس پر ٹیپ کریں)۔') });
  const dist = Math.min(50, Math.max(10, Math.round((lampX - X0 - 14) / PXCM)));
  const snapped = ING_DISTANCES.reduce((a, c) => (Math.abs(c - dist) < Math.abs(a - dist) ? c : a), ING_DISTANCES[0]);
  const ready = sprig === 'in' && funnel && tube;
  const rate = lampOn && ready ? ingBubbles(snapped, soda) : 0;

  const countId = counting?.id;
  useEffect(() => {
    if (!counting) return;
    const { target, d, soda: sd, lamp } = counting;
    let shown = 0, done = false;
    let resetTimer: number | undefined;
    const finish = () => {
      if (done) return; done = true;
      if (!lamp) setDark(target); else if (sd) setWithS((r) => ({ ...r, [d]: target })); else setWithout((r) => ({ ...r, [d]: target }));
      setMsg({ k: 'good', v: b(`Counted ${target} bubbles in 1 minute at ${d} cm${sd ? ' with NaHCO₃' : ''}.`, `1 منٹ میں ${d} cm پر ${target} بلبلے گنے گئے${sd ? ' (NaHCO₃ کے ساتھ)' : ''}۔`) });
      resetTimer = window.setTimeout(() => setCounting((c) => c?.id === countId ? null : c), 200);
    };
    if (target === 0) { finish(); return () => window.clearTimeout(resetTimer); }
    const id = window.setInterval(() => {
      shown += 1;
      setCounting((c) => (c && c.id === countId ? { ...c, shown } : c));
      if (shown >= target) { window.clearInterval(id); finish(); }
    }, reduced ? 10 : Math.max(35, 2600 / target));
    return () => { window.clearInterval(id); window.clearTimeout(resetTimer); };
  }, [countId]); // eslint-disable-line react-hooks/exhaustive-deps

  const nW = Object.keys(without).length, nS = Object.keys(withS).length;
  const steps: Step[] = [
    { text: b('Drag the Hydrilla sprig into the beaker of water, cut end upwards.', 'ہائیڈریلا کی ٹہنی کو پانی کے بیکر میں رکھیں، کٹا سرا اوپر کی طرف۔'), done: sprig === 'in' },
    { text: b('Tap the funnel to place it upside-down over the plant (stem of funnel upwards).', 'فنل کو ٹیپ کر کے پودے پر الٹا رکھیں (فنل کی ڈنڈی اوپر)۔'), done: funnel },
    { text: b('Tap the water-filled test tube to invert it over the funnel stem (no air inside).', 'پانی سے بھری ٹیسٹ ٹیوب کو فنل کی ڈنڈی پر الٹا لگائیں (اندر ہوا نہ ہو)۔'), done: tube },
    { text: b('Switch the lamp on. Drag it to each mark (10–50 cm) and press “Count bubbles” — tap water only.', 'لیمپ جلائیں۔ اسے ہر نشان (10 تا 50 cm) پر لے جائیں اور “بلبلے گنیں” دبائیں — صرف نل کا پانی۔'), done: nW >= 5 },
    { text: b('Add a pinch of NaHCO₃ (tap the spoon), then count again at no fewer than 3 distances.', 'چٹکی بھر NaHCO₃ ڈالیں (چمچ پر ٹیپ کریں)، پھر کم از کم 3 فاصلوں پر دوبارہ گنیں۔'), done: nS >= 3 },
    { text: b('Dark control: switch the lamp off and count for 1 minute.', 'تاریک کنٹرول: لیمپ بجھائیں اور 1 منٹ گنیں۔'), done: dark !== null },
    { text: b('Test the gas: tap the glowing splint.', 'گیس کی جانچ: دہکتی تیلی پر ٹیپ کریں۔'), done: splint },
  ];
  const finished = steps.every((s) => s.done);

  const startCount = () => {
    if (counting) return;
    if (!ready) return setMsg({ k: 'warn', v: b('Finish setting up the apparatus first (steps 1–3).', 'پہلے آلات مکمل لگائیں (مرحلہ 1 تا 3)۔') });
    const n = lampOn ? ingBubbles(snapped, soda) : 0;
    if (lampOn && Math.abs(dist - snapped) > 2) return setMsg({ k: 'warn', v: b('Drag the lamp onto one of the distance marks.', 'لیمپ کو فاصلے کے کسی نشان پر لے جائیں۔') });
    setCounting({ id: Date.now() + Math.random(), target: n, shown: 0, d: snapped, soda, lamp: lampOn });
  };
  const onMove = (e: React.PointerEvent) => {
    if (dragStart.current && Math.hypot(e.clientX - dragStart.current.x, e.clientY - dragStart.current.y) > 5) didDrag.current = true;
    if (drag === 'lamp') setLampX(Math.min(xOf(52), Math.max(xOf(8), pt(e).x)));
    if (drag === 'sprig') setSprigPos({ x: pt(e).x, y: pt(e).y });
  };
  const onUp = (e: React.PointerEvent) => {
    if (drag === 'lamp') { setLampX(xOf(snapped)); }
    if (drag === 'sprig' && didDrag.current) {
      const drop = pt(e);
      if (drop.x > 110 && drop.x < 214 && drop.y > 120 && drop.y < 222) { setSprig('in'); setMsg({ k: 'good', v: b('Plant is in the beaker. Now place the funnel.', 'پودا بیکر میں ہے۔ اب فنل رکھیں۔') }); }
      else setSprigPos({ x: 70, y: 60 });
    }
    dragStart.current = null;
    setDrag(null);
  };
  const bubbles = counting ? Math.min(8, Math.ceil(counting.target / 8)) : rate > 0 ? Math.min(7, Math.max(1, Math.ceil(rate / 9))) : 0;
  const speed = counting ? Math.max(0.6, 2.4 - counting.target / 30) : Math.max(0.6, 2.4 - rate / 30);

  const rows = ING_DISTANCES.map((d) => [d, inverseSquare(d).toFixed(1), without[d] ?? '–', withS[d] ?? '–']);
  const lineW = ING_DISTANCES.filter((d) => without[d] !== undefined).map((d) => ({ x: d, y: without[d] as number }));
  const lineS = ING_DISTANCES.filter((d) => withS[d] !== undefined).map((d) => ({ x: d, y: withS[d] as number }));
  const invW = ING_DISTANCES.filter((d) => without[d] !== undefined).map((d) => ({ x: inverseSquare(d), y: without[d] as number }));
  const invS = ING_DISTANCES.filter((d) => withS[d] !== undefined).map((d) => ({ x: inverseSquare(d), y: withS[d] as number }));

  const practical = (
    <div className="space-y-2">
      <div className="rounded-xl border border-white/10 bg-slate-950/70 p-1">
        <svg ref={svg} viewBox="0 0 380 250" className="mx-auto max-h-[44vh] w-full touch-none select-none" role="group" aria-label={t(b('Hydrilla bench', 'ہائیڈریلا کی میز'))} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { didDrag.current = true; dragStart.current = null; setDrag(null); setSprigPos({ x: 70, y: 60 }); }}>
          <rect x="0" y="222" width="380" height="28" fill="#1e293b" />
          <g stroke="#64748b" strokeWidth="1">{ING_DISTANCES.map((d) => <g key={d}><line x1={xOf(d)} x2={xOf(d)} y1="222" y2="230" /><text x={xOf(d)} y="243" fontSize="9" textAnchor="middle" fill="#94a3b8" stroke="none">{d}</text></g>)}</g>
          <text x="6" y="243" fontSize="8" textAnchor="start" fill="#64748b">cm</text>
          {/* beaker + water */}
          <path d="M110 120 L110 222 L214 222 L214 120" fill="rgba(56,189,248,0.22)" stroke="#cbd5e1" strokeWidth="2" />
          <rect x="111" y="132" width="102" height="89" fill="rgba(56,189,248,0.28)" />
          {soda && <g fill="#e2e8f0" opacity=".7">{[0, 1, 2, 3, 4, 5].map((k) => <circle key={k} cx={125 + k * 15} cy={205 - (k % 3) * 8} r="1.2" />)}</g>}
          {/* Hydrilla */}
          {sprig === 'in' && <g stroke="#16a34a" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M162 214 L162 156" /><path d="M162 200 q-14 -6 -22 -2 M162 190 q14 -6 24 -2 M162 178 q-12 -6 -20 -2 M162 168 q12 -5 20 -1" /><path d="M162 156 q-3 -10 0 -16" strokeDasharray="2 2" /></g>}
          {sprig === 'out' && (
            <g transform={`translate(${sprigPos.x - 20},${sprigPos.y - 30})`} style={{ cursor: 'grab' }} role="button" tabIndex={0} aria-label={t(b('Hydrilla sprig', 'ہائیڈریلا کی ٹہنی'))}
              onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); dragStart.current = { x: e.clientX, y: e.clientY }; didDrag.current = false; setDrag('sprig'); }}
              onClick={() => { if (!didDrag.current) { setSprig('in'); setMsg({ k: 'good', v: b('Plant is in the beaker. Now place the funnel.', 'پودا بیکر میں ہے۔ اب فنل رکھیں۔') }); } }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSprig('in'); setMsg({ k: 'good', v: b('Plant is in the beaker. Now place the funnel.', 'پودا بیکر میں ہے۔ اب فنل رکھیں۔') }); } }}>
              <path d="M20 60 L20 0" stroke="#16a34a" strokeWidth="3" strokeLinecap="round" fill="none" /><path d="M20 48 q-14 -6 -22 -2 M20 36 q14 -6 24 -2 M20 24 q-12 -6 -20 -2 M20 12 q12 -5 20 -1" stroke="#16a34a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <rect x="-10" y="-6" width="60" height="72" fill="transparent" />
            </g>
          )}
          {/* funnel */}
          <Hot label={t(b('Funnel', 'فنل'))} onAct={() => { if (sprig !== 'in') return setMsg({ k: 'warn', v: b('Put the plant in the beaker first.', 'پہلے پودا بیکر میں رکھیں۔') }); setFunnel(true); setMsg({ k: 'info', v: b('Funnel placed. Now fill and invert the test tube over its stem.', 'فنل لگ گیا۔ اب پانی بھری ٹیسٹ ٹیوب اس کی ڈنڈی پر الٹی لگائیں۔') }); }} disabled={funnel}>
            <g transform={funnel ? 'translate(0,0)' : 'translate(-20,-96)'} style={{ transition: reduced ? 'none' : 'transform .5s' }}>
              <path d="M128 192 L196 192 L170 138 L154 138 Z" fill="rgba(226,232,240,0.18)" stroke="#e2e8f0" strokeWidth="2" />
              <rect x="158" y="112" width="8" height="28" fill="rgba(226,232,240,0.18)" stroke="#e2e8f0" strokeWidth="2" />
              {!funnel && <text x="162" y="207" fontSize="9" textAnchor="middle" fill="#cbd5e1">funnel</text>}
            </g>
          </Hot>
          {/* test tube */}
          <Hot label={t(b('Test tube', 'ٹیسٹ ٹیوب'))} onAct={() => { if (!funnel) return setMsg({ k: 'warn', v: b('Place the funnel first.', 'پہلے فنل لگائیں۔') }); setTube(true); setMsg({ k: 'info', v: b('Apparatus ready. Switch on the lamp (tap it).', 'آلات تیار ہیں۔ لیمپ جلائیں (اس پر ٹیپ کریں)۔') }); }} disabled={tube}>
            <g transform={tube ? 'translate(0,0)' : 'translate(70,-30)'} style={{ transition: reduced ? 'none' : 'transform .5s' }}>
              <path d="M150 50 L150 112 L174 112 L174 50" fill="rgba(56,189,248,0.25)" stroke="#e2e8f0" strokeWidth="2" />
              <rect x="151" y="50" width="22" height={tube ? Math.max(0, 62 - (counting ? counting.shown : 0) * 0.35 - (rate > 0 && !counting ? 0 : 0)) : 62} fill="rgba(56,189,248,0.35)" />
              {!tube && <text x="162" y="126" fontSize="9" textAnchor="middle" fill="#cbd5e1">tube</text>}
            </g>
          </Hot>
          {/* bubbles from the cut end */}
          {ready && Array.from({ length: bubbles }).map((_, k) => (
            <circle key={k} className="lz-bubble" cx={162 + ((k % 3) - 1) * 3} cy={150} r={2.1} fill="#e0f2fe" style={{ ['--d' as string]: `${speed + (k % 4) * 0.25}s`, ['--dl' as string]: `${(k * 0.37) % speed}s` }} />
          ))}
          {/* splint */}
          <Hot label={t(b('Glowing splint', 'دہکتی تیلی'))} onAct={() => { if (!ready || !(Object.keys(without).length + Object.keys(withS).length)) return setMsg({ k: 'warn', v: b('Collect some gas first (count bubbles).', 'پہلے کچھ گیس جمع کریں (بلبلے گنیں)۔') }); setSplint(true); setMsg({ k: 'good', v: b('The glowing splint bursts into flame → the gas is oxygen.', 'دہکتی تیلی شعلہ بن گئی ← گیس آکسیجن ہے۔') }); }}>
            <g transform="translate(20,150)"><rect x="0" y="0" width="52" height="4" rx="2" fill="#a16207" transform="rotate(-24 26 2)" /><circle cx="46" cy="-8" r={splint ? 8 : 3.5} fill={splint ? '#fb923c' : '#ef4444'} className={splint ? 'lz-pulse' : ''} /><text x="26" y="26" fontSize="9" textAnchor="middle" fill="#cbd5e1">splint</text></g>
          </Hot>
          {/* NaHCO3 spoon */}
          <Hot label={t(b('Add NaHCO₃', 'NaHCO₃ ڈالیں'))} onAct={() => { if (!ready) return setMsg({ k: 'warn', v: b('Set up the apparatus first.', 'پہلے آلات لگائیں۔') }); if (nW < 5) return setMsg({ k: 'warn', v: b('Finish the five counts with tap water first.', 'پہلے نل کے پانی میں پانچوں گنتیاں مکمل کریں۔') }); setSoda(true); setMsg({ k: 'info', v: b('NaHCO₃ added: more CO₂ is available. Count again.', 'NaHCO₃ شامل: اب CO₂ زیادہ دستیاب ہے۔ دوبارہ گنیں۔') }); }} disabled={soda || !!counting}>
            <g transform="translate(20,184)"><ellipse cx="14" cy="10" rx="14" ry="6" fill={soda ? '#64748b' : '#f1f5f9'} /><rect x="14" y="7" width="40" height="4" rx="2" fill="#94a3b8" /><text x="30" y="30" fontSize="9" textAnchor="middle" fill="#cbd5e1">NaHCO₃</text></g>
          </Hot>
          {/* lamp */}
          <g transform={`translate(${lampX},150)`} style={{ cursor: counting ? 'default' : 'ew-resize' }} role="slider" tabIndex={counting ? -1 : 0} aria-disabled={!!counting} aria-label={t(b('Lamp distance', 'لیمپ کا فاصلہ'))} aria-valuemin={10} aria-valuemax={50} aria-valuenow={snapped} aria-valuetext={`${snapped} cm`}
            onPointerDown={(e) => { if (counting) return; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); setDrag('lamp'); }}
            onKeyDown={(e) => { if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); if (!counting) setLampX(xOf(Math.min(50, Math.max(10, snapped + (e.key === 'ArrowRight' ? 10 : -10))))); }}>
            {lampOn && <g opacity=".5">{[-30, -15, 0, 15, 30].map((a) => <line key={a} x1="-6" y1="-14" x2={-60} y2={-14 + a * 1.2} stroke="#fde68a" strokeWidth="1.2" />)}</g>}
            <rect x="-12" y="-40" width="24" height="62" fill="transparent" /><path d="M-12 -24 L12 -24 L8 -4 L-8 -4 Z" fill="#475569" /><circle cx="0" cy="-14" r="10" fill={lampOn ? '#fde047' : '#64748b'} stroke="#94a3b8" /><rect x="-3" y="-4" width="6" height="26" fill="#475569" />
          </g>
          <Hot label={t(b('Lamp switch', 'لیمپ کا سوئچ'))} disabled={!!counting} onAct={() => { setLampOn(!lampOn); setMsg({ k: 'info', v: lampOn ? b('Lamp off — dark control.', 'لیمپ بند — تاریک کنٹرول۔') : b('Lamp on. Drag it to a distance mark.', 'لیمپ جلا۔ اسے کسی نشان پر لے جائیں۔') }); }}>
            <g transform={`translate(${Math.min(lampX + 20, 350)},200)`}><rect x="-14" y="-8" width="28" height="16" rx="8" fill={lampOn ? '#16a34a' : '#475569'} /><circle cx={lampOn ? 6 : -6} cy="0" r="6" fill="#f8fafc" /></g>
          </Hot>
          <text x="190" y="14" fontSize="10" textAnchor="middle" fill="#e2e8f0">{ready ? `d = ${snapped} cm  ·  1/d² = ${inverseSquare(snapped).toFixed(1)} x10^-4` : ''}</text>
        </svg>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className={btn('primary')} onClick={startCount} disabled={!!counting}>⏱︎ <T v={b('Count bubbles (1 min)', 'بلبلے گنیں (1 منٹ)')} /></button>
        <div className="rounded-lg bg-slate-900/70 px-3 py-2 font-mono text-lg text-teal-200" aria-live="off" dir="ltr">{counting ? counting.shown : '—'} <span className="text-xs text-slate-400">/ min</span></div>
        <button className={btn()} disabled={!!counting} onClick={() => setLampOn(!lampOn)}>{lampOn ? '💡' : '🌑'} <T v={lampOn ? b('Lamp: ON', 'لیمپ: چالو') : b('Lamp: OFF', 'لیمپ: بند')} /></button>
      </div>
      <Note kind={msg.k}><T v={msg.v} /></Note>
    </div>
  );

  const observations = (
    <>
      <ObsTable head={[b('Distance d (cm)', 'فاصلہ d (cm)'), b('1/d² (×10⁻⁴ cm⁻²)', '1/d² (×10⁻⁴ cm⁻²)'), b('Bubbles/min (tap water)', 'بلبلے/منٹ (نل کا پانی)'), b('Bubbles/min (+NaHCO₃)', 'بلبلے/منٹ (+NaHCO₃)')]} rows={rows.map((r) => r.map((c, k) => <span key={k} dir="ltr" className="font-mono">{c}</span>))} />
      <p className="text-xs text-slate-300"><T v={b('Dark control (lamp off):', 'تاریک کنٹرول (لیمپ بند):')} /> <span dir="ltr" className="font-mono text-teal-200">{dark ?? '–'}</span></p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2">
          <div className="mb-1 text-xs font-semibold text-teal-200"><T v={b('Bubbles/min vs distance', 'بلبلے/منٹ بمقابلہ فاصلہ')} /></div>
          <LineChart xDomain={[5, 55]} xTicks={[10, 20, 30, 40, 50]} xLabel={b('Lamp distance (cm)', 'لیمپ کا فاصلہ (cm)')} yLabel={b('bubbles / min', 'بلبلے / منٹ')} ariaLabel="bubbles versus distance"
            series={[{ id: 'w', color: '#38bdf8', pts: lineW, dots: true, label: b('tap water', 'نل کا پانی') }, { id: 's', color: '#fbbf24', pts: lineS, dots: true, label: b('+ NaHCO₃', '+ NaHCO₃') }]} yDomain={[0, 80]} />
        </div>
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2">
          <div className="mb-1 text-xs font-semibold text-teal-200"><T v={b('Bubbles/min vs 1/d² (light intensity)', 'بلبلے/منٹ بمقابلہ 1/d² (روشنی کی شدت)')} /></div>
          <LineChart xDomain={[0, 110]} xLabel={b('1/d² (×10⁻⁴ cm⁻²)', '1/d² (×10⁻⁴ cm⁻²)')} yLabel={b('bubbles / min', 'بلبلے / منٹ')} ariaLabel="bubbles versus inverse square" yDomain={[0, 80]}
            series={[{ id: 'w', color: '#38bdf8', pts: [...invW].sort((p, q) => p.x - q.x), dots: true, label: b('tap water', 'نل کا پانی') }, { id: 's', color: '#fbbf24', pts: [...invS].sort((p, q) => p.x - q.x), dots: true, label: b('+ NaHCO₃', '+ NaHCO₃') }]} />
        </div>
      </div>
    </>
  );
  const sodaDistances = ING_DISTANCES.filter((d) => withS[d] !== undefined);
  const near = sodaDistances[0] ?? 10, far = sodaDistances[sodaDistances.length - 1] ?? 50;
  const hi = withS[near], lo = withS[far], w10 = without[10], w20 = without[20];
  const result = (
    <>
      <Note kind="good"><T v={b(
        `As the lamp moved from ${near} to ${far} cm, the rate fell from ${hi ?? '–'} to ${lo ?? '–'} bubbles/min (with NaHCO₃). Light intensity ∝ 1/d², so at low light the rate is roughly proportional to 1/d².`,
        `لیمپ ${near} سے ${far} cm دور ہونے پر شرح ${hi ?? '–'} سے ${lo ?? '–'} بلبلے/منٹ رہ گئی (NaHCO₃ کے ساتھ)۔ روشنی کی شدت ∝ 1/d² ہے، اس لیے کم روشنی میں شرح تقریباً 1/d² کے متناسب ہے۔`)} /></Note>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-slate-200">
        <li><T v={b(`Tap water: the rate stays almost flat near the lamp (${w10 ?? '–'} → ${w20 ?? '–'}) because CO₂ is now the limiting factor; NaHCO₃ lifts the plateau.`, `نل کا پانی: لیمپ کے قریب شرح تقریباً ایک سی رہتی ہے (${w10 ?? '–'} ← ${w20 ?? '–'}) کیونکہ اب CO₂ محدود کنندہ عامل ہے؛ NaHCO₃ سے یہ حد بڑھ جاتی ہے۔`)} /></li>
        <li><T v={b('In the dark no bubbles form: light is essential.', 'اندھیرے میں بلبلے نہیں بنتے: روشنی ضروری ہے۔')} /></li>
        <li><T v={b('The gas relights a glowing splint, so it is oxygen, released from the green plant in light (Ingenhousz, 1779).', 'گیس دہکتی تیلی کو بھڑکاتی ہے، یعنی آکسیجن ہے جو سبز پودا روشنی میں خارج کرتا ہے (انگن ہاؤس، 1779)۔')} /></li>
      </ul>
      <p className="rounded-xl bg-slate-900/60 p-3 text-sm font-semibold text-teal-100"><T v={b('Conclusion: Green plants release oxygen in light; the rate depends on light intensity and CO₂ supply.', 'نتیجہ: سبز پودے روشنی میں آکسیجن خارج کرتے ہیں؛ شرح روشنی کی شدت اور CO₂ کی فراہمی پر منحصر ہے۔')} /></p>
    </>
  );
  return (
    <LabFrame id="ingenhousz" icon="💨" onBack={onBack} title={b('Ingenhousz: oxygen from Hydrilla', 'انگن ہاؤس: ہائیڈریلا سے آکسیجن')}
      aim={b('To show that green plants release oxygen in light and to study how light intensity and CO₂ affect the rate.', 'یہ دکھانا کہ سبز پودے روشنی میں آکسیجن خارج کرتے ہیں اور روشنی کی شدت و CO₂ کا شرح پر اثر دیکھنا۔')}
      principle={b('Photolysis of water in the light reactions releases O₂, which collects as bubbles. Counting bubbles per minute estimates the rate of photosynthesis. Light intensity falls with the inverse square of distance.', 'روشنی پر منحصر تعاملات میں پانی کے ٹوٹنے سے O₂ بنتی ہے جو بلبلوں کی صورت میں جمع ہوتی ہے۔ فی منٹ بلبلے گن کر ضیائی تالیف کی شرح کا اندازہ لگایا جاتا ہے۔ فاصلے کے ساتھ روشنی کی شدت الٹے مربع کے حساب سے گھٹتی ہے۔')}
      apparatus={[{ icon: '🌿', label: b('Hydrilla / Elodea sprig', 'ہائیڈریلا / ایلوڈیا کی ٹہنی') }, { icon: '🥛', label: b('Beaker of water', 'پانی کا بیکر') }, { icon: '🔻', label: b('Glass funnel', 'شیشے کا فنل') }, { icon: '🧪', label: b('Test tube', 'ٹیسٹ ٹیوب') }, { icon: '💡', label: b('Lamp on a metre rule', 'میٹر پیمانے پر لیمپ') }, { icon: '🧂', label: b('Sodium bicarbonate', 'سوڈیم بائی کاربونیٹ') }, { icon: '⏱︎', label: b('Stopwatch', 'اسٹاپ واچ') }, { icon: '🔥', label: b('Wooden splint', 'لکڑی کی تیلی') }]}
      steps={steps} practical={practical} observations={observations} result={result} finished={finished} viva={VIVA_ING} />
  );
}
