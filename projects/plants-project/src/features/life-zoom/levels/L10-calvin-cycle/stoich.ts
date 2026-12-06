/**
 * PURE LOGIC (no React / three): the Calvin-cycle bookkeeping that drives the "Step through the cycle" controller.
 * Carbon is conserved at every step:  5·RuBP + 6·C6 + 3·(PGA + BPG + G3P) + 3·exported  =  15 + CO₂ fixed.
 */
import type { Bi } from '../../core/types';

export type Phase = 'start' | 'fixation' | 'reduction' | 'regeneration' | 'output';
export type StepKind = 'intro' | 'fix' | 'split' | 'phos' | 'reduce' | 'export' | 'regen' | 'glucose';

export interface Pools {
  rubp: number; // 5C
  c6: number; // 6C unstable intermediate
  pga: number; // 3C
  bpg: number; // 3C (1,3-bisphosphoglycerate)
  g3p: number; // 3C (in the cycle)
  exported: number; // G3P that left the cycle (3C each)
  co2Fixed: number; // cumulative CO₂ fixed
  atp: number; // cumulative ATP used
  nadph: number; // cumulative NADPH used
  glucose: number; // hexose made from two exported G3P
}

export interface StepDef {
  id: string;
  index: number;
  kind: StepKind;
  phase: Phase;
  /** which CO₂ (1–3) this step belongs to; 0 = not a per-CO₂ step */
  turn: 0 | 1 | 2 | 3;
  title: Bi;
  text: Bi;
  /** ATP / NADPH consumed in THIS step (drives the carrier animation) */
  atpNow: number;
  nadphNow: number;
  /** node highlighted in the scene */
  nodeId: string;
  pools: Pools;
}

export const PHASE_LABEL: Record<Phase, Bi> = {
  start: { en: 'Start', ur: 'آغاز' },
  fixation: { en: 'Fixation', ur: 'تثبیت (فکسیشن)' },
  reduction: { en: 'Reduction', ur: 'تخفیف (ریڈکشن)' },
  regeneration: { en: 'Regeneration', ur: 'دوبارہ تیاری (ری جنریشن)' },
  output: { en: 'Output', ur: 'حاصل (آؤٹ پٹ)' },
};

export const carbonsInCycle = (p: Pools) => 5 * p.rubp + 6 * p.c6 + 3 * (p.pga + p.bpg + p.g3p);
export const carbonsExported = (p: Pools) => 3 * p.exported;
export const carbonsTotal = (p: Pools) => carbonsInCycle(p) + carbonsExported(p);
export const carbonsExpected = (p: Pools) => 15 + p.co2Fixed;

const ZERO: Pools = { rubp: 3, c6: 0, pga: 0, bpg: 0, g3p: 0, exported: 0, co2Fixed: 0, atp: 0, nadph: 0, glucose: 0 };

function build(): StepDef[] {
  const out: StepDef[] = [];
  let p: Pools = { ...ZERO };
  const push = (s: Omit<StepDef, 'index' | 'pools'>, next: Pools) => {
    p = next;
    out.push({ ...s, index: out.length, pools: { ...p } });
  };

  push(
    {
      id: 'start', kind: 'intro', phase: 'start', turn: 0, atpNow: 0, nadphNow: 0, nodeId: 'L10.rubp',
      title: { en: 'Start: 3 RuBP in the stroma', ur: 'آغاز: سٹروما میں 3 RuBP' },
      text: {
        en: 'Three RuBP molecules (5 carbons each = 15 C) wait beside RuBisCO. We will feed in three CO₂, one at a time, and count every carbon.',
        ur: 'رُوبِسکو کے قریب تین RuBP سالمے ہیں (ہر ایک میں 5 کاربن، کل 15 C)۔ اب ہم تین CO₂ ایک ایک کر کے داخل کریں گے اور ہر کاربن گنیں گے۔',
      },
    },
    p,
  );

  for (const t of [1, 2, 3] as const) {
    const n = (label: string) => `${label}${t}`;
    push(
      {
        id: n('fix'), kind: 'fix', phase: 'fixation', turn: t, atpNow: 0, nadphNow: 0, nodeId: 'L10.co2-fixation',
        title: { en: `CO₂ #${t} is fixed`, ur: `CO₂ نمبر ${t} کی تثبیت` },
        text: {
          en: `RuBisCO attaches CO₂ #${t} (1 C) to RuBP (5 C) → one unstable 6-carbon intermediate. 5 + 1 = 6 carbons.`,
          ur: `رُوبِسکو CO₂ نمبر ${t} (1 C) کو RuBP (5 C) سے جوڑتا ہے۔ نتیجہ ایک غیر مستحکم 6 کاربنی مرکب ہے۔ 5 + 1 = 6 کاربن۔`,
        },
      },
      { ...p, rubp: p.rubp - 1, c6: p.c6 + 1, co2Fixed: p.co2Fixed + 1 },
    );
    push(
      {
        id: n('split'), kind: 'split', phase: 'fixation', turn: t, atpNow: 0, nadphNow: 0, nodeId: 'L10.pga-3',
        title: { en: 'The 6C splits into 2 × 3-PGA', ur: '6C مرکب ٹوٹ کر 2 × 3-PGA بنتا ہے' },
        text: {
          en: 'The 6C intermediate splits at once into two 3-PGA (3 C each). 6 = 3 + 3. The new carbon from CO₂ is the carboxyl carbon of one 3-PGA (violet).',
          ur: '6 کاربنی مرکب فوراً دو 3-PGA (ہر ایک 3 C) میں ٹوٹ جاتا ہے۔ 6 = 3 + 3۔ CO₂ سے آنے والا نیا کاربن ایک 3-PGA کا کاربوکسل کاربن ہے (بنفشی)۔',
        },
      },
      { ...p, c6: p.c6 - 1, pga: p.pga + 2 },
    );
    push(
      {
        id: n('phos'), kind: 'phos', phase: 'reduction', turn: t, atpNow: 2, nadphNow: 0, nodeId: 'L10.atp-use',
        title: { en: '2 ATP → 2 × 1,3-BPG', ur: '2 ATP ← 2 × 1,3-BPG' },
        text: {
          en: 'Each 3-PGA gets a phosphate from ATP (ATP → ADP) and becomes 1,3-bisphosphoglycerate. Still 3 C each; 2 ATP used.',
          ur: 'ہر 3-PGA کو ATP سے فاسفیٹ ملتا ہے (ATP → ADP) اور وہ 1,3-بائی فاسفوگلیسریٹ بن جاتا ہے۔ کاربن اب بھی 3 C ہی ہیں؛ 2 ATP صرف ہوئے۔',
        },
      },
      { ...p, pga: p.pga - 2, bpg: p.bpg + 2, atp: p.atp + 2 },
    );
    push(
      {
        id: n('reduce'), kind: 'reduce', phase: 'reduction', turn: t, atpNow: 0, nadphNow: 2, nodeId: 'L10.nadph-use',
        title: { en: '2 NADPH → 2 × G3P', ur: '2 NADPH ← 2 × G3P' },
        text: {
          en: 'NADPH donates electrons (NADPH → NADP⁺); each 1,3-BPG loses a phosphate and is reduced to G3P (a triose phosphate). 2 NADPH used.',
          ur: 'NADPH الیکٹران دیتا ہے (NADPH → NADP⁺)؛ ہر 1,3-BPG ایک فاسفیٹ کھو کر تخفیف پاتا ہے اور G3P (ٹرائیوز فاسفیٹ) بنتا ہے۔ 2 NADPH صرف ہوئے۔',
        },
      },
      { ...p, bpg: p.bpg - 2, g3p: p.g3p + 2, nadph: p.nadph + 2 },
    );
  }

  push(
    {
      id: 'export', kind: 'export', phase: 'regeneration', turn: 0, atpNow: 0, nadphNow: 0, nodeId: 'L10.g3p',
      title: { en: '1 of 6 G3P leaves = the net gain', ur: '6 میں سے 1 G3P باہر نکلتا ہے = خالص حاصل' },
      text: {
        en: '3 CO₂ gave 6 G3P (18 C). One G3P (3 C) is exported for sugar, starch… = the 3 carbons gained. The other 5 G3P (15 C) stay.',
        ur: '3 CO₂ سے 6 G3P (18 C) بنے۔ ایک G3P (3 C) شکر، نشاستہ وغیرہ بنانے کے لیے باہر جاتا ہے = وہی 3 کاربن جو حاصل ہوئے۔ باقی 5 G3P (15 C) سائیکل میں رہتے ہیں۔',
      },
    },
    { ...p, g3p: p.g3p - 1, exported: p.exported + 1 },
  );
  push(
    {
      id: 'regen', kind: 'regen', phase: 'regeneration', turn: 0, atpNow: 3, nadphNow: 0, nodeId: 'L10.rubp-regeneration',
      title: { en: '5 G3P → 3 RuBP (uses 3 ATP)', ur: '5 G3P ← 3 RuBP (3 ATP صرف)' },
      text: {
        en: '5 × 3 C = 15 C are rearranged (3C, 4C, 5C, 6C, 7C sugar phosphates) into 3 × 5 C RuBP; 3 ATP drive it. The cycle is ready to start again.',
        ur: '5 × 3 C = 15 C کو ازسرِ نو ترتیب دیا جاتا ہے (3C، 4C، 5C، 6C، 7C شکری فاسفیٹ) اور 3 × 5 C RuBP بنتے ہیں؛ 3 ATP توانائی دیتے ہیں۔ سائیکل دوبارہ شروع کے لیے تیار ہے۔',
      },
    },
    { ...p, g3p: 0, rubp: 3, atp: p.atp + 3 },
  );
  push(
    {
      id: 'glucose', kind: 'glucose', phase: 'output', turn: 0, atpNow: 0, nadphNow: 0, nodeId: 'L10.glucose-synthesis',
      title: { en: '6 turns → 1 glucose', ur: '6 چکر ← 1 گلوکوز' },
      text: {
        en: 'Run the whole 3-CO₂ round once more: 6 CO₂ → 2 net G3P → 1 glucose (C₆H₁₂O₆) = 18 ATP + 12 NADPH. 6 carbons in = 6 carbons out.',
        ur: 'تین CO₂ والا پورا دور ایک بار اور دہرائیں: 6 CO₂ ← 2 خالص G3P ← 1 گلوکوز (C₆H₁₂O₆) = 18 ATP + 12 NADPH۔ 6 کاربن اندر = 6 کاربن باہر۔',
      },
    },
    { rubp: 3, c6: 0, pga: 0, bpg: 0, g3p: 0, exported: 2, co2Fixed: 6, atp: 18, nadph: 12, glucose: 1 },
  );
  return out;
}

export const STEPS: StepDef[] = build();
export const LAST_STEP = STEPS.length - 1;
/** Steps used by the endless "live" loop (skips the intro and the glucose summary). */
export const LIVE_FIRST = 1;
export const LIVE_LAST = STEPS.findIndex((s) => s.id === 'regen');
export const stepAt = (i: number) => STEPS[Math.max(0, Math.min(LAST_STEP, i))] as StepDef;
