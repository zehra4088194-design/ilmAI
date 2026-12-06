'use client';
import { useState } from 'react';
import { T, useT } from '../../core/i18n';
import { useLZ } from '../../core/store';
import { b } from '../text';
import { IODINE, hasStarch } from './labscience';
import { Hot, LabFrame, Note, ObsTable, btn, type Step } from './shared';
import { VIVA_SACHS } from './viva';

type Phase = 'fresh' | 'boiled' | 'bleached' | 'rinsed' | 'iodine';
const LEAF = 'M0 0 C 22 -34 78 -34 104 0 C 78 34 22 34 0 0 Z';
const INNER = 'M10 0 C 28 -20 70 -20 92 0 C 70 20 28 20 10 0 Z';

function fills(phase: Phase, kind: 'A' | 'B' | 'C', exposed: boolean) {
  const green = phase === 'fresh' ? '#15803d' : phase === 'boiled' ? '#3f7d4e' : '#ecefd2';
  const pale = phase === 'fresh' ? '#15803d' : phase === 'boiled' ? '#3f7d4e' : '#ecefd2';
  const white = phase === 'fresh' ? '#f1f5e9' : phase === 'boiled' ? '#dfe6d4' : '#f6f4e6';
  const I = (s: boolean) => (s ? IODINE.starch : IODINE.none);
  if (phase === 'iodine') {
    if (kind === 'A') return { body: I(exposed), strip: I(false), rim: null as string | null };
    if (kind === 'B') return { body: I(hasStarch({ light: exposed, chlorophyll: false })), strip: null, rim: I(hasStarch({ light: exposed, chlorophyll: true })) };
    return { body: I(false), strip: null, rim: null };
  }
  if (kind === 'B') return { body: white, strip: null, rim: green };
  return { body: pale, strip: null, rim: null };
}

function LeafSvg({ kind, phase, foil, light }: { kind: 'A' | 'B' | 'C'; phase: Phase; foil: boolean; light: boolean }) {
  const f = fills(phase, kind, light);
  return (
    <g>
      <path d={LEAF} fill={f.body} stroke="#14532d" strokeWidth="1.5" />
      {kind === 'B' && f.rim && <path d={INNER} fill={f.rim} />}
      <path d="M0 0 L104 0" stroke={phase === 'iodine' ? 'rgba(255,255,255,.15)' : 'rgba(20,83,45,.6)'} strokeWidth="1.2" />
      {kind === 'A' && (phase === 'iodine' ? <rect x="34" y="-36" width="26" height="72" fill={IODINE.none} clipPath="url(#lzLeafClip)" /> : foil ? <rect x="34" y="-36" width="26" height="72" fill="#cbd5e1" stroke="#94a3b8" clipPath="none" opacity=".95" /> : null)}
    </g>
  );
}

function BenchAction({ n, label, onAct }: { n: string; label: ReturnType<typeof b>; onAct: (name: string) => void }) {
  return <button className={btn(n === 'flameoff' ? 'warn' : 'ghost')} onClick={() => onAct(n)}><T v={label} /></button>;
}

export function Sachs({ onBack }: { onBack: () => void }) {
  const t = useT();
  const reduced = useLZ((s) => s.reducedMotion);
  const [stage, setStage] = useState(0); // 0 start … 9 done
  const [dark, setDark] = useState(false);
  const [foil, setFoil] = useState(false);
  const [sun, setSun] = useState(false);
  const [phase, setPhase] = useState<Phase>('fresh');
  const [flame, setFlame] = useState(false);
  const [controlTested, setControlTested] = useState(false);
  const [msg, setMsg] = useState<{ k: 'info' | 'warn' | 'good'; v: ReturnType<typeof b> }>({ k: 'info', v: b('Step 1: keep the potted plant in the dark for 48 h to remove starch. Tap the dark cupboard.', 'مرحلہ 1: گملے کے پودے کو 48 گھنٹے اندھیرے میں رکھیں تاکہ نشاستہ ختم ہو جائے۔ اندھیری الماری پر ٹیپ کریں۔') });
  const say = (k: 'info' | 'warn' | 'good', en: string, ur: string) => setMsg({ k, v: b(en, ur) });
  const need = (n: number, en: string, ur: string) => { if (stage < n) { say('warn', en, ur); return false; } return stage === n; };

  const act = (name: string) => {
    switch (name) {
      case 'dark': if (stage !== 0) return; setDark(true); setStage(1); say('good', 'After 48 h in the dark the leaves have used up their starch (destarched). Now cover part of a leaf with foil.', '48 گھنٹے اندھیرے کے بعد پتوں کا نشاستہ ختم ہو گیا (ڈی اسٹارچ)۔ اب پتے کے ایک حصے کو ورق سے ڈھانپیں۔'); return;
      case 'foil': if (!need(1, 'Destarch the plant first (step 1).', 'پہلے پودے کو ڈی اسٹارچ کریں (مرحلہ 1)۔')) return; setFoil(true); setStage(2); say('info', 'Leaf A: a strip is covered with aluminium foil. Leaf B is variegated (white edges have no chlorophyll). Leaf C stays in the dark as control. Now expose to bright light.', 'پتا A: ایک پٹی ایلومینیم ورق سے ڈھکی ہے۔ پتا B رنگ برنگا ہے (سفید کناروں میں کلوروفل نہیں)۔ پتا C کنٹرول کے طور پر اندھیرے میں رہے گا۔ اب تیز روشنی میں رکھیں۔'); return;
      case 'sun': if (!need(2, 'Cover the leaf strip with foil first (step 2).', 'پہلے پتے کی پٹی ورق سے ڈھانپیں (مرحلہ 2)۔')) return; setSun(true); setStage(3); say('good', 'After 6 hours of bright light the exposed green parts have made glucose and stored it as starch.', '6 گھنٹے تیز روشنی کے بعد کھلے سبز حصوں نے گلوکوز بنا کر نشاستے کی شکل میں جمع کر لیا۔'); return;
      case 'detach': if (!need(3, 'Expose the plant to light first (step 3).', 'پہلے پودے کو روشنی میں رکھیں (مرحلہ 3)۔')) return; setFoil(false); setSun(false); setStage(4); say('info', 'Leaves detached and foil removed. Now boil the leaves for 1–2 minutes.', 'پتے توڑ لیے گئے اور ورق ہٹا دیا۔ اب پتوں کو 1 تا 2 منٹ ابالیں۔'); return;
      case 'boil': if (!need(4, 'Detach the leaves first (step 4).', 'پہلے پتے توڑیں (مرحلہ 4)۔')) return; setFlame(true); setPhase('boiled'); setStage(5); say('info', 'Boiling kills the cells, stops enzymes (amylase) and makes membranes permeable. The leaves turn soft and darker green.', 'ابالنے سے خلیے مر جاتے ہیں، خامرے (ایمائلیز) رک جاتے ہیں اور جھلیاں نفوذ پذیر ہو جاتی ہیں۔ پتے نرم اور گہرے سبز ہو جاتے ہیں۔'); return;
      case 'flameoff': if (stage < 5) return say('warn', 'Nothing is heating yet.', 'ابھی کچھ گرم نہیں ہو رہا۔'); setFlame(false); if (stage === 5) setStage(6); say('good', 'Burner switched off ✔︎. Ethanol is highly flammable — now it is safe to use the hot water as a bath.', 'برنر بند ✔︎۔ ایتھنول بہت آتش گیر ہے — اب گرم پانی کو واٹر باتھ کے طور پر استعمال کرنا محفوظ ہے۔'); return;
      case 'ethanol':
        if (stage < 5) return say('warn', 'Boil the leaves in water first (step 5).', 'پہلے پتوں کو پانی میں ابالیں (مرحلہ 5)۔');
        if (flame) return say('warn', '⚠ DANGER: the flame is still on! Ethanol vapour can catch fire. Turn the burner OFF first.', '⚠ خطرہ: شعلہ ابھی جل رہا ہے! ایتھنول کی بھاپ آگ پکڑ سکتی ہے۔ پہلے برنر بند کریں۔');
        if (stage !== 6) return; setPhase('bleached'); setStage(7); say('good', 'Hot ethanol in the water bath dissolves chlorophyll: the leaves turn pale and the ethanol turns green.', 'گرم ایتھنول واٹر باتھ میں کلوروفل گھول دیتا ہے: پتے پیلے پڑ جاتے ہیں اور ایتھنول سبز ہو جاتا ہے۔'); return;
      case 'rinse': if (!need(7, 'Decolourise the leaves in ethanol first (step 7).', 'پہلے پتوں کا رنگ ایتھنول میں اڑائیں (مرحلہ 7)۔')) return; setPhase('rinsed'); setStage(8); say('info', 'Rinsing in warm water softens the brittle leaves and removes ethanol.', 'گرم پانی میں دھونے سے بھربھرے پتے نرم ہو جاتے ہیں اور ایتھنول دُھل جاتی ہے۔'); return;
      case 'iodine': if (!need(8, 'Rinse the leaves first (step 8).', 'پہلے پتوں کو دھوئیں (مرحلہ 8)۔')) return; setPhase('iodine'); setStage(9); say('good', 'Iodine solution added: blue-black = starch present; yellow-brown = no starch.', 'آیوڈین محلول ڈالا: نیلا سیاہ = نشاستہ موجود؛ زرد بھورا = نشاستہ نہیں۔'); return;
      case 'control': if (stage < 9) return say('warn', 'Complete the iodine test first.', 'پہلے آیوڈین ٹیسٹ مکمل کریں۔'); setControlTested(true); say('good', 'Control leaf C (kept in the dark) is yellow-brown everywhere: no starch, so the destarching worked.', 'کنٹرول پتا C (اندھیرے میں رکھا گیا) ہر جگہ زرد بھورا ہے: نشاستہ نہیں، یعنی ڈی اسٹارچنگ کامیاب رہی۔'); return;
    }
  };
  const steps: Step[] = [
    { text: b('De-starch: keep the potted plant in a dark cupboard for 48 h.', 'ڈی اسٹارچ: گملے کے پودے کو 48 گھنٹے اندھیری الماری میں رکھیں۔'), done: stage >= 1 },
    { text: b('Cover a strip of leaf A with aluminium foil (leaf B is variegated; leaf C is the dark control).', 'پتے A کی ایک پٹی ایلومینیم ورق سے ڈھانپیں (B رنگ برنگا ہے؛ C تاریک کنٹرول ہے)۔'), done: stage >= 2 },
    { text: b('Place the plant in bright light for several hours.', 'پودے کو کئی گھنٹے تیز روشنی میں رکھیں۔'), done: stage >= 3 },
    { text: b('Detach the leaves and remove the foil.', 'پتے توڑیں اور ورق ہٹائیں۔'), done: stage >= 4 },
    { text: b('Boil the leaves in water for 1–2 minutes.', 'پتوں کو پانی میں 1 تا 2 منٹ ابالیں۔'), done: stage >= 5 },
    { text: b('Switch OFF the burner (ethanol is flammable).', 'برنر بند کریں (ایتھنول آتش گیر ہے)۔'), done: stage >= 6 },
    { text: b('Put the leaves in hot ethanol in a boiling tube standing in the hot-water bath.', 'پتوں کو گرم ایتھنول والی ٹیسٹ ٹیوب میں ڈال کر گرم پانی کے برتن میں رکھیں۔'), done: stage >= 7 },
    { text: b('Rinse the pale leaves in warm water.', 'پیلے پتوں کو گرم پانی میں دھوئیں۔'), done: stage >= 8 },
    { text: b('Spread on a white tile and add iodine solution.', 'سفید ٹائل پر پھیلائیں اور آیوڈین محلول ڈالیں۔'), done: stage >= 9 },
    { text: b('Test control leaf C and record observations.', 'کنٹرول پتے C کو جانچیں اور مشاہدات لکھیں۔'), done: controlTested },
  ];
  const finished = steps.every((s) => s.done);
  const tr = reduced ? 'none' : 'all .6s';

  const practical = (
    <div className="space-y-2">
      <div className="rounded-xl border border-white/10 bg-slate-950/70 p-1">
        <svg viewBox="0 0 380 230" className="w-full select-none" role="group" aria-label={t(b('Sachs starch test bench', 'ساکس نشاستہ ٹیسٹ کی میز'))}>
          <defs><clipPath id="lzLeafClip"><path d={LEAF} /></clipPath></defs>
          <rect x="0" y="190" width="380" height="40" fill="#1e293b" />
          {/* sun / lamp */}
          <g opacity={sun ? 1 : 0.25} style={{ transition: tr }}><circle cx="338" cy="36" r="16" fill="#fbbf24" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1={338 + 20 * Math.cos((a * Math.PI) / 180)} y1={36 + 20 * Math.sin((a * Math.PI) / 180)} x2={338 + 28 * Math.cos((a * Math.PI) / 180)} y2={36 + 28 * Math.sin((a * Math.PI) / 180)} stroke="#fbbf24" strokeWidth="2" />)}</g>
          {/* cupboard (dark) */}
          <Hot label={t(b('Dark cupboard (48 h)', 'اندھیری الماری (48 گھنٹے)'))} onAct={() => act('dark')} disabled={stage !== 0}>
            <rect x="8" y="104" width="70" height="86" rx="4" fill={dark ? '#0f172a' : '#334155'} stroke="#64748b" style={{ transition: tr }} /><text x="43" y="152" fontSize="9" textAnchor="middle" fill="#cbd5e1">dark</text><text x="43" y="164" fontSize="9" textAnchor="middle" fill="#94a3b8">{dark ? '48 h ✓' : 'tap'}</text>
          </Hot>
          {/* potted plant with 3 leaves in light/dark */}
          <rect x="116" y="160" width="40" height="30" fill="#92400e" /><path d="M136 160 L136 110" stroke="#166534" strokeWidth="3" />
          <Hot label={t(b('Foil', 'ورق'))} onAct={() => act('foil')} disabled={stage !== 1}>
            <rect x="170" y="156" width="26" height="30" rx="2" fill="#cbd5e1" stroke="#94a3b8" opacity={foil ? 0.2 : 1} /><text x="183" y="174" fontSize="8" textAnchor="middle" fill="#0f172a">foil</text>
          </Hot>
          <Hot label={t(b('Bright light', 'تیز روشنی'))} onAct={() => act('sun')} disabled={stage !== 2}><rect x="280" y="12" width="90" height="48" rx="8" fill="transparent" stroke={stage === 2 ? '#fbbf24' : 'transparent'} className={stage === 2 ? 'lz-pulse' : ''} /></Hot>
          <g transform="translate(138,108) rotate(-18)"><LeafSvg kind="A" phase={phase} foil={foil} light /><text x="46" y="-40" fontSize="10" fill="#e2e8f0">A</text></g>
          <g transform="translate(138,124) rotate(18)"><LeafSvg kind="B" phase={phase} foil={false} light /><text x="46" y="44" fontSize="10" fill="#e2e8f0">B</text></g>
          <g transform="translate(20,128) scale(.7)" opacity={dark && !sun ? 1 : 0.95}><LeafSvg kind="C" phase={phase} foil={false} light={false} /><text x="46" y="48" fontSize="12" fill="#e2e8f0">C</text></g>
          {/* detach */}
          <Hot label={t(b('Detach leaves', 'پتے توڑیں'))} onAct={() => act('detach')} disabled={stage !== 3}><rect x="112" y="84" width="104" height="82" fill="transparent" stroke={stage === 3 ? '#fbbf24' : 'transparent'} strokeDasharray="4 3" className={stage === 3 ? 'lz-pulse' : ''} /></Hot>
          {/* water bath + burner */}
          <Hot label={t(b('Boil leaves in water', 'پتوں کو پانی میں ابالیں'))} onAct={() => act('boil')}>
            <rect x="236" y="140" width="52" height="46" rx="3" fill="rgba(56,189,248,.28)" stroke="#cbd5e1" strokeWidth="1.6" />
            {flame && [0, 1, 2, 3, 4].map((k) => <circle key={k} className="lz-bubble" cx={248 + k * 8} cy={176} r="2" fill="#e0f2fe" style={{ ['--d' as string]: `${0.9 + k * 0.15}s`, ['--dl' as string]: `${k * 0.2}s` }} />)}
            <text x="262" y="132" fontSize="9" textAnchor="middle" fill="#cbd5e1">water bath</text>
          </Hot>
          <Hot label={t(b('Burner', 'برنر'))} onAct={() => act('flameoff')}>
            <rect x="252" y="188" width="20" height="8" fill="#475569" />{flame && <path d="M262 186 q-8 -12 0 -22 q8 10 0 22" fill="#fb923c" className="lz-pulse" />}
            <text x="262" y="209" fontSize="8" textAnchor="middle" fill="#94a3b8">{flame ? 'ON · tap = off' : 'off'}</text>
          </Hot>
          {/* ethanol tube */}
          <Hot label={t(b('Hot ethanol in boiling tube', 'گرم ایتھنول والی ٹیوب'))} onAct={() => act('ethanol')}>
            <rect x="296" y="96" width="22" height="86" rx="4" fill={phase === 'bleached' || phase === 'rinsed' || phase === 'iodine' ? 'rgba(74,222,128,.45)' : 'rgba(226,232,240,.15)'} stroke="#e2e8f0" strokeWidth="1.6" style={{ transition: tr }} /><text x="307" y="90" fontSize="8" textAnchor="middle" fill="#cbd5e1">ethanol</text>
          </Hot>
          <Hot label={t(b('Rinse in warm water', 'گرم پانی میں دھوئیں'))} onAct={() => act('rinse')}>
            <ellipse cx="342" cy="176" rx="26" ry="10" fill="rgba(56,189,248,.3)" stroke="#cbd5e1" /><text x="342" y="198" fontSize="8" textAnchor="middle" fill="#94a3b8">rinse</text>
          </Hot>
        </svg>
      </div>
      <div className="flex flex-wrap gap-2">
        <BenchAction onAct={act} n="dark" label={b('1 · Dark 48 h', '1 · اندھیرا 48 گھنٹے')} />
        <BenchAction onAct={act} n="foil" label={b('2 · Foil on leaf', '2 · پتے پر ورق')} />
        <BenchAction onAct={act} n="sun" label={b('3 · Bright light', '3 · تیز روشنی')} />
        <BenchAction onAct={act} n="detach" label={b('4 · Detach', '4 · پتے توڑیں')} />
        <BenchAction onAct={act} n="boil" label={b('5 · Boil', '5 · ابالیں')} />
        <BenchAction onAct={act} n="flameoff" label={b('6 · Burner OFF', '6 · برنر بند')} />
        <BenchAction onAct={act} n="ethanol" label={b('7 · Hot ethanol', '7 · گرم ایتھنول')} />
        <BenchAction onAct={act} n="rinse" label={b('8 · Rinse', '8 · دھوئیں')} />
        <BenchAction onAct={act} n="iodine" label={b('9 · Add iodine', '9 · آیوڈین ڈالیں')} />
        <BenchAction onAct={act} n="control" label={b('10 · Test control C', '10 · کنٹرول C جانچیں')} />
      </div>
      <Note kind={msg.k}><T v={msg.v} /></Note>
    </div>
  );

  const row = (region: ReturnType<typeof b>, light: boolean, chl: boolean) => {
    const s = hasStarch({ light, chlorophyll: chl });
    const shown = stage >= 9;
    return [<T key="r" v={region} />, light ? '✔︎' : '✘', chl ? '✔︎' : '✘', shown ? <span key="c" className="inline-flex items-center gap-1"><span aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: s ? IODINE.starch : IODINE.none, border: '1px solid #fff4' }} /><T v={s ? b('blue-black', 'نیلا سیاہ') : b('yellow-brown', 'زرد بھورا')} /></span> : '–', shown ? <T key="s" v={s ? b('Present', 'موجود') : b('Absent', 'غیر موجود')} /> : '–'];
  };
  const observations = (
    <>
      <ObsTable head={[b('Part of leaf', 'پتے کا حصہ'), b('Light?', 'روشنی؟'), b('Chlorophyll?', 'کلوروفل؟'), b('Iodine colour', 'آیوڈین کا رنگ'), b('Starch', 'نشاستہ')]}
        rows={[row(b('A: uncovered green part', 'A: کھلا سبز حصہ'), true, true), row(b('A: part under foil', 'A: ورق کے نیچے حصہ'), false, true), row(b('B: green centre', 'B: سبز درمیانی حصہ'), true, true), row(b('B: white edge', 'B: سفید کنارہ'), true, false), row(b('C: dark control leaf', 'C: تاریک کنٹرول پتا'), false, true)]} />
      <p className="text-xs text-slate-400"><T v={b('The table fills in after you add iodine (step 9).', 'آیوڈین ڈالنے (مرحلہ 9) کے بعد جدول بھر جاتا ہے۔')} /></p>
    </>
  );
  const result = (
    <>
      <ul className="list-disc space-y-1.5 ps-5 text-sm text-slate-200">
        <li><T v={b('Blue-black appears only where the leaf had both light and chlorophyll → starch was made there.', 'نیلا سیاہ رنگ صرف وہاں آیا جہاں روشنی اور کلوروفل دونوں تھے ← وہاں نشاستہ بنا۔')} /></li>
        <li><T v={b('The part under foil (no light) and the white edge of the variegated leaf (no chlorophyll) stayed yellow-brown.', 'ورق کے نیچے والا حصہ (روشنی نہیں) اور رنگ برنگے پتے کا سفید کنارہ (کلوروفل نہیں) زرد بھورے رہے۔')} /></li>
        <li><T v={b('Control leaf C is yellow-brown, proving the leaves were starch-free at the start.', 'کنٹرول پتا C زرد بھورا ہے، یعنی آغاز میں پتے نشاستے سے خالی تھے۔')} /></li>
      </ul>
      <p className="rounded-xl bg-slate-900/60 p-3 text-sm font-semibold text-teal-100"><T v={b('Conclusion: Light and chlorophyll are necessary for photosynthesis; starch is a product (glucose is stored as starch).', 'نتیجہ: ضیائی تالیف کے لیے روشنی اور کلوروفل ضروری ہیں؛ نشاستہ اس کی پیداوار ہے (گلوکوز نشاستے کی شکل میں جمع ہوتا ہے)۔')} /></p>
      <p className="text-xs text-slate-400"><T v={b('Precautions: always switch off the flame before using ethanol; use a water bath; rinse the leaf before adding iodine.', 'احتیاطیں: ایتھنول استعمال کرنے سے پہلے شعلہ ضرور بند کریں؛ واٹر باتھ استعمال کریں؛ آیوڈین سے پہلے پتا دھو لیں۔')} /></p>
    </>
  );
  return (
    <LabFrame id="sachs" icon="🍃" onBack={onBack} title={b('Sachs: starch test of a leaf', 'ساکس: پتے میں نشاستے کا ٹیسٹ')}
      aim={b('To show that light and chlorophyll are necessary for photosynthesis by testing leaves for starch.', 'پتوں میں نشاستے کی جانچ سے یہ ثابت کرنا کہ ضیائی تالیف کے لیے روشنی اور کلوروفل ضروری ہیں۔')}
      principle={b('Glucose made in photosynthesis is stored as starch. Starch turns blue-black with iodine solution (I₂/KI); a leaf without starch stays yellow-brown.', 'ضیائی تالیف سے بننے والا گلوکوز نشاستے کی صورت میں جمع ہوتا ہے۔ نشاستہ آیوڈین محلول (I₂/KI) سے نیلا سیاہ ہو جاتا ہے؛ نشاستہ نہ ہو تو رنگ زرد بھورا رہتا ہے۔')}
      apparatus={[{ icon: '🌱', label: b('Potted plant (geranium / Coleus)', 'گملے کا پودا (جیرینیم / کولیئس)') }, { icon: '🥫', label: b('Aluminium foil / black paper', 'ایلومینیم ورق / کالا کاغذ') }, { icon: '🔥', label: b('Burner and beaker (water bath)', 'برنر اور بیکر (واٹر باتھ)') }, { icon: '🧪', label: b('Boiling tube with ethanol', 'ایتھنول والی ٹیسٹ ٹیوب') }, { icon: '🧴', label: b('Iodine solution (I₂ in KI)', 'آیوڈین محلول (KI میں I₂)') }, { icon: '⬜', label: b('White tile / Petri dish', 'سفید ٹائل / پیٹری ڈش') }, { icon: '🥢', label: b('Forceps', 'چمٹی') }]}
      steps={steps} practical={practical} observations={observations} result={result} finished={finished} viva={VIVA_SACHS} />
  );
}
