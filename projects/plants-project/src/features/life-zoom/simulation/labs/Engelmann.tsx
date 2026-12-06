'use client';
import { useMemo, useState } from 'react';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { spectral } from '../model';
import { b } from '../text';
import { LineChart } from '../ui/LineChart';
import { ENG_BANDS, ENG_TOTAL, engPositions, mulberry32, nmToRgb } from './labscience';
import { Hot, LabFrame, Note, ObsTable, btn, useSvgPoint, type Step } from './shared';
import { VIVA_ENG } from './viva';
import { useRef } from 'react';

const SX0 = 30, SX1 = 350, FY = 100; // spectrum spans x 30…350 for 400…700 nm
const xOfNm = (nm: number) => SX0 + ((nm - 400) / 300) * (SX1 - SX0);
const BAND_LABEL: Record<string, ReturnType<typeof b>> = { violet: b('Violet', 'بنفشی'), blue: b('Blue', 'نیلا'), green: b('Green', 'سبز'), yellow: b('Yellow–orange', 'زرد–نارنجی'), red: b('Red', 'سرخ') };

export function Engelmann({ onBack }: { onBack: () => void }) {
  const t = useT();
  const reduced = useLZ((s) => s.reducedMotion);
  const svg = useRef<SVGSVGElement>(null);
  const pt = useSvgPoint(svg);
  const [filament, setFilament] = useState(false);
  const [drag, setDrag] = useState(false);
  const [fpos, setFpos] = useState({ x: 190, y: 36 });
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const didDrag = useRef(false);
  const [bacteria, setBacteria] = useState(false);
  const [cover, setCover] = useState(false);
  const [lamp, setLampRaw] = useState(false);
  const [lampUsed, setLampUsed] = useState(false);
  const setLamp = (v: boolean) => { setLampRaw(v); if (v) setLampUsed(true); };
  const [waited, setWaited] = useState(false);
  const [counted, setCounted] = useState<string[]>([]);
  const [off, setOff] = useState(false);
  const [msg, setMsg] = useState<{ k: 'info' | 'warn' | 'good'; v: ReturnType<typeof b> }>({ k: 'info', v: b('Drag the Spirogyra filament onto the slide (or tap it).', 'اسپائروگائرا کا دھاگہ سلائیڈ پر گھسیٹیں (یا ٹیپ کریں)۔') });
  const say = (k: 'info' | 'warn' | 'good', en: string, ur: string) => setMsg({ k, v: b(en, ur) });

  const pos = useMemo(() => engPositions(), []);
  const scatter = useMemo(() => { const r = mulberry32(77); return pos.map(() => ({ x: SX0 + 6 + r() * (SX1 - SX0 - 12), y: FY - 30 + r() * 60 })); }, [pos]);
  const cluster = useMemo(() => pos.map((p, k) => (p.bg ? scatter[k] : { x: xOfNm(p.nm), y: FY + p.dy * 7 })), [pos, scatter]);
  const gathered = waited && lamp;
  const counts = useMemo(() => Object.fromEntries(ENG_BANDS.map((bd) => [bd.id, pos.filter((p) => !p.bg && p.nm >= bd.from && p.nm < bd.to).length])), [pos]);

  const steps: Step[] = [
    { text: b('Place the Spirogyra filament on the glass slide.', 'اسپائروگائرا کا دھاگہ شیشے کی سلائیڈ پر رکھیں۔'), done: filament },
    { text: b('Add a drop of water containing motile aerobic bacteria, then lower a cover slip.', 'حرکت کرنے والے ہوائی بیکٹیریا والے پانی کا قطرہ ڈالیں، پھر کور سلپ رکھیں۔'), done: bacteria && cover },
    { text: b('Switch on the lamp: the prism spreads the light into a spectrum across the filament.', 'لیمپ جلائیں: منشور روشنی کو اسپیکٹرم میں پھیلا کر دھاگے پر ڈالتا ہے۔'), done: lampUsed },
    { text: b('Wait about 10 minutes (tap the clock) and watch the bacteria.', 'تقریباً 10 منٹ انتظار کریں (گھڑی پر ٹیپ کریں) اور بیکٹیریا دیکھیں۔'), done: waited },
    { text: b('Count the bacteria in each colour band (tap each band).', 'ہر رنگ کی پٹی میں بیکٹیریا گنیں (ہر پٹی پر ٹیپ کریں)۔'), done: counted.length === ENG_BANDS.length },
    { text: b('Switch the lamp off and watch what happens.', 'لیمپ بند کریں اور دیکھیں کیا ہوتا ہے۔'), done: off },
  ];
  const finished = steps.every((s) => s.done);

  const tr = reduced ? 'none' : 'transform 2.8s cubic-bezier(.2,.7,.2,1)';
  const placeFilament = () => { setFilament(true); say('good', 'Filament in place. Now add bacteria and the cover slip.', 'دھاگہ اپنی جگہ پر ہے۔ اب بیکٹیریا اور کور سلپ لگائیں۔'); };
  const hist = useMemo(() => {
    const bins = Array.from({ length: 30 }, (_, k) => ({ x: 405 + k * 10, y: 0 }));
    pos.forEach((p) => { if (!p.bg) { const k = Math.min(29, Math.max(0, Math.floor((p.nm - 400) / 10))); bins[k].y += 1; } });
    return bins;
  }, [pos]);
  const maxBin = Math.max(...hist.map((h) => h.y));
  const action = useMemo(() => Array.from({ length: 61 }, (_, k) => { const nm = 400 + k * 5; return { x: nm, y: spectral(nm) * (maxBin / 0.88) * 0.9 }; }), [maxBin]);

  const practical = (
    <div className="space-y-2">
      <div className="rounded-xl border border-white/10 bg-slate-950/70 p-1">
        <svg ref={svg} viewBox="0 -16 380 226" className="mx-auto max-h-[44vh] w-full touch-none select-none" role="group" aria-label={t(b('Engelmann microscope field', 'اینگل مین خوردبین کا میدان'))}
          onPointerMove={(e) => { if (!drag) return; if (dragStart.current && Math.hypot(e.clientX - dragStart.current.x, e.clientY - dragStart.current.y) > 5) didDrag.current = true; setFpos(pt(e)); }}
          onPointerUp={(e) => { if (!drag) return; setDrag(false); dragStart.current = null; if (!didDrag.current) return; const drop = pt(e); if (drop.x >= SX0 && drop.x <= SX1 && drop.y >= 48 && drop.y <= 152) placeFilament(); else setFpos({ x: 190, y: 36 }); }}
          onPointerCancel={() => { didDrag.current = true; dragStart.current = null; setDrag(false); setFpos({ x: 190, y: 36 }); }}>
          <defs>
            <linearGradient id="lzSpec" x1="0" x2="1" y1="0" y2="0">{Array.from({ length: 13 }, (_, k) => <stop key={k} offset={`${(k / 12) * 100}%`} stopColor={nmToRgb(400 + (k / 12) * 300)} />)}</linearGradient>
            <clipPath id="lzField"><rect x={SX0} y="48" width={SX1 - SX0} height="104" rx="8" /></clipPath>
          </defs>
          <rect x="14" y="40" width="352" height="120" rx="10" fill="#0b1220" stroke="#475569" strokeWidth="2" />
          <g clipPath="url(#lzField)">
            <rect x={SX0} y="48" width={SX1 - SX0} height="104" fill="#082f49" />
            <rect x={SX0} y="48" width={SX1 - SX0} height="104" fill="url(#lzSpec)" opacity={lamp ? 0.55 : 0} style={{ transition: reduced ? 'none' : 'opacity .8s' }} />
          </g>
          {/* filament */}
          {filament ? (
            <g>{Array.from({ length: 32 }, (_, k) => <rect key={k} x={SX0 + 2 + k * 10} y={FY - 9} width="9.2" height="18" fill="rgba(163,230,53,.18)" stroke="rgba(190,242,100,.6)" strokeWidth=".7" />)}
              <path d={`M${SX0 + 4} ${FY - 6} ` + Array.from({ length: 64 }, (_, k) => `L${SX0 + 4 + k * 5} ${FY + (k % 2 ? 6 : -6)}`).join(' ')} fill="none" stroke="#22c55e" strokeWidth="2.2" strokeLinejoin="round" /></g>
          ) : (
            <g transform={`translate(${fpos.x - 70},${fpos.y - 8})`} style={{ cursor: 'grab' }} role="button" tabIndex={0} aria-label={t(b('Spirogyra filament', 'اسپائروگائرا کا دھاگہ'))}
              onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); dragStart.current = { x: e.clientX, y: e.clientY }; didDrag.current = false; setDrag(true); }} onClick={() => !didDrag.current && placeFilament()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); placeFilament(); } }}>
              <rect x="0" y="0" width="140" height="16" rx="4" fill="rgba(163,230,53,.25)" stroke="#a3e635" /><path d={'M2 8 ' + Array.from({ length: 28 }, (_, k) => `L${2 + k * 5} ${k % 2 ? 13 : 3}`).join(' ')} fill="none" stroke="#22c55e" strokeWidth="2" />
              <text x="70" y="30" fontSize="9" textAnchor="middle" fill="#cbd5e1">Spirogyra</text>
            </g>
          )}
          {/* bacteria */}
          {bacteria && filament && pos.map((_, k) => {
            const from = scatter[k], to = cluster[k], p = gathered ? to : from;
            return <g key={k} style={{ transform: `translate(${p.x}px,${p.y}px)`, transition: tr }}><circle r="1.7" fill="#fde68a" /></g>;
          })}
          {/* band hit areas + counts */}
          {filament && ENG_BANDS.map((bd) => {
            const done = counted.includes(bd.id);
            return (
              <Hot key={bd.id} label={`${t(BAND_LABEL[bd.id])}`} disabled={!gathered} onAct={() => { if (!gathered) return; setCounted((c) => (c.includes(bd.id) ? c : [...c, bd.id])); say('info', `${BAND_LABEL[bd.id].en} band: ${counts[bd.id]} bacteria.`, `${BAND_LABEL[bd.id].ur} پٹی: ${counts[bd.id]} بیکٹیریا۔`); }}>
                <rect x={xOfNm(bd.from)} y="50" width={xOfNm(bd.to) - xOfNm(bd.from)} height="100" fill={done ? 'rgba(255,255,255,.07)' : 'transparent'} stroke={waited && !done ? '#fbbf24' : done ? '#94a3b8' : 'transparent'} strokeDasharray="3 3" className={waited && !done ? 'lz-pulse' : ''} />
                {done && <text x={(xOfNm(bd.from) + xOfNm(bd.to)) / 2} y="146" fontSize="11" fontWeight="700" textAnchor="middle" fill="#fff">{counts[bd.id]}</text>}
              </Hot>
            );
          })}
          {/* wavelength axis */}
          {[400, 450, 500, 550, 600, 650, 700].map((nm) => <g key={nm}><line x1={xOfNm(nm)} x2={xOfNm(nm)} y1="160" y2="165" stroke="#64748b" /><text x={xOfNm(nm)} y="177" fontSize="9" textAnchor="middle" fill="#94a3b8">{nm}</text></g>)}
          <text x="190" y="193" fontSize="9" textAnchor="middle" fill="#64748b">wavelength (nm)</text>
          {/* cover slip */}
          {cover && <rect x="22" y="44" width="336" height="112" rx="6" fill="rgba(226,232,240,.06)" stroke="rgba(226,232,240,.35)" pointerEvents="none" />}
          {/* tools */}
          <Hot label={t(b('Add bacteria', 'بیکٹیریا ڈالیں'))} onAct={() => { if (!filament) return say('warn', 'Place the filament first.', 'پہلے دھاگہ رکھیں۔'); setBacteria(true); say('info', 'Bacteria added — they swim randomly. Now lower the cover slip.', 'بیکٹیریا شامل — وہ بے ترتیب تیر رہے ہیں۔ اب کور سلپ لگائیں۔'); }} disabled={bacteria}>
            <g transform="translate(18,2)"><rect x="0" y="0" width="14" height="22" rx="3" fill="#94a3b8" /><path d="M7 22 l0 8" stroke="#94a3b8" strokeWidth="2" /><text x="7" y="-4" fontSize="8" textAnchor="middle" fill="#cbd5e1">bacteria</text></g>
          </Hot>
          <Hot label={t(b('Cover slip', 'کور سلپ'))} onAct={() => { if (!bacteria) return say('warn', 'Add the bacteria first.', 'پہلے بیکٹیریا ڈالیں۔'); setCover(true); say('info', 'Cover slip on. Switch on the lamp (tap it).', 'کور سلپ لگ گئی۔ لیمپ جلائیں (اس پر ٹیپ کریں)۔'); }} disabled={cover}>
            <g transform="translate(70,4)"><rect x="0" y="0" width="30" height="14" rx="2" fill="rgba(226,232,240,.4)" stroke="#e2e8f0" /><text x="15" y="-4" fontSize="8" textAnchor="middle" fill="#cbd5e1">cover slip</text></g>
          </Hot>
          <Hot label={t(b('Lamp and prism', 'لیمپ اور منشور'))} onAct={() => { if (!cover) return say('warn', 'Finish preparing the slide first (steps 1–2).', 'پہلے سلائیڈ تیار کریں (مرحلہ 1 اور 2)۔'); setLamp(!lamp); if (!lamp) say('info', 'The prism splits white light into a spectrum falling along the filament. Now wait ~10 minutes.', 'منشور سفید روشنی کو اسپیکٹرم میں توڑ کر دھاگے پر ڈالتا ہے۔ اب تقریباً 10 منٹ انتظار کریں۔'); else { setOff(waited); if (waited) say('good', 'Light off: bacteria scatter — no O₂ is being produced.', 'روشنی بند: بیکٹیریا بکھر گئے — اب O₂ نہیں بن رہی۔'); } }}>
            <g transform="translate(300,2)"><circle cx="14" cy="14" r="11" fill={lamp ? '#fde047' : '#64748b'} /><path d="M32 6 L46 22 L28 28 Z" fill="rgba(226,232,240,.35)" stroke="#e2e8f0" /><text x="26" y="-4" fontSize="8" textAnchor="middle" fill="#cbd5e1">lamp + prism</text></g>
          </Hot>
          <Hot label={t(b('Wait 10 minutes', '10 منٹ انتظار کریں'))} disabled={!lamp || waited} onAct={() => { if (!lamp) return say('warn', 'Switch the lamp on first.', 'پہلے لیمپ جلائیں۔'); setWaited(true); say('good', '10 minutes later: the bacteria are crowded at the red and blue-violet ends, few at green.', '10 منٹ بعد: بیکٹیریا سرخ اور نیلے بنفشی سروں پر جمع ہیں، سبز پر کم۔'); }}>
            <g transform="translate(150,2)"><circle cx="14" cy="14" r="12" fill="#0f172a" stroke={lamp && !waited ? '#fbbf24' : '#94a3b8'} className={lamp && !waited ? 'lz-pulse' : ''} /><path d="M14 14 L14 7 M14 14 L19 16" stroke="#e2e8f0" strokeWidth="1.5" /><text x="14" y="-4" fontSize="8" textAnchor="middle" fill="#cbd5e1">10 min</text></g>
          </Hot>
        </svg>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className={btn()} disabled={bacteria} onClick={() => (filament ? (setBacteria(true), say('info', 'Bacteria added — they swim randomly. Now lower the cover slip.', 'بیکٹیریا شامل — وہ بے ترتیب تیر رہے ہیں۔ اب کور سلپ لگائیں۔')) : say('warn', 'Place the filament first.', 'پہلے دھاگہ رکھیں۔'))}>🦠 <T v={b('Add bacteria', 'بیکٹیریا ڈالیں')} /></button>
        <button className={btn()} disabled={cover} onClick={() => (bacteria ? (setCover(true), say('info', 'Cover slip on. Switch on the lamp.', 'کور سلپ لگ گئی۔ لیمپ جلائیں۔')) : say('warn', 'Add the bacteria first.', 'پہلے بیکٹیریا ڈالیں۔'))}>🔲 <T v={b('Cover slip', 'کور سلپ')} /></button>
        <button className={btn(lamp ? 'warn' : 'primary')} onClick={() => { if (!cover) return say('warn', 'Finish preparing the slide first.', 'پہلے سلائیڈ تیار کریں۔'); if (!lamp) { setLamp(true); say('info', 'Spectrum on the filament. Now wait ~10 minutes.', 'اسپیکٹرم دھاگے پر ہے۔ اب تقریباً 10 منٹ انتظار کریں۔'); } else { setLamp(false); if (waited) { setOff(true); say('good', 'Light off: bacteria scatter — no O₂ is being produced.', 'روشنی بند: بیکٹیریا بکھر گئے — اب O₂ نہیں بن رہی۔'); } } }}>💡 <T v={lamp ? b('Lamp off', 'لیمپ بند') : b('Lamp on', 'لیمپ چالو')} /></button>
        <button className={btn('primary')} disabled={!lamp || waited} onClick={() => { setWaited(true); say('good', '10 minutes later: the bacteria are crowded at the red and blue-violet ends, few at green.', '10 منٹ بعد: بیکٹیریا سرخ اور نیلے بنفشی سروں پر جمع ہیں، سبز پر کم۔'); }}>⏳ <T v={b('Wait 10 min', '10 منٹ انتظار')} /></button>
      </div>
      <Note kind={msg.k}><T v={msg.v} /></Note>
    </div>
  );

  const total = counted.reduce((a, id) => a + counts[id], 0);
  const observations = (
    <>
      <ObsTable head={[b('Colour band', 'رنگ کی پٹی'), b('Wavelength (nm)', 'طولِ موج (nm)'), b('Bacteria counted', 'گنے گئے بیکٹیریا'), b('Share', 'حصہ')]}
        rows={ENG_BANDS.map((bd) => [<span key="n" className="inline-flex items-center gap-1.5"><span aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: bd.color }} /><T v={BAND_LABEL[bd.id]} /></span>, <span key="w" dir="ltr" className="font-mono">{bd.from}–{bd.to}</span>, <span key="c" dir="ltr" className="font-mono">{counted.includes(bd.id) ? counts[bd.id] : '–'}</span>, <span key="s" dir="ltr" className="font-mono">{counted.includes(bd.id) && total ? `${Math.round((counts[bd.id] / ENG_TOTAL) * 100)}%` : '–'}</span>])} />
      <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2">
        <div className="mb-1 text-xs font-semibold text-teal-200"><T v={b('Bacteria per 10 nm (bars) vs chlorophyll action spectrum (dashed)', 'فی 10 nm بیکٹیریا بمقابلہ کلوروفل کا ایکشن اسپیکٹرم (ٹوٹی لکیر)')} /></div>
        <LineChart xDomain={[400, 700]} xTicks={[400, 450, 500, 550, 600, 650, 700]} xLabel={b('wavelength (nm)', 'طولِ موج (nm)')} yLabel={b('bacteria', 'بیکٹیریا')} ariaLabel="bacteria per wavelength"
          series={[{ id: 'h', color: '#fde68a', pts: waited ? hist : hist.map((h) => ({ ...h, y: 0 })), dots: true, label: b('bacteria counted', 'گنے گئے بیکٹیریا') }, { id: 'a', color: '#4ade80', dash: '5 4', pts: action, label: b('action spectrum', 'ایکشن اسپیکٹرم') }]} />
      </div>
    </>
  );
  const result = (
    <>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-slate-200">
        <li><T v={b(`Most bacteria gathered in the violet–blue (${counts.violet + counts.blue}) and red (${counts.red}) regions; very few in green (${counts.green}) and yellow–orange (${counts.yellow}).`, `زیادہ تر بیکٹیریا بنفشی–نیلے (${counts.violet + counts.blue}) اور سرخ (${counts.red}) حصوں میں جمع ہوئے؛ سبز (${counts.green}) اور زرد–نارنجی (${counts.yellow}) میں بہت کم۔`)} /></li>
        <li><T v={b('Aerobic bacteria go where O₂ is released, so red and blue light gave the highest rate of photosynthesis.', 'ہوائی بیکٹیریا وہیں جاتے ہیں جہاں O₂ خارج ہو، لہٰذا سرخ اور نیلی روشنی میں ضیائی تالیف کی شرح سب سے زیادہ تھی۔')} /></li>
        <li><T v={b('When the lamp was off the bacteria dispersed: they follow oxygen made in the light.', 'لیمپ بند ہونے پر بیکٹیریا بکھر گئے: وہ روشنی میں بننے والی آکسیجن کا پیچھا کرتے ہیں۔')} /></li>
      </ul>
      <p className="rounded-xl bg-slate-900/60 p-3 text-sm font-semibold text-teal-100"><T v={b('Conclusion: Red (~680 nm) and blue-violet (~440 nm) light are most effective in photosynthesis — the action spectrum matches the absorption of chlorophyll; green is reflected.', 'نتیجہ: سرخ (~680 nm) اور نیلی بنفشی (~440 nm) روشنی ضیائی تالیف میں سب سے زیادہ مؤثر ہیں — ایکشن اسپیکٹرم کلوروفل کے جذب سے ملتا ہے؛ سبز روشنی منعکس ہو جاتی ہے۔')} /></p>
    </>
  );
  return (
    <LabFrame id="engelmann" icon="🌈" onBack={onBack} title={b('Engelmann: which colours drive photosynthesis?', 'اینگل مین: کون سے رنگ ضیائی تالیف چلاتے ہیں؟')}
      aim={b('To find which wavelengths of light are most effective in photosynthesis using Spirogyra and aerobic bacteria.', 'اسپائروگائرا اور ہوائی بیکٹیریا کی مدد سے معلوم کرنا کہ روشنی کے کون سے طولِ موج ضیائی تالیف میں سب سے مؤثر ہیں۔')}
      principle={b('Photosynthesising cells release O₂. Motile aerobic bacteria swim towards oxygen, so their positions along a filament lit by a spectrum map where photosynthesis is fastest (the action spectrum).', 'ضیائی تالیف کرنے والے خلیے O₂ خارج کرتے ہیں۔ حرکت کرنے والے ہوائی بیکٹیریا آکسیجن کی طرف تیرتے ہیں، اس لیے اسپیکٹرم میں روشن دھاگے پر ان کی جگہیں بتاتی ہیں کہ ضیائی تالیف کہاں تیز ہے (ایکشن اسپیکٹرم)۔')}
      apparatus={[{ icon: '🧫', label: b('Spirogyra filament', 'اسپائروگائرا کا دھاگہ') }, { icon: '🦠', label: b('Motile aerobic bacteria', 'متحرک ہوائی بیکٹیریا') }, { icon: '🔬', label: b('Microscope and slide', 'خوردبین اور سلائیڈ') }, { icon: '🔺', label: b('Prism / microspectroscope', 'منشور / مائیکرو اسپیکٹروسکوپ') }, { icon: '💡', label: b('Lamp', 'لیمپ') }, { icon: '🔲', label: b('Cover slip', 'کور سلپ') }]}
      steps={steps} practical={practical} observations={observations} result={result} finished={finished} viva={VIVA_ENG} />
  );
}
