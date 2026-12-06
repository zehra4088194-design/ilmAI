'use client';
import { SceneControls } from '../../../exploration/SceneControls';
import { useEffect } from 'react';
import { T, tx } from '../../../core/i18n';
import type { Bi } from '../../../core/types';
import { useLZ, useSimOutputs } from '../../../engine/kit';
import { STAGES, carot, chlA, chlB, lambdaColor, useL09 } from '../sim';

const b = (en: string, ur: string): Bi => ({ en, ur });
const S = {
  play: b('Play', 'چلائیں'), pause: b('Pause', 'روکیں'),
  colour: b('Photon colour', 'فوٹان کا رنگ'), auto: b('Auto', 'خودکار'),
  view: b('View', 'منظر'),
  v: { all: b('All', 'سب'), light: b('Light capture', 'روشنی کا حصول'), psii: b('Water splitting', 'پانی کا ٹوٹنا'), psi: b('NADPH', 'NADPH') } as Record<string, Bi>,
  photons: b('Photons', 'فوٹان'), absorbed: b('absorbed', 'جذب'), o2: b('O₂', 'O₂'), nadph: b('NADPH', 'NADPH'),
  spec: b('Absorption spectrum', 'جذبی طیف'), green: b('green gap', 'سبز خلا'),
  specNote: b('Schematic peaks (in solvent); inside leaves they shift a little', 'خاکہ نما چوٹیاں (محلول میں)؛ پتے کے اندر یہ کچھ کھسک جاتی ہیں'),
  kok: b('Kok cycle', 'کوک سائیکل'), now: b('State', 'حالت'),
  kokNote: b('Each photon at PSII moves the Mn cluster one step; after four, O₂ is released', 'PSII پر ہر فوٹان مینگنیز کلسٹر کو ایک قدم آگے بڑھاتا ہے؛ چار کے بعد O₂ خارج ہوتی ہے'),
  hpat: b('H⁺ released per step: 1 : 0 : 1 : 2', 'ہر قدم پر آزاد H⁺: 1 : 0 : 1 : 2'),
  dark: b('No light: the reactions stop', 'روشنی نہیں: تعاملات رک گئے'),
  scale: b('Distances between cofactors are shortened ≈ 2×; bond lengths and angles are real', 'کوفیکٹرز کے درمیان فاصلے ≈ 2× کم دکھائے گئے ہیں؛ بندھن کی لمبائیاں اور زاویے حقیقی ہیں'),
  eq1: b('2H₂O → O₂ + 4H⁺ + 4e⁻', '2H₂O ← O₂ + 4H⁺ + 4e⁻'),
  eq2: b('NADP⁺ + 2e⁻ + H⁺ → NADPH', 'NADP⁺ + 2e⁻ + H⁺ ← NADPH'),
};
const WL = [430, 550, 680];
const btn = 'pointer-events-auto min-h-[44px] rounded-full border border-white/15 bg-slate-900/75 px-3 text-sm text-slate-100 backdrop-blur hover:bg-slate-800 aria-pressed:border-violet-300/70 aria-pressed:bg-violet-400/20';
const X = (l: number) => 6 + ((l - 400) / 300) * 288;
const Y = (v: number) => 62 - v * 54;

function curve(f: (l: number) => number) {
  const pts: string[] = [];
  for (let l = 400; l <= 700; l += 5) pts.push(`${X(l).toFixed(1)},${Y(f(l)).toFixed(1)}`);
  return pts.join(' ');
}
const CA = curve(chlA), CB = curve(chlB), CC = curve(carot);

function Spectrum({ lambda }: { lambda: number }) {
  return (
    <div className="pointer-events-auto w-[min(19rem,86vw)] rounded-2xl border border-white/10 bg-slate-900/80 p-2 text-slate-100 backdrop-blur">
      <div className="px-1 text-[11px] font-medium text-slate-200"><T v={S.spec} /></div>
      <svg viewBox="0 0 300 84" role="img" aria-label="Absorption spectrum of chlorophyll a, chlorophyll b and carotenoids" className="w-full">
        <rect x={X(495)} y={4} width={X(570) - X(495)} height={58} fill="#16a34a" opacity={0.16} />
        <line x1={6} x2={294} y1={62} y2={62} stroke="#475569" />
        <polyline points={CA} fill="none" stroke="#4ade80" strokeWidth={1.6} />
        <polyline points={CB} fill="none" stroke="#38bdf8" strokeWidth={1.4} />
        <polyline points={CC} fill="none" stroke="#fb923c" strokeWidth={1.4} />
        <line x1={X(lambda)} x2={X(lambda)} y1={4} y2={62} stroke={lambdaColor(lambda)} strokeWidth={2} />
        {[400, 500, 600, 700].map((l) => <text key={l} x={X(l)} y={73} fontSize={8} fill="#94a3b8" textAnchor="middle">{l}</text>)}
        <text x={294} y={82} fontSize={7.5} fill="#94a3b8" textAnchor="end">nm</text>
        <text x={X(662)} y={Y(0.78) - 3} fontSize={7.5} fill="#4ade80" textAnchor="middle">a</text>
        <text x={X(453)} y={Y(1) - 3} fontSize={7.5} fill="#38bdf8" textAnchor="middle">b</text>
        <text x={X(478) + 8} y={Y(1) + 8} fontSize={7.5} fill="#fb923c">car.</text>
      </svg>
      <div className="flex flex-wrap items-center gap-x-3 px-1 text-[10px] text-slate-300">
        <span className="text-green-400">━ Chl a</span><span className="text-sky-400">━ Chl b</span><span className="text-orange-400">━ <T v={b('Carotenoid', 'کیروٹینائڈ')} /></span>
        <span className="text-emerald-300">▮ <T v={S.green} /></span><span className="font-mono text-slate-100">{Math.round(lambda)} nm</span>
      </div>
      <div className="px-1 text-[10px] text-slate-500"><T v={S.specNote} /></div>
    </div>
  );
}

function Kok({ s, p, advanced }: { s: number; p: number; advanced: boolean }) {
  return (
    <div className="pointer-events-none w-[min(19rem,86vw)] rounded-xl border border-white/10 bg-slate-900/75 p-2 text-xs text-slate-100 backdrop-blur">
      <div className="mb-1 font-medium text-violet-200"><T v={S.kok} /></div>
      <div className="flex items-center justify-between gap-1" dir="ltr">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={`flex h-8 w-8 items-center justify-center rounded-full border text-[11px] font-mono ${i === s ? 'border-violet-300 bg-violet-500/40 text-white' : 'border-white/15 text-slate-400'}`}>S{'₀₁₂₃₄'[i]}</span>
        ))}
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded bg-slate-700"><div className="h-full bg-violet-400" style={{ width: `${Math.round(p * 100)}%` }} /></div>
      <div className="mt-1 text-[10px] text-slate-300"><T v={S.kokNote} /></div>
      {advanced && <div className="text-[10px] text-orange-300"><T v={S.hpat} /></div>}
    </div>
  );
}

function Panel() {
  const ui = useL09();
  const depth = useLZ((s) => s.depth);
  const lam = useLZ((s) => s.sim.wavelengthNm);
  const setSim = useLZ((s) => s.setSim);
  const act = useSimOutputs().lightReactionActivity;
  const adv = depth === 'advanced';
  useEffect(() => { useL09.setState({ paused: useLZ.getState().reducedMotion }); }, []);
  const stage = STAGES[ui.stage] ?? STAGES.idle!;
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pt-14 text-slate-100">
      <div className="flex items-start justify-between gap-2">
        <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            <button className={btn} aria-pressed={!ui.paused} onClick={() => ui.setPaused(!ui.paused)}>{ui.paused ? '▶︎' : '⏸︎'} <T v={ui.paused ? S.play : S.pause} /></button>
            {Object.keys(S.v).map((k) => (
              <button key={k} className={btn} aria-pressed={ui.view === k} onClick={() => ui.setView(k)}><T v={S.v[k]!} /></button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-300"><T v={S.colour} /></span>
            <button className={btn} aria-pressed={lam == null} onClick={() => setSim({ wavelengthNm: null })}><T v={S.auto} /></button>
            {WL.map((l) => (
              <button key={l} className={btn} aria-pressed={lam === l} onClick={() => setSim({ wavelengthNm: l })} aria-label={`${l} nm`}>
                <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full align-middle" style={{ background: lambdaColor(l) }} />{l}
              </button>
            ))}
          </div>
          <div className="w-[min(21rem,88vw)] rounded-xl border border-white/10 bg-slate-900/75 p-2 text-sm backdrop-blur" aria-live="polite">
            <div className="font-medium text-violet-100"><T v={act <= 0.03 ? S.dark : stage} /></div>
            <div className="mt-1 font-mono text-[11px] text-slate-300" dir="ltr">{tx(S.eq1, 'en')} · {tx(S.eq2, 'en')}</div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-none flex gap-3 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-1.5 text-xs backdrop-blur" dir="ltr">
            <span className="text-amber-200">hν <b>{ui.photons}</b> ({ui.absorbed} ✓)</span>
            <span className="text-rose-300">O₂ <b>{ui.o2}</b></span>
            <span className="text-fuchsia-300">NADPH <b>{ui.nadph}</b></span>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-start gap-2">
        <Spectrum lambda={ui.lambda} />
        <Kok s={ui.kokS} p={ui.kokP} advanced={adv} />
        <div className="mb-10 text-[10px] text-slate-500"><T v={S.scale} /></div>
      </div>
    </div>
  );
}

export function Overlay() {
  return (
    <SceneControls>
      <Panel />
    </SceneControls>
  );
}
