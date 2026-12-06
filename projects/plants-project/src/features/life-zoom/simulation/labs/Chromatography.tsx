'use client';
import { useEffect, useRef, useState } from 'react';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { b } from '../text';
import { BASELINE_CM, FRONT_MOVED_CM, PIGMENTS, rf, roundRf } from './labscience';
import { Hot, LabFrame, Note, ObsTable, btn, type Step } from './shared';
import { VIVA_CHR } from './viva';

const NAMES = {
  carotene: b('Carotene', 'کیروٹین'), xanthophyll: b('Xanthophyll', 'زینتھوفل'), chla: b('Chlorophyll a', 'کلوروفل a'), chlb: b('Chlorophyll b', 'کلوروفل b'),
} as const;
const COLOURS = { carotene: b('orange-yellow', 'نارنجی زرد'), xanthophyll: b('yellow', 'زرد'), chla: b('blue-green', 'نیلا سبز'), chlb: b('yellow-green', 'زرد سبز') } as const;
const PAPER = 12; // cm
const Y0 = 218, PXCM = 16; // bottom of strip (y) and px per cm
const yOf = (cm: number) => Y0 - cm * PXCM;

export function Chromatography({ onBack }: { onBack: () => void }) {
  const t = useT();
  const reduced = useLZ((s) => s.reducedMotion);
  const [ground, setGround] = useState(0); // 0..5 pestle taps
  const [filtered, setFiltered] = useState(false);
  const [baseline, setBaseline] = useState<number | null>(null);
  const [blDraft, setBlDraft] = useState(2);
  const [apps, setApps] = useState(0);
  const [depth, setDepth] = useState(1.0);
  const [poured, setPoured] = useState(false);
  const [lost, setLost] = useState(false);
  const [hung, setHung] = useState(false);
  const [lid, setLid] = useState(false);
  const [moved, setMoved] = useState(0); // cm solvent front moved above baseline
  const [running, setRunning] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [frontMarked, setFrontMarked] = useState(false);
  const [measured, setMeasured] = useState<string[]>([]);
  const [rfIn, setRfIn] = useState<Record<string, string>>({});
  const [rfOk, setRfOk] = useState<Record<string, boolean>>({});
  const [tries, setTries] = useState(0);
  const [msg, setMsg] = useState<{ k: 'info' | 'warn' | 'good'; v: ReturnType<typeof b> }>({ k: 'info', v: b('Tap the mortar to grind the spinach leaves with acetone (5 taps).', 'ہاون پر ٹیپ کر کے پالک کے پتوں کو ایسیٹون کے ساتھ پیسیں (5 ٹیپ)۔') });
  const say = (k: 'info' | 'warn' | 'good', en: string, ur: string) => setMsg({ k, v: b(en, ur) });
  const raf = useRef(0);

  useEffect(() => {
    if (!running) return;
    const finish = () => { setRunning(false); say('good', 'The solvent front has moved 8.0 cm from the baseline. Remove the strip now and mark the front at once.', 'محلول کا محاذ بیس لائن سے 8.0 cm آگے پہنچ گیا۔ پٹی نکالیں اور فوراً محاذ پر نشان لگائیں۔'); };
    if (reduced) { setMoved(FRONT_MOVED_CM); finish(); return; }
    let last = performance.now();
    let position = moved;
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      position = Math.min(FRONT_MOVED_CM, position + dt * 1.2);
      setMoved(position);
      if (position >= FRONT_MOVED_CM) { finish(); return; }
      raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf.current);
  }, [running, reduced]); // eslint-disable-line react-hooks/exhaustive-deps

  const grind = () => { if (ground >= 5) return; const n = ground + 1; setGround(n); say('info', n < 5 ? `Grinding… ${n}/5` : 'Pigments are in the acetone. Now filter the extract.', n < 5 ? `پیسائی… ${n}/5` : 'رنگ دار مادے ایسیٹون میں آ گئے۔ اب محلول چھانیں۔'); };
  const filter = () => { if (ground < 5) return say('warn', 'Grind the leaves first.', 'پہلے پتے پیسیں۔'); setFiltered(true); say('good', 'Dark-green pigment extract ready. Draw the baseline with a pencil.', 'گہرا سبز رنگ دار عرق تیار۔ اب پنسل سے بیس لائن کھینچیں۔'); };
  const drawBase = () => {
    if (!filtered) return say('warn', 'Prepare the extract first.', 'پہلے عرق تیار کریں۔');
    if (blDraft < 1.5 || blDraft > 2.5) return say('warn', 'Draw the baseline about 2 cm from the bottom (1.5–2.5 cm) so the spot stays above the solvent.', 'بیس لائن نیچے سے تقریباً 2 cm پر کھینچیں (1.5 تا 2.5 cm) تاکہ دھبہ محلول سے اوپر رہے۔');
    setBaseline(blDraft); say('good', 'Baseline drawn in pencil (graphite does not dissolve). Now spot the extract with a capillary tube.', 'پنسل سے بیس لائن کھنچ گئی (گریفائٹ حل نہیں ہوتا)۔ اب کیپلری ٹیوب سے عرق کا دھبہ لگائیں۔');
  };
  const spot = () => { if (baseline === null) return say('warn', 'Draw the baseline first.', 'پہلے بیس لائن کھینچیں۔'); const n = apps + 1; setApps(n); say('info', n < 6 ? `Application ${n}: dry the spot, then repeat (at least 6 times for a dark, small spot).` : `Application ${n}: the spot is dark and compact. You can pour the solvent.`, n < 6 ? `بار ${n}: دھبہ خشک کریں پھر دہرائیں (گہرے چھوٹے دھبے کے لیے کم از کم 6 بار)۔` : `بار ${n}: دھبہ گہرا اور چھوٹا ہے۔ اب محلول ڈال سکتے ہیں۔`); };
  const pour = () => {
    if (apps < 6) return say('warn', 'Apply the extract at least 6 times first, drying between applications.', 'پہلے عرق کم از کم 6 بار لگائیں، ہر بار خشک کریں۔');
    if (depth >= (baseline ?? 2) - 0.2) { setLost(true); setPoured(true); return say('warn', `The solvent (${depth.toFixed(1)} cm) is as high as the spot — the pigments dissolve into the solvent and nothing separates! Pour it out and use less than ${(baseline! - 0.5).toFixed(1)} cm.`, `محلول (${depth.toFixed(1)} cm) دھبے کی اونچائی تک ہے — رنگ دار مادے محلول میں گھل گئے اور علیحدگی نہیں ہوگی! اسے انڈیل دیں اور ${(baseline! - 0.5).toFixed(1)} cm سے کم ڈالیں۔`); }
    setLost(false); setPoured(true); say('good', 'Solvent (petroleum ether : acetone 9 : 1) poured below the baseline. Hang the strip and close the jar.', 'محلول (پیٹرولیم ایتھر : ایسیٹون 9 : 1) بیس لائن سے نیچے ڈالا گیا۔ پٹی لٹکائیں اور جار بند کریں۔');
  };
  const reset4 = () => { setApps(0); setPoured(false); setLost(false); say('info', 'New strip: spot the extract again (6 applications).', 'نئی پٹی: عرق دوبارہ لگائیں (6 بار)۔'); };
  const hang = () => { if (!poured || lost) return say('warn', 'Pour the solvent correctly first.', 'پہلے محلول درست طریقے سے ڈالیں۔'); setHung(true); say('info', 'Strip hanging freely, not touching the glass. Close the lid so the jar fills with solvent vapour.', 'پٹی آزادانہ لٹک رہی ہے اور شیشے کو نہیں چھو رہی۔ ڈھکن بند کریں تاکہ جار محلول کی بھاپ سے بھر جائے۔'); };
  const close = () => { if (!hung) return say('warn', 'Hang the strip first.', 'پہلے پٹی لٹکائیں۔'); setLid(true); setRunning(true); say('info', 'Solvent rises by capillary action and carries the pigments at different speeds…', 'محلول مویانی عمل سے اوپر چڑھتا ہے اور رنگ دار مادوں کو مختلف رفتار سے لے جاتا ہے…'); };
  const remove = () => { if (!lid) return say('warn', 'Run the chromatogram first.', 'پہلے کرومیٹوگرام چلائیں۔'); if (moved < FRONT_MOVED_CM - 0.05) return say('warn', 'Wait until the solvent front has moved 8.0 cm from the baseline.', 'انتظار کریں جب تک محلول کا محاذ بیس لائن سے 8.0 cm آگے نہ پہنچ جائے۔'); setRemoved(true); setRunning(false); say('info', 'Strip removed. The solvent evaporates quickly — mark the front with a pencil immediately.', 'پٹی نکال لی گئی۔ محلول جلد اڑ جاتا ہے — فوراً پنسل سے محاذ پر نشان لگائیں۔'); };
  const markFront = () => { if (!removed) return say('warn', 'Remove the strip first.', 'پہلے پٹی نکالیں۔'); setFrontMarked(true); say('good', `Front marked: it moved ${FRONT_MOVED_CM.toFixed(1)} cm from the baseline. Now measure each pigment spot (tap a band).`, `محاذ پر نشان لگا: وہ بیس لائن سے ${FRONT_MOVED_CM.toFixed(1)} cm چلا۔ اب ہر رنگ دار پٹی ناپیں (پٹی پر ٹیپ کریں)۔`); };
  const measure = (id: string, dist: number) => { if (!frontMarked) return say('warn', 'Mark the solvent front first.', 'پہلے محلول کے محاذ پر نشان لگائیں۔'); setMeasured((m) => (m.includes(id) ? m : [...m, id])); say('info', `Distance from the baseline to the centre of the spot: ${dist.toFixed(1)} cm.`, `بیس لائن سے دھبے کے مرکز تک فاصلہ: ${dist.toFixed(1)} cm۔`); };
  const check = () => {
    const ok: Record<string, boolean> = {};
    PIGMENTS.forEach((p) => { const input = (rfIn[p.id] ?? '').trim().replace(',', '.'); const v = Number(input); ok[p.id] = input.length > 0 && Number.isFinite(v) && v >= 0 && v <= 1 && Math.abs(v - roundRf(rf(p.dist))) <= 0.02; });
    setRfOk(ok); setTries((n) => n + 1);
    const all = PIGMENTS.every((p) => ok[p.id]);
    say(all ? 'good' : 'warn', all ? 'All four Rf values are correct!' : 'Some values are off. Rf = distance moved by the pigment ÷ distance moved by the solvent front (8.0 cm).', all ? 'چاروں Rf قدریں درست ہیں!' : 'کچھ قدریں غلط ہیں۔ Rf = رنگ دار مادے کا طے کردہ فاصلہ ÷ محلول کے محاذ کا فاصلہ (8.0 cm)۔');
  };
  const reveal = () => { const o: Record<string, string> = {}; PIGMENTS.forEach((p) => (o[p.id] = roundRf(rf(p.dist)).toFixed(2))); setRfIn(o); setRfOk(Object.fromEntries(PIGMENTS.map((p) => [p.id, true]))); say('info', 'Values shown. Study how each was calculated, then continue with the viva.', 'قدریں ظاہر کر دی گئیں۔ دیکھیں کہ ہر ایک کیسے نکلی، پھر زبانی سوالات حل کریں۔'); };

  const allRf = PIGMENTS.every((p) => rfOk[p.id]);
  const steps: Step[] = [
    { text: b('Grind spinach leaves with acetone (and a pinch of sand) and filter the extract.', 'پالک کے پتوں کو ایسیٹون (اور چٹکی بھر ریت) کے ساتھ پیسیں اور عرق چھانیں۔'), done: filtered },
    { text: b('Draw a pencil baseline about 2 cm from the bottom of the paper strip.', 'کاغذ کی پٹی کے نیچے سے تقریباً 2 cm پر پنسل سے بیس لائن کھینچیں۔'), done: baseline !== null },
    { text: b('Spot the extract with a capillary tube at least 6 times, drying each time.', 'کیپلری ٹیوب سے عرق کم از کم 6 بار لگائیں، ہر بار خشک کریں۔'), done: apps >= 6 },
    { text: b('Pour the solvent so its level is BELOW the baseline.', 'محلول اس طرح ڈالیں کہ اس کی سطح بیس لائن سے نیچے رہے۔'), done: poured && !lost },
    { text: b('Hang the strip without touching the walls and close the jar.', 'پٹی کو دیواروں سے لگائے بغیر لٹکائیں اور جار بند کریں۔'), done: lid },
    { text: b('Let the solvent rise; remove the strip near the top and mark the solvent front at once.', 'محلول کو چڑھنے دیں؛ اوپر کے قریب پٹی نکالیں اور فوراً محاذ پر نشان لگائیں۔'), done: frontMarked },
    { text: b('Measure the distance moved by each pigment (tap each band).', 'ہر رنگ دار مادے کا طے کردہ فاصلہ ناپیں (ہر پٹی پر ٹیپ کریں)۔'), done: measured.length === 4 },
    { text: b('Calculate Rf for each pigment and check your answers.', 'ہر رنگ دار مادے کی Rf نکالیں اور اپنے جواب جانچیں۔'), done: allRf },
  ];
  const finished = steps.every((s) => s.done);

  const showPig = removed || moved > 0;
  const stripBottom = hung ? 0 : 6;
  const practical = (
    <div className="space-y-2">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,260px)_1fr]">
        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-1">
          <svg viewBox="0 0 260 250" className="w-full select-none" role="group" aria-label={t(b('Chromatography strip and jar', 'کرومیٹوگرافی کی پٹی اور جار'))}>
            {/* jar */}
            {hung && !removed && <g><rect x="62" y="20" width="136" height="205" rx="8" fill="rgba(226,232,240,.06)" stroke="#cbd5e1" strokeWidth="2" /><rect x="58" y="12" width="144" height="10" rx="3" fill={lid ? '#64748b' : 'transparent'} stroke="#94a3b8" strokeDasharray={lid ? undefined : '3 3'} /></g>}
            {poured && !removed && <rect x="63" y={Y0 - depth * PXCM} width="134" height={depth * PXCM + 6} fill={lost ? 'rgba(34,197,94,.45)' : 'rgba(250,204,21,.16)'} />}
            {/* strip */}
            <g transform={`translate(0,${removed ? 0 : stripBottom})`}>
              <rect x="105" y={yOf(PAPER)} width="50" height={PAPER * PXCM} fill="#f8fafc" stroke="#94a3b8" />
              {/* wetting */}
              {(running || moved > 0) && !removed && <rect x="106" y={yOf((baseline ?? 2) + moved)} width="48" height={(baseline ?? 2) * 0 + (moved + (baseline ?? 2)) * PXCM} fill="rgba(250,204,21,.18)" />}
              {removed && frontMarked && <line x1="105" x2="155" y1={yOf((baseline ?? 2) + moved)} y2={yOf((baseline ?? 2) + moved)} stroke="#334155" strokeWidth="1.5" />}
              {baseline !== null && <line x1="105" x2="155" y1={yOf(baseline)} y2={yOf(baseline)} stroke="#334155" strokeWidth="1.2" />}
              {filtered && baseline === null && <line x1="105" x2="155" y1={yOf(blDraft)} y2={yOf(blDraft)} stroke="#64748b" strokeDasharray="3 3" />}
              {baseline !== null && !showPig && !lost && apps > 0 && <ellipse cx="130" cy={yOf(baseline)} rx={4 + Math.max(0, 3 - apps * 0.4)} ry={2.6} fill="#15803d" opacity={Math.min(1, 0.2 + apps * 0.14)} />}
              {showPig && !lost && PIGMENTS.map((p) => {
                const d = Math.min(p.dist, moved * (p.dist / FRONT_MOVED_CM));
                const done = measured.includes(p.id);
                return (
                  <Hot key={p.id} label={t(NAMES[p.id])} disabled={!frontMarked} onAct={() => measure(p.id, p.dist)}>
                    <ellipse cx="130" cy={yOf((baseline ?? 2) + d)} rx={d > 0.3 ? 17 : 6} ry={d > 0.3 ? 4.6 : 2.6} fill={p.color} opacity={removed ? 0.92 : 0.8} stroke={done ? '#fff' : 'none'} strokeWidth="1.4" className={frontMarked && !done ? 'lz-pulse' : ''} />
                  </Hot>
                );
              })}
            </g>
            {lost && poured && <text x="130" y="238" fontSize="10" textAnchor="middle" fill="#fbbf24">pigments dissolved!</text>}
            {/* ruler */}
            <g>{Array.from({ length: 13 }, (_, k) => <g key={k}><line x1="236" x2={k % 5 === 0 ? 226 : 230} y1={yOf(k)} y2={yOf(k)} stroke="#64748b" /><text x="240" y={yOf(k) + 3} fontSize="8" fill="#94a3b8">{k}</text></g>)}<text x="228" y="14" fontSize="8" textAnchor="end" fill="#64748b">cm</text></g>
          </svg>
        </div>
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button className={btn(ground < 5 ? 'primary' : 'ghost')} onClick={grind}>🥣 <T v={b('Grind', 'پیسیں')} /> {ground}/5</button>
            <button className={btn()} onClick={filter} disabled={filtered}>🧪 <T v={b('Filter extract', 'عرق چھانیں')} /></button>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-2.5">
            <label className="flex items-center justify-between text-xs text-slate-300"><span>✏︎ <T v={b('Baseline height from the bottom', 'نیچے سے بیس لائن کی اونچائی')} /></span><span dir="ltr" className="font-mono text-teal-200">{blDraft.toFixed(1)} cm</span></label>
            <input type="range" dir="ltr" className="lz-range" min={0.5} max={4} step={0.1} value={blDraft} onChange={(e) => setBlDraft(Number(e.target.value))} disabled={baseline !== null} aria-label={t(b('Baseline height', 'بیس لائن کی اونچائی'))} />
            <button className={btn()} onClick={drawBase} disabled={baseline !== null}><T v={b('Draw baseline (pencil)', 'بیس لائن کھینچیں (پنسل)')} /></button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className={btn()} onClick={spot} disabled={poured}>💧 <T v={b('Apply & dry', 'لگائیں اور خشک کریں')} /> ({apps})</button>
            <button className={btn('warn')} onClick={reset4} disabled={!lost}>♻ <T v={b('New strip', 'نئی پٹی')} /></button>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-2.5">
            <label className="flex items-center justify-between text-xs text-slate-300"><span>🧴 <T v={b('Solvent depth (pet. ether : acetone 9 : 1)', 'محلول کی گہرائی (پیٹرولیم ایتھر : ایسیٹون 9 : 1)')} /></span><span dir="ltr" className="font-mono text-teal-200">{depth.toFixed(1)} cm</span></label>
            <input type="range" dir="ltr" className="lz-range" min={0.3} max={3.5} step={0.1} value={depth} onChange={(e) => setDepth(Number(e.target.value))} disabled={poured} aria-label={t(b('Solvent depth', 'محلول کی گہرائی'))} />
            <button className={btn()} onClick={pour} disabled={poured}><T v={b('Pour solvent', 'محلول ڈالیں')} /></button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button className={btn()} onClick={hang} disabled={hung}>📎 <T v={b('Hang strip', 'پٹی لٹکائیں')} /></button>
            <button className={btn('primary')} onClick={close} disabled={lid}>🔒 <T v={b('Close jar & run', 'جار بند کریں اور چلائیں')} /></button>
            <button className={btn()} onClick={remove} disabled={removed}>🧷 <T v={b('Remove strip', 'پٹی نکالیں')} /></button>
            <button className={btn()} onClick={markFront} disabled={frontMarked}>✏︎ <T v={b('Mark solvent front', 'محلول کا محاذ نشان زد کریں')} /></button>
          </div>
        </div>
      </div>
      <Note kind={msg.k}><T v={msg.v} /></Note>
      {frontMarked && measured.length === 4 && (
        <div className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
          <div className="mb-2 text-sm font-semibold text-teal-100"><T v={b('Calculate Rf = pigment distance ÷ solvent-front distance', 'Rf نکالیں = رنگ دار مادے کا فاصلہ ÷ محلول کے محاذ کا فاصلہ')} /> <span dir="ltr" className="font-mono text-slate-300">(front = {FRONT_MOVED_CM.toFixed(1)} cm)</span></div>
          <div className="grid gap-2 sm:grid-cols-2">
            {PIGMENTS.map((p) => (
              <label key={p.id} className="flex items-center gap-2 rounded-lg bg-slate-800/60 p-2 text-sm text-slate-100">
                <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.color }} /><span className="min-w-0 flex-1"><T v={NAMES[p.id]} /> <span dir="ltr" className="font-mono text-xs text-slate-400">{p.dist.toFixed(1)} cm</span></span>
                <input inputMode="decimal" dir="ltr" className={`h-11 w-20 rounded-lg border bg-slate-900 px-2 text-center font-mono ${rfOk[p.id] === true ? 'border-emerald-400' : rfOk[p.id] === false ? 'border-rose-400' : 'border-white/20'}`} value={rfIn[p.id] ?? ''} placeholder="0.00" aria-label={`Rf ${t(NAMES[p.id])}`}
                  onChange={(e) => { setRfIn({ ...rfIn, [p.id]: e.target.value }); setRfOk((previous) => { const next = { ...previous }; delete next[p.id]; return next; }); }} onKeyDown={(e) => e.stopPropagation()} />
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2"><button className={btn('primary')} onClick={check}>✔︎ <T v={b('Check', 'جانچیں')} /></button>{tries >= 2 && !allRf && <button className={btn()} onClick={reveal}><T v={b('Show answers', 'جوابات دکھائیں')} /></button>}</div>
        </div>
      )}
    </div>
  );

  const observations = (
    <>
      <ObsTable head={[b('Pigment', 'رنگ دار مادہ'), b('Colour', 'رنگ'), b('Distance moved (cm)', 'طے کردہ فاصلہ (cm)'), b('Rf', 'Rf')]}
        rows={PIGMENTS.map((p) => [<span key="n" className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: p.color }} /><T v={NAMES[p.id]} /></span>, <T key="c" v={COLOURS[p.id]} />, <span key="d" dir="ltr" className="font-mono">{measured.includes(p.id) ? p.dist.toFixed(1) : '–'}</span>, <span key="r" dir="ltr" className="font-mono text-teal-200">{rfOk[p.id] ? roundRf(rf(p.dist)).toFixed(2) : '–'}</span>])} />
      <p className="text-xs text-slate-300" dir="ltr">Solvent front: {frontMarked ? `${FRONT_MOVED_CM.toFixed(1)} cm` : '–'} · Baseline: {baseline !== null ? `${baseline.toFixed(1)} cm` : '–'} · Rf = d(pigment) / d(front)</p>
      <p className="text-xs text-slate-400"><T v={b('Typical values with petroleum ether : acetone; they vary a little with solvent and paper.', 'پیٹرولیم ایتھر : ایسیٹون کے ساتھ عام قدریں؛ محلول اور کاغذ کے ساتھ تھوڑی بدلتی ہیں۔')} /></p>
    </>
  );
  const result = (
    <>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-slate-200">
        <li><T v={b('Four bands separated: carotene (orange-yellow, top), xanthophyll (yellow), chlorophyll a (blue-green) and chlorophyll b (yellow-green, lowest).', 'چار پٹیاں الگ ہوئیں: کیروٹین (نارنجی زرد، سب سے اوپر)، زینتھوفل (زرد)، کلوروفل a (نیلا سبز) اور کلوروفل b (زرد سبز، سب سے نیچے)۔')} /></li>
        <li><T v={b('Rf order: carotene > xanthophyll > chlorophyll a > chlorophyll b. Carotene is non-polar and dissolves best in the solvent; chlorophyll b is more polar (–CHO group) and sticks most to the paper.', 'Rf کی ترتیب: کیروٹین > زینتھوفل > کلوروفل a > کلوروفل b۔ کیروٹین غیر قطبی ہے اور محلول میں سب سے بہتر گھلتی ہے؛ کلوروفل b زیادہ قطبی ہے (–CHO گروہ) اور کاغذ سے سب سے زیادہ چپکتی ہے۔')} /></li>
      </ul>
      <div className="rounded-xl bg-slate-900/60 p-3 text-sm text-teal-100" dir="ltr"><div className="font-mono">{PIGMENTS.map((p) => `${p.id === 'chla' ? 'Chl a' : p.id === 'chlb' ? 'Chl b' : p.id[0].toUpperCase() + p.id.slice(1)}: ${p.dist.toFixed(1)}/${FRONT_MOVED_CM.toFixed(1)} = ${roundRf(rf(p.dist)).toFixed(2)}`).join('   ·   ')}</div></div>
      <p className="rounded-xl bg-slate-900/60 p-3 text-sm font-semibold text-teal-100"><T v={b('Conclusion: Leaves contain several pigments — chlorophylls a and b and the accessory pigments carotene and xanthophyll — which separate by paper chromatography.', 'نتیجہ: پتوں میں کئی رنگ دار مادے ہوتے ہیں — کلوروفل a اور b اور معاون رنگ دار مادے کیروٹین اور زینتھوفل — جنہیں کاغذی کرومیٹوگرافی الگ کر دیتی ہے۔')} /></p>
      <p className="text-xs text-slate-400"><T v={b(`Baseline height used: ${(baseline ?? BASELINE_CM).toFixed(1)} cm. Precautions: pencil only; solvent below the spot; closed jar; mark the front at once; handle the volatile solvent in a ventilated place.`, `بیس لائن کی اونچائی: ${(baseline ?? BASELINE_CM).toFixed(1)} cm۔ احتیاطیں: صرف پنسل؛ محلول دھبے سے نیچے؛ جار بند؛ محاذ فوراً نشان زد کریں؛ اڑنے والا محلول ہوادار جگہ پر استعمال کریں۔`)} /></p>
    </>
  );
  return (
    <LabFrame id="chromatography" icon="🧫" onBack={onBack} title={b('Paper chromatography of leaf pigments', 'پتے کے رنگ دار مادوں کی کاغذی کرومیٹوگرافی')}
      aim={b('To separate the photosynthetic pigments of a leaf and calculate their Rf values.', 'پتے کے ضیائی تالیفی رنگ دار مادوں کو الگ کرنا اور ان کی Rf قدریں نکالنا۔')}
      principle={b('Pigments are carried up the paper by the moving solvent. They differ in solubility in the solvent and attraction to the paper, so they travel at different speeds. Rf = distance moved by pigment ÷ distance moved by solvent front.', 'چلتا ہوا محلول رنگ دار مادوں کو کاغذ پر اوپر لے جاتا ہے۔ ان کی محلول میں حل پذیری اور کاغذ سے کشش مختلف ہوتی ہے، اس لیے وہ مختلف رفتار سے چلتے ہیں۔ Rf = رنگ دار مادے کا فاصلہ ÷ محلول کے محاذ کا فاصلہ۔')}
      apparatus={[{ icon: '🥬', label: b('Spinach leaves', 'پالک کے پتے') }, { icon: '🥣', label: b('Mortar, pestle, sand', 'ہاون دستہ، ریت') }, { icon: '🧴', label: b('Acetone; petroleum ether', 'ایسیٹون؛ پیٹرولیم ایتھر') }, { icon: '📄', label: b('Chromatography paper strip', 'کرومیٹوگرافی کاغذ کی پٹی') }, { icon: '✏︎', label: b('Pencil and ruler', 'پنسل اور پیمانہ') }, { icon: '🧪', label: b('Stoppered jar / chamber', 'ڈھکن والا جار / چیمبر') }, { icon: '🧵', label: b('Capillary tube', 'کیپلری ٹیوب') }]}
      steps={steps} practical={practical} observations={observations} result={result} finished={finished} viva={VIVA_CHR} />
  );
}
