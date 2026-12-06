'use client';
import { useMemo, useState } from 'react';
import { T, useT } from '../../core/i18n';
import { b } from '../text';
import { LineChart, type Series } from '../ui/LineChart';
import { LIM_LEVELS, LIM_RELAX, LIM_RUN1, LIM_TOL, limAnswer, limCurve, limRate, type LimFixed, type LimVar } from './labscience';
import { LabFrame, Note, ObsTable, btn, type Step } from './shared';
import { VIVA_LIM } from './viva';

const VARS: { v: LimVar; icon: string; name: ReturnType<typeof b>; unit: string }[] = [
  { v: 'light', icon: '☀︎', name: b('Light intensity', 'روشنی کی شدت'), unit: '% full sun' },
  { v: 'co2', icon: '💨', name: b('CO₂ concentration', 'CO₂ کی مقدار'), unit: 'ppm' },
  { v: 'temp', icon: '🌡️', name: b('Temperature', 'درجۂ حرارت'), unit: '°C' },
  { v: 'water', icon: '💧', name: b('Soil water', 'مٹی کا پانی'), unit: '%' },
];
const FIX_NAME: Record<keyof LimFixed, ReturnType<typeof b>> = { light: b('Light', 'روشنی'), co2: b('CO₂', 'CO₂'), temp: b('Temperature', 'درجۂ حرارت'), water: b('Soil water', 'مٹی کا پانی') };
const FIX_UNIT: Record<keyof LimFixed, string> = { light: '% sun', co2: 'ppm', temp: '°C', water: '%' };
const DOM: Record<LimVar, [number, number]> = { light: [0, 100], co2: [100, 1500], temp: [5, 45], water: [0, 100] };

export function LimitingLab({ onBack }: { onBack: () => void }) {
  const t = useT();
  const [v, setV] = useState<LimVar | null>(null);
  const [run1, setRun1] = useState<Record<number, number>>({});
  const [run2, setRun2] = useState<Record<number, number>>({});
  const [phase2, setPhase2] = useState(false);
  const [marker, setMarker] = useState<number | null>(null);
  const [markOk, setMarkOk] = useState(false);
  const [markTries, setMarkTries] = useState(0);
  const [concl, setConcl] = useState<keyof LimFixed | null>(null);
  const [msg, setMsg] = useState<{ k: 'info' | 'warn' | 'good'; v: ReturnType<typeof b> }>({ k: 'info', v: b('Choose the factor you will vary. The others are held constant.', 'وہ عامل چنیں جسے آپ بدلیں گے۔ باقی مستقل رکھے جاتے ہیں۔') });
  const say = (k: 'info' | 'warn' | 'good', en: string, ur: string) => setMsg({ k, v: b(en, ur) });

  const levels = v ? LIM_LEVELS[v] : [];
  const relax = v ? LIM_RELAX[v] : null;
  const fixed2: LimFixed | null = relax ? { ...LIM_RUN1, [relax.key]: relax.to } : null;
  const n1 = Object.keys(run1).length, n2 = Object.keys(run2).length;
  const answer = useMemo(() => (v ? limAnswer(v, LIM_RUN1) : 0), [v]);
  const correctConcl = relax?.key ?? null;

  const choose = (x: LimVar) => { setV(x); setRun1({}); setRun2({}); setPhase2(false); setMarker(null); setMarkOk(false); setMarkTries(0); setConcl(null); say('info', 'Record a reading at every level (tap each level).', 'ہر سطح پر ریڈنگ لیں (ہر سطح پر ٹیپ کریں)۔'); };
  const record = (x: number) => {
    if (!v) return;
    if (!phase2) { setRun1((r) => ({ ...r, [x]: limRate(v, x, LIM_RUN1) })); } else if (fixed2) { setRun2((r) => ({ ...r, [x]: limRate(v, x, fixed2) })); }
  };
  const recordAll = () => levels.forEach(record);
  const checkMark = () => {
    if (!v || marker === null) return say('warn', 'Move the marker to where you think the factor stops limiting.', 'مارکر کو وہاں لے جائیں جہاں آپ کے خیال میں عامل محدود کرنا چھوڑ دیتا ہے۔');
    const ok = Math.abs(marker - answer) <= LIM_TOL[v];
    setMarkTries((n) => n + 1);
    if (ok) { setMarkOk(true); say('good', v === 'temp' ? `Yes — the optimum is about ${answer.toFixed(0)} °C; above it enzymes denature and the rate falls.` : `Correct! About ${answer.toFixed(0)} ${VARS.find((q) => q.v === v)!.unit}: beyond this point the curve levels off — another factor now limits.`, v === 'temp' ? `درست — موزوں درجۂ حرارت تقریباً ${answer.toFixed(0)} °C ہے؛ اس سے اوپر خامرے ناکارہ ہوتے ہیں اور شرح گرتی ہے۔` : `درست! تقریباً ${answer.toFixed(0)} ${VARS.find((q) => q.v === v)!.unit}: اس کے بعد منحنی ہموار ہو جاتا ہے — اب کوئی اور عامل محدود کر رہا ہے۔`); }
    else say('warn', v === 'temp' ? 'Look for the highest point of the curve.' : 'Look for where the rising curve first becomes flat (about 90 % of the maximum).', v === 'temp' ? 'منحنی کا بلند ترین نقطہ تلاش کریں۔' : 'دیکھیں منحنی پہلی بار کہاں ہموار ہوتا ہے (زیادہ سے زیادہ کا تقریباً 90٪)۔');
  };
  const steps: Step[] = [
    { text: b('Choose one factor to vary; all others are held constant.', 'ایک عامل منتخب کریں جسے بدلنا ہے؛ باقی سب مستقل رہیں گے۔'), done: v !== null },
    { text: b('Record the rate at every level of that factor (the graph plots itself).', 'اس عامل کی ہر سطح پر شرح ریکارڈ کریں (گراف خود بنتا ہے)۔'), done: v !== null && n1 === levels.length },
    { text: b('Move the marker to where the factor stops limiting and press Check.', 'مارکر کو وہاں لے جائیں جہاں عامل محدود کرنا چھوڑے اور جانچیں دبائیں۔'), done: markOk },
    { text: b('Run 2: raise a second factor, then record every level again.', 'دوسری رن: ایک اور عامل بڑھائیں، پھر ہر سطح دوبارہ ریکارڈ کریں۔'), done: phase2 && n2 === levels.length },
    { text: b('Conclude: which factor was limiting at the plateau of run 1?', 'نتیجہ اخذ کریں: پہلی رن کے ہموار حصے پر کون سا عامل محدود کر رہا تھا؟'), done: concl !== null && concl === correctConcl },
  ];
  const finished = steps.every((s) => s.done);

  const xs = (r: Record<number, number>) => levels.filter((x) => r[x] !== undefined).map((x) => ({ x, y: r[x] }));
  const chartFloor = Math.min(0, ...Object.values(run1), ...Object.values(run2)) - 1;
  const series: Series[] = [
    { id: 'r1', color: '#2dd4bf', pts: xs(run1), dots: true, label: b('Run 1', 'پہلی رن'), width: 2.4 },
    ...(phase2 ? [{ id: 'r2', color: '#fbbf24', pts: xs(run2), dots: true, label: b('Run 2 (second factor raised)', 'دوسری رن (دوسرا عامل بڑھایا)'), width: 2.4 } as Series] : []),
    ...(marker !== null ? [{ id: 'm', color: '#f472b6', pts: [{ x: marker, y: chartFloor }, { x: marker, y: 45 }], noLine: false, dash: '3 3', width: 1.4, label: b('your marker', 'آپ کا مارکر') } as Series] : []),
  ];
  const picked = (x: LimVar) => v === x;

  const practical = (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="factor">
        {VARS.map((o) => <button key={o.v} role="radio" aria-checked={picked(o.v)} className={`min-h-11 rounded-xl border px-2 py-2 text-sm ${picked(o.v) ? 'border-teal-300 bg-teal-400/20 text-teal-50' : 'border-white/15 bg-slate-800/60 text-slate-100 hover:bg-slate-700/70'}`} onClick={() => choose(o.v)}><span aria-hidden>{o.icon} </span><T v={o.name} /></button>)}
      </div>
      {v && (
        <>
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-2.5 text-xs text-slate-300">
            <div className="mb-1 font-semibold text-slate-100"><T v={b('Conditions held constant', 'مستقل رکھی گئی شرائط')} /> {phase2 && <span className="text-amber-200">({'run 2'})</span>}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1" dir="ltr">
              {(Object.keys(LIM_RUN1) as (keyof LimFixed)[]).filter((k) => k !== v).map((k) => {
                const val = phase2 && fixed2 ? fixed2[k] : LIM_RUN1[k];
                const changed = phase2 && relax?.key === k;
                return <span key={k} className={changed ? 'rounded bg-amber-400/20 px-1 text-amber-100' : ''}><T v={FIX_NAME[k]} />: <span className="font-mono">{val} {FIX_UNIT[k]}</span></span>;
              })}
            </div>
          </div>
          <div>
            <div className="mb-1 text-xs text-slate-300"><T v={b(`Tap a level to measure the net photosynthesis (µmol CO₂ m⁻² s⁻¹) — ${phase2 ? 'run 2' : 'run 1'}:`, `کسی سطح پر ٹیپ کر کے خالص ضیائی تالیف (µmol CO₂ m⁻² s⁻¹) ناپیں — ${phase2 ? 'دوسری رن' : 'پہلی رن'}:`)} /></div>
            <div className="flex flex-wrap gap-1.5">
              {levels.map((x) => {
                const has = (phase2 ? run2 : run1)[x] !== undefined;
                return <button key={x} dir="ltr" className={`min-h-11 min-w-12 rounded-lg border px-2 font-mono text-sm ${has ? 'border-emerald-300/60 bg-emerald-400/15 text-emerald-100' : 'border-white/20 bg-slate-800/70 text-slate-100 hover:bg-slate-700'}`} onClick={() => record(x)}>{has ? '✓ ' : ''}{x}</button>;
              })}
              <button className={btn()} onClick={recordAll}><T v={b('Record all', 'سب ریکارڈ کریں')} /></button>
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2">
            <LineChart series={series} xDomain={DOM[v]} yDomain={[Math.min(0, ...[...Object.values(run1), ...Object.values(run2)]) - 1, 45]} xLabel={b(`${VARS.find((q) => q.v === v)!.name.en} (${VARS.find((q) => q.v === v)!.unit})`, `${VARS.find((q) => q.v === v)!.name.ur} (${VARS.find((q) => q.v === v)!.unit})`)} yLabel={b('net rate (µmol CO₂ m⁻² s⁻¹)', 'خالص شرح (µmol CO₂ m⁻² s⁻¹)')} ariaLabel="limiting factors graph" />
          </div>
          {n1 === levels.length && !markOk && (
            <div className="rounded-xl border border-white/10 bg-slate-900/50 p-2.5">
              <label className="flex items-center justify-between text-sm text-slate-100"><span>📍 <T v={v === 'temp' ? b('Mark the optimum temperature', 'موزوں درجۂ حرارت پر نشان لگائیں') : b('Mark where the factor stops limiting', 'وہاں نشان لگائیں جہاں عامل محدود کرنا چھوڑتا ہے')} /></span><span dir="ltr" className="font-mono text-pink-300">{marker ?? '–'}</span></label>
              <input type="range" dir="ltr" className="lz-range" min={DOM[v][0]} max={DOM[v][1]} step={v === 'co2' ? 10 : 1} value={marker ?? DOM[v][0]} onChange={(e) => setMarker(Number(e.target.value))} aria-label="marker" />
              <button className={btn('primary')} onClick={checkMark}>✔︎ <T v={b('Check', 'جانچیں')} /></button> {markTries >= 3 && <span className="text-xs text-slate-400">≈ {answer.toFixed(0)}</span>}
            </div>
          )}
          {markOk && !phase2 && relax && (
            <button className={btn('warn')} onClick={() => { setPhase2(true); say('info', `Run 2: ${FIX_NAME[relax.key].en} is raised to ${relax.to} ${FIX_UNIT[relax.key]}. Record every level again and compare the plateau.`, `دوسری رن: ${FIX_NAME[relax.key].ur} کو ${relax.to} ${FIX_UNIT[relax.key]} تک بڑھایا گیا۔ ہر سطح دوبارہ ریکارڈ کریں اور ہموار حصے کا موازنہ کریں۔`); }}>🔁 <T v={b('Start run 2: raise a second factor', 'دوسری رن شروع کریں: دوسرا عامل بڑھائیں')} /></button>
          )}
          {phase2 && n2 === levels.length && relax && (
            <fieldset className="rounded-xl border border-white/10 bg-slate-900/50 p-2.5">
              <legend className="px-1 text-sm font-semibold text-slate-100"><T v={b('The run-1 plateau was set by a shortage of…', 'پہلی رن کا ہموار حصہ کس کی کمی سے طے ہوا؟')} /></legend>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {(Object.keys(FIX_NAME) as (keyof LimFixed)[]).filter((k) => k !== v).map((k) => (
                  <button key={k} className={`min-h-11 rounded-lg border px-2 text-sm ${concl === k ? (k === correctConcl ? 'border-emerald-300 bg-emerald-400/20' : 'border-rose-300 bg-rose-400/20') : 'border-white/15 bg-slate-800/70 hover:bg-slate-700'} text-slate-100`}
                    onClick={() => { setConcl(k); say(k === correctConcl ? 'good' : 'warn', k === correctConcl ? `Right: raising ${FIX_NAME[k].en} lifted the plateau, so it was the limiting factor there (Blackman).` : 'Not quite — the factor you raised in run 2 is the one that lifted the plateau.', k === correctConcl ? `درست: ${FIX_NAME[k].ur} بڑھانے سے ہموار حصہ اوپر اٹھا، یعنی وہاں وہی محدود کنندہ عامل تھا (بلیک مین)۔` : 'بالکل نہیں — دوسری رن میں جو عامل آپ نے بڑھایا اسی نے ہموار حصہ اوپر اٹھایا۔'); }}><T v={FIX_NAME[k]} /></button>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
      <Note kind={msg.k}><T v={msg.v} /></Note>
    </div>
  );

  const observations = v ? (
    <>
      <ObsTable head={[b(`${VARS.find((q) => q.v === v)!.name.en} (${VARS.find((q) => q.v === v)!.unit})`, `${VARS.find((q) => q.v === v)!.name.ur} (${VARS.find((q) => q.v === v)!.unit})`), b('Run 1 rate', 'پہلی رن کی شرح'), b('Run 2 rate', 'دوسری رن کی شرح')]}
        rows={levels.map((x) => [<span key="x" dir="ltr" className="font-mono">{x}</span>, <span key="a" dir="ltr" className="font-mono">{run1[x] !== undefined ? run1[x].toFixed(1) : '–'}</span>, <span key="b" dir="ltr" className="font-mono">{run2[x] !== undefined ? run2[x].toFixed(1) : '–'}</span>])} />
      <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2"><LineChart series={series.filter((s) => s.id !== 'm')} xDomain={DOM[v]} yDomain={[Math.min(0, ...Object.values(run1)) - 1, 45]} ariaLabel="observation graph" xLabel={VARS.find((q) => q.v === v)!.name} yLabel="µmol CO₂ m⁻² s⁻¹" /></div>
    </>
  ) : <Note><T v={b('Choose a factor in the Experiment tab first.', 'پہلے تجربے کے ٹیب میں عامل منتخب کریں۔')} /></Note>;

  const top1 = Math.max(0, ...Object.values(run1)), top2 = Math.max(0, ...Object.values(run2));
  const result = v && relax ? (
    <>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-slate-200">
        <li><T v={b(v === 'temp' ? `The rate rose with temperature up to an optimum near ${answer.toFixed(0)} °C, then fell as enzymes denatured.` : `The rate rose with ${VARS.find((q) => q.v === v)!.name.en.toLowerCase()} up to about ${answer.toFixed(0)} ${VARS.find((q) => q.v === v)!.unit}, then levelled off.`, v === 'temp' ? `شرح درجۂ حرارت کے ساتھ تقریباً ${answer.toFixed(0)} °C کی موزوں حد تک بڑھی، پھر خامرے ناکارہ ہونے سے گر گئی۔` : `شرح ${VARS.find((q) => q.v === v)!.name.ur} کے ساتھ تقریباً ${answer.toFixed(0)} ${VARS.find((q) => q.v === v)!.unit} تک بڑھی، پھر ہموار ہو گئی۔`)} /></li>
        <li><T v={b(`When ${FIX_NAME[relax.key].en} was raised, the maximum rate went from ${top1.toFixed(1)} to ${top2.toFixed(1)} µmol CO₂ m⁻² s⁻¹ — so ${FIX_NAME[relax.key].en} was the factor in shortest supply at the plateau.`, `جب ${FIX_NAME[relax.key].ur} بڑھائی گئی تو زیادہ سے زیادہ شرح ${top1.toFixed(1)} سے ${top2.toFixed(1)} µmol CO₂ m⁻² s⁻¹ ہو گئی — یعنی ہموار حصے پر ${FIX_NAME[relax.key].ur} ہی سب سے کم مقدار میں تھی۔`)} /></li>
      </ul>
      <p className="rounded-xl bg-slate-900/60 p-3 text-sm font-semibold text-teal-100"><T v={b("Conclusion (Blackman's law of limiting factors): when several factors affect a process, its rate is limited by the factor that is in shortest supply. Increasing a non-limiting factor does not raise the rate.", 'نتیجہ (بلیک مین کا قانونِ محدود کنندہ عوامل): جب کسی عمل پر کئی عوامل اثر انداز ہوں تو اس کی شرح اس عامل سے محدود ہوتی ہے جو سب سے کم مقدار میں ہو۔ غیر محدود کنندہ عامل بڑھانے سے شرح نہیں بڑھتی۔')} /></p>
    </>
  ) : null;

  return (
    <LabFrame id="limiting-factors" icon="⚖︎" onBack={onBack} title={b('Limiting factors (Blackman)', 'محدود کنندہ عوامل (بلیک مین)')}
      aim={b('To find how light, CO₂, temperature and water limit the rate of photosynthesis and to identify the limiting region of each curve.', 'یہ معلوم کرنا کہ روشنی، CO₂، درجۂ حرارت اور پانی ضیائی تالیف کی شرح کو کیسے محدود کرتے ہیں اور ہر منحنی کا محدود کنندہ حصہ پہچاننا۔')}
      principle={b("Blackman (1905): when a process depends on several factors, its rate is limited by the factor nearest its minimum. Changing a limiting factor changes the rate; changing a non-limiting factor does not. Here a gas-exchange meter measures net CO₂ uptake of a C3 leaf.", 'بلیک مین (1905): جب کوئی عمل کئی عوامل پر منحصر ہو تو اس کی شرح اس عامل سے محدود ہوتی ہے جو کم از کم کے قریب ہو۔ محدود کنندہ عامل بدلنے سے شرح بدلتی ہے؛ غیر محدود کنندہ بدلنے سے نہیں۔ یہاں گیس ایکسچینج میٹر C3 پتے کی خالص CO₂ جذب ناپتا ہے۔')}
      apparatus={[{ icon: '🍃', label: b('Leaf in a gas-exchange chamber', 'گیس ایکسچینج چیمبر میں پتا') }, { icon: '💡', label: b('Adjustable lamp', 'تبدیل ہونے والا لیمپ') }, { icon: '💨', label: b('CO₂ supply', 'CO₂ کی فراہمی') }, { icon: '🌡️', label: b('Thermostat / water bath', 'تھرموسٹیٹ / واٹر باتھ') }, { icon: '💧', label: b('Irrigation control', 'آبپاشی کا کنٹرول') }, { icon: '📟', label: b('CO₂ analyser', 'CO₂ اینالائزر') }]}
      steps={steps} practical={practical} observations={observations} result={result} finished={finished} viva={VIVA_LIM} />
  );
}
