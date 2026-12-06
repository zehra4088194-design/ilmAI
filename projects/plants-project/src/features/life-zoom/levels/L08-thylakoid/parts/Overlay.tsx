'use client';
import { SceneControls } from '../../../exploration/SceneControls';
import { useEffect } from 'react';
import { T, tx } from '../../../core/i18n';
import type { Bi } from '../../../core/types';
import { useLZ } from '../../../engine/kit';
import { CYCLIC, LINEAR, pathFor, useL08 } from '../sim';

const b = (en: string, ur: string): Bi => ({ en, ur });
const S = {
  play: b('Play', 'چلائیں'), pause: b('Pause', 'روکیں'),
  linear: b('Linear flow', 'خطی بہاؤ'), cyclic: b('Cyclic flow', 'دائری بہاؤ'),
  follow: b('Follow an electron', 'الیکٹران کے ساتھ چلیں'), stopFollow: b('Stop following', 'ساتھ چلنا بند'),
  z: b('Z-scheme', 'زیڈ اسکیم'), adv: b('Class 11–12', 'جماعت 11–12'),
  now: b('Electron is at', 'الیکٹران اس وقت'),
  lumen: b('Lumen pH', 'لیومن pH'), stroma: b('Stroma pH', 'سٹروما pH'),
  atp: b('ATP', 'ATP'), nadph: b('NADPH', 'NADPH'), o2: b('O₂', 'O₂'),
  cycNote: b('Cyclic: ATP only — no NADPH, no O₂', 'دائری: صرف ATP — NADPH نہیں، O₂ نہیں'),
  dark: b('No light: electron flow stops', 'روشنی نہیں: الیکٹران کا بہاؤ رک گیا'),
  note: b('Schematic: complexes enlarged and packed closer; time slowed down', 'خاکہ: مرکبات بڑے اور قریب دکھائے گئے ہیں؛ رفتار سست ہے'),
  yAxis: b('Energy of electron (E°′ in volts, more negative = higher energy)', 'الیکٹران کی توانائی (E°′ وولٹ میں، زیادہ منفی = زیادہ توانائی)'),
  xAxis: b('Direction of electron flow →', 'الیکٹران کے بہاؤ کی سمت ←'),
  zNote: b('Approximate textbook values at pH 7', 'تقریباً نصابی اقدار (pH 7 پر)'),
  ratio: b('Linear flow: ≈ 1.3 ATP per NADPH (Calvin cycle needs 1.5)', 'خطی بہاؤ: ≈ 1.3 ATP فی NADPH (کیلون سائیکل کو 1.5 چاہیے)'),
};

const btn = 'pointer-events-auto min-h-[44px] rounded-full border border-white/15 bg-slate-900/75 px-3 text-sm text-slate-100 backdrop-blur hover:bg-slate-800 aria-pressed:border-teal-300/70 aria-pressed:bg-teal-400/20';
const ex = (x: number) => 10 + x * 3.8;
const ey = (E: number) => 14 + ((E + 1.4) / 2.6) * 222;

function ZScheme() {
  const mode = useL08((s) => s.mode);
  const mx = useL08((s) => s.mx), my = useL08((s) => s.my);
  const p = mode === 'cyclic' ? CYCLIC : LINEAR;
  const pts = p.st.map((s) => `${ex(s.x)},${ey(s.E)}`).join(' ');
  return (
    <div className="pointer-events-auto w-[min(17rem,80vw)] rounded-2xl border border-white/10 bg-slate-900/80 p-2 text-slate-100 backdrop-blur">
      <div className="px-1 text-[11px] text-slate-300"><T v={S.yAxis} /></div>
      <svg viewBox="0 0 400 250" role="img" aria-label="Z-scheme energy diagram" className="w-full">
        {[-1, -0.5, 0, 0.5, 1].map((e) => (
          <g key={e}>
            <line x1={10} x2={390} y1={ey(e)} y2={ey(e)} stroke="#334155" strokeWidth={0.6} strokeDasharray="3 3" />
            <text x={2} y={ey(e) - 2} fontSize={8} fill="#94a3b8">{e > 0 ? `+${e}` : e}</text>
          </g>
        ))}
        {mode === 'linear' && <line x1={ex(14)} x2={ex(14)} y1={ey(1.0)} y2={ey(-0.7)} stroke="#fde68a" strokeWidth={1.4} strokeDasharray="4 3" />}
        <line x1={ex(67)} x2={ex(67)} y1={ey(0.45)} y2={ey(-1.3)} stroke="#fde68a" strokeWidth={1.4} strokeDasharray="4 3" />
        {mode === 'linear' && <text x={ex(14) + 3} y={ey(0.2)} fontSize={9} fill="#fde68a">hν</text>}
        <text x={ex(67) + 3} y={ey(0.2)} fontSize={9} fill="#fde68a">hν</text>
        <polyline points={pts} fill="none" stroke="#94a3b8" strokeWidth={1.6} strokeLinejoin="round" />
        {p.st.filter((s) => s.sym).map((s, i) => (
          <g key={`${s.id}${i}`}>
            <circle cx={ex(s.x)} cy={ey(s.E)} r={2.6} fill="#e2e8f0" />
            <text x={ex(s.x) + 3} y={ey(s.E) - 4} fontSize={8.5} fill="#cbd5e1">{s.sym}</text>
          </g>
        ))}
        <circle cx={ex(mx)} cy={ey(my)} r={9} fill="#22d3ee" opacity={0.25} />
        <circle cx={ex(mx)} cy={ey(my)} r={4.5} fill="#67e8f9" stroke="#fff" strokeWidth={1} />
      </svg>
      <div className="flex justify-between px-1 text-[11px] text-slate-400"><T v={S.xAxis} /><T v={S.zNote} /></div>
    </div>
  );
}

function PhGauge() {
  const pHl = useL08((s) => s.pHl), pHs = useL08((s) => s.pHs);
  const pos = (pH: number) => `${((pH - 4) / 4.2) * 100}%`;
  return (
    <div className="pointer-events-none w-44 rounded-xl border border-white/10 bg-slate-900/75 p-2 text-xs text-slate-100 backdrop-blur" aria-live="off">
      <div className="relative h-3 rounded-full" style={{ background: 'linear-gradient(90deg,#fb923c,#fde68a,#86efac,#38bdf8)' }}>
        <span className="absolute -top-1 h-5 w-1.5 rounded bg-white" style={{ left: pos(pHl) }} />
        <span className="absolute -top-1 h-5 w-1.5 rounded bg-sky-200" style={{ left: pos(pHs) }} />
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-slate-400"><span>4</span><span>6</span><span>8</span></div>
      <div className="mt-1 flex justify-between"><span><T v={S.lumen} />: <b className="text-orange-300">{pHl.toFixed(1)}</b></span><span><T v={S.stroma} />: <b className="text-sky-300">{pHs.toFixed(1)}</b></span></div>
    </div>
  );
}

function Panel() {
  const ui = useL08();
  const depth = useLZ((s) => s.depth);
  const lang = useLZ((s) => s.lang);
  const focused = useLZ((s) => s.focusedNode);
  const p = pathFor(ui.mode);
  const cap = p.st.find((s) => s.id === ui.capId) ?? p.st[0]!;
  const zShow = ui.zOpen ?? depth === 'advanced';
  useEffect(() => {
    if (focused === 'L08.z-scheme') useL08.getState().setZOpen(true);
  }, [focused]);
  useEffect(() => {
    useL08.setState({ paused: useLZ.getState().reducedMotion });
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 pt-14 text-slate-100">
      <div className="flex items-start justify-between gap-2">
        <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto">
          <div className="flex flex-wrap gap-2">
            <button className={btn} aria-pressed={!ui.paused} onClick={() => ui.setPaused(!ui.paused)} aria-label={tx(ui.paused ? S.play : S.pause, lang)}>{ui.paused ? '▶︎' : '⏸︎'} <T v={ui.paused ? S.play : S.pause} /></button>
            <button className={btn} aria-pressed={ui.follow} onClick={() => ui.setFollow(!ui.follow)}>🎯 <T v={ui.follow ? S.stopFollow : S.follow} /></button>
            <button className={btn} aria-pressed={ui.mode === 'cyclic'} onClick={() => ui.setMode(ui.mode === 'cyclic' ? 'linear' : 'cyclic')} aria-label={tx(S.cyclic, lang)}>
              ⟳ <T v={ui.mode === 'cyclic' ? S.cyclic : S.linear} /> <span className="text-[10px] text-slate-400">({tx(S.adv, lang)})</span>
            </button>
            <button className={btn} aria-pressed={zShow} onClick={() => ui.setZOpen(!zShow)}>Z <T v={S.z} /></button>
          </div>
          <div className="w-[min(21rem,88vw)] rounded-xl border border-white/10 bg-slate-900/75 p-2 text-sm backdrop-blur">
            <div className="text-[11px] uppercase tracking-wide text-cyan-300"><T v={S.now} /></div>
            <div className="font-medium text-cyan-100"><T v={cap.name} /></div>
            <div className="text-xs text-slate-300"><T v={cap.act} /></div>
            {ui.mode === 'cyclic' && <div className="mt-1 text-xs text-amber-300"><T v={S.cycNote} /></div>}
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <PhGauge />
          <div className="pointer-events-none flex gap-3 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-1.5 text-xs backdrop-blur" dir="ltr">
            <span className="text-amber-300">ATP <b>{ui.atp}</b></span>
            <span className="text-fuchsia-300">NADPH <b>{ui.nadph}</b></span>
            <span className="text-rose-300">O₂ <b>{ui.o2}</b></span>
          </div>
          {depth === 'advanced' && ui.mode === 'linear' && <div className="max-w-44 rounded-lg bg-slate-900/70 p-1.5 text-[10px] text-slate-300"><T v={S.ratio} /></div>}
        </div>
      </div>
      <div className="flex flex-col gap-1">
        {zShow && <div className="mb-14"><ZScheme /></div>}
        <div className="text-[10px] text-slate-500"><T v={S.note} /></div>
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
