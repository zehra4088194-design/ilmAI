/**
 * L08 simulation core (no React). Two electron paths (linear / cyclic), event hooks, proton-gradient book-keeping,
 * ATP-synthase rotor, and the tiny local store used by the DOM overlay.
 *
 * Stoichiometry used (docs/SCIENCE_RULES.md):
 *   2H₂O → O₂ + 4H⁺ + 4e⁻ (OEC, 4 photons at PSII per O₂)  ·  b₆f (Q-cycle) pumps ≈ 2 H⁺ per e⁻
 *   ⇒ linear flow ≈ 3 H⁺ per e⁻  ·  chloroplast ATP synthase c₁₄ ring: 14 H⁺ per 3 ATP (≈ 4.7 H⁺/ATP)
 *   2 e⁻ + NADP⁺ + H⁺ → NADPH.
 */
import { create } from 'zustand';
import type { Bi, Vec3 } from '../../core/types';
import { Fx } from './fx';
import { MEM_BOT, MEM_TOP, POS, ST } from './layout';

export type FlowMode = 'linear' | 'cyclic';
type Kind = 'move' | 'jump' | 'diffuse';

export interface Station {
  id: string;
  /** short Latin symbol drawn on the Z-scheme ('' = no label) */
  sym: string;
  name: Bi;
  act: Bi;
  /** complex key to light up */
  cx: string;
  w: Vec3;
  via?: Vec3[];
  /** approximate midpoint potential E°′ (V), typical textbook values */
  E: number;
  /** Z-scheme x (0–100) */
  x: number;
  dur: number;
  kind: Kind;
}

const bi = (en: string, ur: string): Bi => ({ en, ur });
const st = (
  id: string, sym: string, name: Bi, act: Bi, cx: string, w: Vec3, E: number, x: number, dur: number, kind: Kind, via?: Vec3[],
): Station => ({ id, sym, name, act, cx, w, E, x, dur, kind, via });

const OEC = st('oec', 'H₂O', bi('Water at the oxygen-evolving complex', 'آکسیجن خارج کرنے والے مرکب پر پانی'),
  bi('Water is split: 2H₂O → O₂ + 4H⁺ + 4e⁻', 'پانی ٹوٹتا ہے: 2H₂O → O₂ + 4H⁺ + 4e⁻'), 'oec', ST.oec, 0.82, 4, 0, 'move');
const P680 = st('p680', 'P680', bi('P680 — reaction centre of PSII', 'P680 — فوٹو سسٹم II کا تعاملی مرکز'),
  bi('P680⁺ takes the electron from water (via a tyrosine)', 'P680⁺ پانی سے (ٹائروسین کے ذریعے) الیکٹران لیتا ہے'), 'psii', ST.p680, 1.0, 14, 0.8, 'move');
const P680X = st('p680x', 'P680*', bi('P680* — excited by a photon', 'P680* — فوٹان سے برانگیختہ'),
  bi('A photon (via LHCII/antenna) lifts the electron to a high energy level', 'فوٹان (LHCII/اینٹینا کے ذریعے) الیکٹران کو بلند توانائی سطح پر پہنچاتا ہے'), 'psii', ST.p680, -0.7, 14, 0.5, 'jump');
const PHEO = st('pheo', 'Pheo', bi('Pheophytin', 'فیوفائٹن'),
  bi('First electron acceptor of PSII (charge separation)', 'PSII کا پہلا الیکٹران قبول کنندہ (چارج علیحدگی)'), 'psii', ST.pheo, -0.6, 22, 0.45, 'move');
const QA = st('qa', 'Q_A', bi('Bound plastoquinone QA', 'بندھا ہوا پلاسٹوکوئنون QA'),
  bi('Passes the electron on to QB', 'الیکٹران آگے QB کو دیتا ہے'), 'psii', ST.qa, -0.1, 29, 0.5, 'move');
const QB = st('qb', 'PQ', bi('Plastoquinone QB → PQH₂', 'پلاسٹوکوئنون QB → PQH₂'),
  bi('QB collects 2e⁻ and 2H⁺ (from the stroma) and leaves as PQH₂', 'QB دو الیکٹران اور (سٹروما سے) دو H⁺ لے کر PQH₂ بن کر نکلتا ہے'), 'pq', ST.qb, 0.1, 35, 0.5, 'move');
const QO = st('qo', '', bi('PQH₂ diffusing through the lipid to b₆f', 'PQH₂ لپڈ میں تیر کر b₆f تک'),
  bi('Mobile carrier — moves freely inside the membrane', 'متحرک کیریئر — جھلی کے اندر آزادانہ حرکت'), 'pq', ST.qo, 0.1, 42, 2.4, 'diffuse', [[-3.3, -0.2, 0.85], [-2.2, 0.1, 0.85]]);
const CYTF = st('cytf', 'b₆f', bi('Cytochrome b₆f', 'سائٹوکروم b₆f'),
  bi('Electron passes through; H⁺ are pumped into the lumen (Q-cycle)', 'الیکٹران گزرتا ہے؛ H⁺ لیومن میں پمپ ہوتے ہیں (Q-سائیکل)'), 'b6f', ST.cytf, 0.35, 49, 0.7, 'move');
const PC1 = st('pc1', 'PC', bi('Plastocyanin picks up the electron', 'پلاسٹوسائنن الیکٹران اٹھاتا ہے'),
  bi('Copper protein in the lumen', 'لیومن میں موجود تانبے والی پروٹین'), 'pc', ST.pcB6f, 0.37, 55, 0.5, 'move');
const PC2 = st('pc2', '', bi('Plastocyanin diffusing in the lumen to PSI', 'پلاسٹوسائنن لیومن میں PSI کی طرف'),
  bi('Soluble carrier — delivers the electron to PSI', 'گھلنشیل کیریئر — الیکٹران PSI تک پہنچاتا ہے'), 'pc', ST.pcPsi, 0.37, 61, 2.0, 'diffuse', [[0.8, 2.25, 0.55], [2.0, 2.15, 0.55]]);
const P700 = st('p700', 'P700', bi('P700 — reaction centre of PSI', 'P700 — فوٹو سسٹم I کا تعاملی مرکز'),
  bi('P700⁺ is refilled by plastocyanin', 'P700⁺ کو پلاسٹوسائنن الیکٹران دے کر پُر کرتا ہے'), 'psi', ST.p700, 0.45, 67, 0.5, 'move');
const P700X = st('p700x', 'P700*', bi('P700* — excited by a second photon', 'P700* — دوسرے فوٹان سے برانگیختہ'),
  bi('A second photon re-energises the electron (even higher than PSII)', 'دوسرا فوٹان الیکٹران کو دوبارہ توانائی دیتا ہے (PSII سے بھی بلند)'), 'psi', ST.p700, -1.3, 67, 0.5, 'jump');
const A0 = st('a0', 'A₀', bi('A₀ (chlorophyll acceptor)', 'A₀ (کلوروفل قبول کنندہ)'),
  bi('Very fast charge separation inside PSI', 'PSI کے اندر نہایت تیز چارج علیحدگی'), 'psi', ST.a0, -1.0, 72, 0.35, 'move');
const A1 = st('a1', 'A₁', bi('A₁ (phylloquinone)', 'A₁ (فائلوکوئنون)'),
  bi('Electron relayed down the PSI chain', 'الیکٹران PSI زنجیر میں آگے بڑھتا ہے'), 'psi', ST.a1, -0.8, 76, 0.35, 'move');
const FES = st('fes', 'FeS', bi('Iron–sulfur clusters (FX, FA, FB)', 'آئرن–سلفر کلسٹرز (FX, FA, FB)'),
  bi('Last carriers on the stromal side of PSI', 'PSI کے سٹروما والے رخ پر آخری کیریئر'), 'psi', ST.fes, -0.55, 80, 0.5, 'move');
const FD1 = st('fd1', 'Fd', bi('Ferredoxin picks up the electron', 'فیریڈاکسن الیکٹران لیتا ہے'),
  bi('Small iron–sulfur protein in the stroma', 'سٹروما میں چھوٹی آئرن–سلفر پروٹین'), 'fd', ST.fdPsi, -0.43, 85, 0.55, 'move');
const FD2 = st('fd2', '', bi('Ferredoxin diffusing to FNR', 'فیریڈاکسن FNR کی طرف'),
  bi('Soluble carrier in the stroma', 'سٹروما میں گھلنشیل کیریئر'), 'fd', ST.fdFnr, -0.43, 90, 1.3, 'diffuse', [[4.4, -2.25, 0.65]]);
const FNR = st('fnr', 'FNR', bi('FNR (ferredoxin–NADP⁺ reductase)', 'FNR (فیریڈاکسن–NADP⁺ ریڈکٹیز)'),
  bi('Flavin enzyme collects two electrons', 'فلیوِن خامرہ دو الیکٹران جمع کرتا ہے'), 'fnr', ST.fdFnr, -0.35, 94, 0.5, 'move');
const NADPH = st('nadph', 'NADPH', bi('NADP⁺ → NADPH', 'NADP⁺ → NADPH'),
  bi('2e⁻ + H⁺ + NADP⁺ → NADPH, sent to the Calvin cycle', '2e⁻ + H⁺ + NADP⁺ → NADPH، کیلون سائیکل کو بھیجا جاتا ہے'), 'fnr', ST.nadph, -0.32, 98, 0.6, 'move');

// cyclic-only stations
const FDC = st('fdc', '', bi('Ferredoxin returns to the membrane (PGR5/PGRL1 or NDH route)', 'فیریڈاکسن جھلی کی طرف واپس (PGR5/PGRL1 یا NDH راستہ)'),
  bi('Electrons are handed to plastoquinone instead of NADP⁺', 'الیکٹران NADP⁺ کے بجائے پلاسٹوکوئنون کو دیے جاتے ہیں'), 'fd', ST.pqQi, 0.1, 42, 2.6, 'diffuse', [[2.4, -1.5, 0.8], [0.9, -1.0, 0.8]]);
const QOC = st('qoc', 'PQ', bi('PQH₂ at b₆f', 'b₆f پر PQH₂'),
  bi('Re-enters the Q-cycle', 'دوبارہ Q-سائیکل میں داخل'), 'pq', ST.qo, 0.1, 44, 0.7, 'move');
const CYTFC = { ...CYTF, dur: 0.8 } as Station;

export interface PathDef {
  mode: FlowMode;
  st: Station[];
  cum: number[];
  total: number;
  polys: Vec3[][];
  lens: number[][];
  events: { t: number; name: string }[];
  carrier: { pq: number; pc: number; fd: number };
}

function build(mode: FlowMode, sts: Station[], evs: [string, number, number][], carrier: PathDef['carrier']): PathDef {
  const cum: number[] = [0];
  for (let i = 1; i < sts.length; i++) cum[i] = cum[i - 1]! + sts[i]!.dur;
  const polys: Vec3[][] = [[]];
  const lens: number[][] = [[0]];
  for (let i = 1; i < sts.length; i++) {
    const pts = [sts[i - 1]!.w, ...(sts[i]!.via ?? []), sts[i]!.w];
    const l = [0];
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1]!, b = pts[k]!;
      l[k] = l[k - 1]! + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    }
    polys[i] = pts;
    lens[i] = l;
  }
  const total = cum[cum.length - 1]!;
  const events = evs.map(([name, i, off]) => ({ name, t: Math.max(0, Math.min(total, cum[i]! + off)) })).sort((a, b) => a.t - b.t);
  return { mode, st: sts, cum, total, polys, lens, events, carrier };
}

export const LINEAR: PathDef = build(
  'linear',
  [OEC, P680, P680X, PHEO, QA, QB, QO, CYTF, PC1, PC2, P700, P700X, A0, A1, FES, FD1, FD2, FNR, NADPH],
  [['oec', 0, 0], ['photonA', 2, -0.95], ['flashA', 2, 0], ['pqUp', 5, 0], ['pump', 7, 0], ['photonB', 11, -0.95], ['flashB', 11, 0], ['fnr', 17, 0], ['nadph', 18, 0]],
  { pq: 6, pc: 9, fd: 16 },
);
export const CYCLIC: PathDef = build(
  'cyclic',
  [P700, P700X, A0, A1, FES, FD1, FDC, QOC, CYTFC, PC1, PC2, P700],
  [['photonB', 1, -0.95], ['flashB', 1, 0], ['pump', 8, 0]],
  { pq: 7, pc: 10, fd: 6 },
);
export const pathFor = (m: FlowMode) => (m === 'cyclic' ? CYCLIC : LINEAR);

/* ---------- path evaluation ---------- */
export interface PathPoint { x: number; y: number; z: number; E: number; sx: number; seg: number; f: number }
export const newPoint = (): PathPoint => ({ x: 0, y: 0, z: 0, E: 0, sx: 0, seg: 0, f: 0 });
const smooth = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t);

export function samplePoly(pts: Vec3[], lens: number[], f: number, out: PathPoint) {
  const total = lens[lens.length - 1]! || 1;
  const d = Math.min(1, Math.max(0, f)) * total;
  let k = 1;
  while (k < lens.length - 1 && d > lens[k]!) k++;
  const a = pts[k - 1]!, b = pts[k]!;
  const seglen = lens[k]! - lens[k - 1]! || 1;
  const t = (d - lens[k - 1]!) / seglen;
  out.x = a[0] + (b[0] - a[0]) * t;
  out.y = a[1] + (b[1] - a[1]) * t;
  out.z = a[2] + (b[2] - a[2]) * t;
}

export function evalPath(p: PathDef, age: number, phase: number, out: PathPoint) {
  const a = Math.min(p.total, Math.max(0, age));
  let i = 1;
  while (i < p.st.length - 1 && a > p.cum[i]!) i++;
  const s = p.st[i]!, prev = p.st[i - 1]!;
  const f = Math.min(1, Math.max(0, (a - p.cum[i - 1]!) / (s.dur || 1)));
  const e = s.kind === 'jump' ? easeOut(f) : smooth(f);
  samplePoly(p.polys[i]!, p.lens[i]!, e, out);
  if (s.kind === 'diffuse') {
    const wob = 0.09 * Math.sin(Math.PI * f) * Math.sin(phase + f * 11);
    out.y += wob;
    out.z += wob * 0.8;
  }
  out.E = prev.E + (s.E - prev.E) * e;
  out.sx = prev.x + (s.x - prev.x) * e;
  out.seg = i;
  out.f = f;
}

/** station whose caption best describes the electron right now */
export function captionStation(p: PathDef, seg: number, f: number): Station {
  const s = p.st[seg]!;
  if (s.kind === 'diffuse' || s.kind === 'jump') return s;
  return f < 0.5 ? p.st[seg - 1]! : s;
}

/* ---------- shared mutable state (read by scene parts every frame) ---------- */
export const NE = 6;
const DH = 1 / 14; // one H⁺ moves the lumen "fill" by 1/14 (≈ one c-ring turn fills it)
const JA_MAX = 1.6;
export const DEG_PER_H = 360 / 14; // c₁₄ ring
export const GLOWS = ['psii', 'oec', 'pq', 'b6f', 'pc', 'psi', 'fd', 'fnr', 'atp'] as const;

export const live = {
  L: 0.3,
  ringAngle: 0,
  ringTarget: 0,
  atpCross: 0,
  atpAcc: 0,
  atp: 0,
  nadph: 0,
  o2: 0,
  eCount: 0,
  o2phase: 0,
  nadphPar: 0,
  age: new Float32Array(NE),
  pts: Array.from({ length: NE }, newPoint),
  glow: Object.fromEntries(GLOWS.map((g) => [g, 0])) as Record<string, number>,
  cap: LINEAR.st[0]!,
  mode: 'linear' as FlowMode,
  speed: 1,
  push: 0,
};

export function resetLive(mode: FlowMode = 'linear') {
  live.L = 0.3; live.ringAngle = 0; live.ringTarget = 0; live.atpCross = 0; live.atpAcc = 0;
  live.atp = 0; live.nadph = 0; live.o2 = 0; live.eCount = 0; live.o2phase = 0; live.nadphPar = 0;
  for (const g of GLOWS) live.glow[g] = 0;
  setPhases(mode);
}
export function setPhases(mode: FlowMode) {
  const p = pathFor(mode);
  live.mode = mode;
  for (let k = 0; k < NE; k++) live.age[k] = (k * p.total) / NE;
}

/* ---------- local UI store (DOM overlay) ---------- */
export interface L08UI {
  mode: FlowMode;
  paused: boolean;
  follow: boolean;
  zOpen: boolean | null;
  capId: string;
  mx: number;
  my: number;
  pHl: number;
  pHs: number;
  atp: number;
  nadph: number;
  o2: number;
  setMode: (m: FlowMode) => void;
  setPaused: (b: boolean) => void;
  setFollow: (b: boolean) => void;
  setZOpen: (b: boolean | null) => void;
}
export const useL08 = create<L08UI>((set) => ({
  mode: 'linear', paused: false, follow: false, zOpen: null, capId: 'oec', mx: 4, my: 0.82,
  pHl: 6.6, pHs: 7.7, atp: 0, nadph: 0, o2: 0,
  setMode: (mode) => { setPhases(mode); set({ mode }); },
  setPaused: (paused) => set({ paused }),
  setFollow: (follow) => set({ follow }),
  setZOpen: (zOpen) => set({ zOpen }),
}));

/** textbook-style pH values driven by the lumen "fill" L (0…1): lumen 7.8 → 4.5, stroma 7.5 → 8.0 */
export const lumenPH = (L: number) => 7.8 - 3.3 * L;
export const stromaPH = (L: number) => 7.5 + 0.5 * L;

/* ---------- events ---------- */
const GOLD = '#fde68a';
const H_COL = '#fb923c';
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const TAG_LUMEN_H = 1;
export const TAG_ATP_IN = 2;
export const TAG_ATP_ORBIT = 3;
const RING_R = 0.5;

function photon(fx: Fx, target: Vec3, viaAntenna?: Vec3) {
  if (viaAntenna) {
    const s: Vec3 = [viaAntenna[0] - 3, 7.2, viaAntenna[2] + 3.5];
    fx.lerp(s, viaAntenna, 0.45, GOLD, 0.055, { linear: true, stretch: 3, halo: 0.5 });
    fx.lerp(viaAntenna, target, 0.5, '#fde047', 0.075, { delay: 0.45, wob: 0.05, halo: 0.6 });
  } else {
    const s: Vec3 = [target[0] - 3, 7.2, target[2] + 3.5];
    fx.lerp(s, target, 0.95, GOLD, 0.055, { linear: true, stretch: 3, halo: 0.5 });
  }
}
function sparks(fx: Fx, at: Vec3, col: string, n = 7, speed = 1.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, b = Math.random() * 3.14 - 1.57;
    fx.drift(at, [Math.cos(a) * Math.cos(b) * speed, Math.sin(b) * speed, Math.sin(a) * Math.cos(b) * speed], 0.7, col, 0.035, 3, { halo: 0.4 });
  }
}

function handle(name: string, fx: Fx) {
  const G = live.glow;
  switch (name) {
    case 'oec': {
      live.eCount++;
      live.o2phase = (live.o2phase + 1) % 4;
      G.oec = 1;
      fx.lerp([ST.oec[0], ST.oec[1] + 0.2, ST.oec[2]], [ST.oec[0] + rnd(-1.4, 1.4), rnd(2.6, 3.8), rnd(-1, 1)], 1.9, H_COL, 0.07, { tag: TAG_LUMEN_H, wob: 0.08 });
      if (live.eCount % 2 === 1) fx.lerp([ST.oec[0] + rnd(-0.6, 0.6), 4.4, rnd(-0.3, 0.6)], [ST.oec[0], ST.oec[1] + 0.15, ST.oec[2]], 1.4, '#60a5fa', 0.085);
      if (live.o2phase === 0) {
        live.o2++;
        for (const dx of [-0.09, 0.09]) fx.drift([ST.oec[0] + dx, ST.oec[1] + 0.3, ST.oec[2] + 0.3], [0.1, 0.9, 0.5], 3.4, '#fb7185', 0.1, 0.5, { wob: 0.04, halo: 0.35 });
      }
      break;
    }
    case 'photonA':
      photon(fx, [ST.p680[0], ST.p680[1] + 0.1, ST.p680[2] + 0.3], Math.random() < 0.6 ? [POS.lhcii1[0], 0.45, POS.lhcii1[2] + 0.3] : undefined);
      break;
    case 'flashA':
      G.psii = 1;
      sparks(fx, [ST.p680[0], ST.p680[1], ST.p680[2] + 0.45], GOLD);
      break;
    case 'pqUp':
      G.pq = 1;
      fx.lerp([ST.qb[0] + rnd(-0.6, 0.6), MEM_BOT - 2.2, ST.qb[2] + rnd(-0.2, 0.3)], [ST.qb[0], ST.qb[1] - 0.05, ST.qb[2]], 1.1, H_COL, 0.06);
      break;
    case 'pump': {
      G.b6f = 1;
      for (let i = 0; i < 2; i++) fx.lerp([-0.6 + rnd(-0.2, 0.2), 0.45, 0.35], [rnd(-1.8, 1.4), rnd(2.4, 3.6), rnd(-1, 1)], 2.0, H_COL, 0.07, { tag: TAG_LUMEN_H, wob: 0.08, delay: i * 0.25 });
      fx.lerp([ST.pqQi[0] + rnd(-0.4, 0.4), MEM_BOT - 2.0, 0.6], [ST.pqQi[0], ST.pqQi[1], ST.pqQi[2]], 1.2, H_COL, 0.06);
      break;
    }
    case 'photonB':
      photon(fx, [ST.p700[0], ST.p700[1] + 0.1, ST.p700[2] + 0.3], Math.random() < 0.5 ? [POS.lhci[0], 0.5, POS.lhci[2] + 0.4] : undefined);
      break;
    case 'flashB':
      G.psi = 1;
      sparks(fx, [ST.p700[0], ST.p700[1], ST.p700[2] + 0.5], GOLD);
      break;
    case 'fnr':
      G.fnr = 1;
      live.nadphPar++;
      if (live.nadphPar % 2 === 0) fx.lerp([POS.fnr[0] + rnd(-0.5, 0.8), MEM_BOT - 2.8, 0.6], [ST.fdFnr[0], ST.fdFnr[1] - 0.2, ST.fdFnr[2]], 1.2, H_COL, 0.06);
      break;
    case 'nadph':
      if (live.nadphPar % 2 === 0) {
        live.nadph++;
        for (let i = 0; i < 6; i++) fx.drift([ST.nadph[0], ST.nadph[1], ST.nadph[2]], [rnd(-0.5, 0.5), rnd(-0.9, -0.2), rnd(-0.3, 0.5)], 2.6, '#d946ef', 0.07, 1.2, { halo: 0.5 });
      }
      break;
  }
}

function atpProton(fx: Fx) {
  const c = POS.atpRing;
  const aIn = 0.5;
  const ex = c[0] + RING_R * Math.cos(aIn), ez = c[2] + RING_R * Math.sin(aIn);
  fx.lerp([c[0] + 0.9, MEM_TOP + 1.7, c[2] + 0.2], [ex, 0.28, ez], 0.55, H_COL, 0.065, { tag: TAG_ATP_IN, ctrl: [c[0] + 0.7, MEM_TOP + 0.5, c[2] + 0.3] });
}

function atpBurst(fx: Fx) {
  live.glow.atp = 1;
  live.atp++;
  const f1: Vec3 = [POS.atpRing[0], -2.55, POS.atpRing[2]];
  for (let i = 0; i < 2; i++) fx.lerp([f1[0] + rnd(-1.4, 1.4), f1[1] - rnd(0.5, 1.2), rnd(-0.8, 0.8)], [f1[0] + (i ? 0.3 : -0.3), f1[1] - 0.1, 0.45], 0.55, '#94a3b8', 0.05, { halo: 0.2 });
  sparks(fx, [f1[0], f1[1] - 0.2, 0.5], '#f59e0b', 9, 1.5);
  fx.lerp([f1[0], f1[1] - 0.2, 0.5], [f1[0] + rnd(-1.5, 1.2), f1[1] - rnd(1.4, 2.0), rnd(-0.6, 0.8)], 3.0, '#f59e0b', 0.1, { delay: 0.5, wob: 0.06, halo: 0.6 });
}

/* ---------- per-frame step ---------- */
export interface StepCtx { dt: number; activity: number; reduced: boolean; fx: Fx }

export function step({ dt, activity, reduced, fx }: StepCtx) {
  const ui = useL08.getState();
  const p = pathFor(live.mode);
  const on = activity > 0.03;
  const speed = ui.paused || !on ? 0 : (0.25 + 0.75 * activity) * (reduced ? 0.4 : 1);
  live.speed = speed;
  const d = dt * speed;

  /* electron packets */
  if (d > 0) {
    for (let k = 0; k < NE; k++) {
      const prev = live.age[k]!;
      let next = prev + d;
      const evs = p.events;
      if (next >= p.total) {
        for (const e of evs) if (e.t > prev) handle(e.name, fx);
        next -= p.total;
        for (const e of evs) if (e.t <= next) handle(e.name, fx);
      } else {
        for (const e of evs) if (e.t > prev && e.t <= next) handle(e.name, fx);
      }
      live.age[k] = next;
    }
  }
  for (let k = 0; k < NE; k++) evalPath(p, live.age[k]!, k * 1.7, live.pts[k]!);

  const tr = live.pts[0]!;
  live.cap = captionStation(p, tr.seg, tr.f);

  /* ATP synthase (needs light-activated enzyme + a gradient) */
  const gdt = ui.paused ? 0 : dt * (reduced ? 0.4 : 1);
  if (gdt > 0) {
    if (on) {
      live.atpAcc += JA_MAX * live.L * live.L * gdt;
      while (live.atpAcc >= 1) {
        live.atpAcc -= 1;
        atpProton(fx);
      }
    }
    live.L = Math.max(0, live.L - (on ? 0.006 : 0.03) * live.L * gdt); // slow leak (time-compressed)
  }

  fx.update(gdt);
  for (const tag of fx.finished) {
    if (tag === TAG_LUMEN_H) live.L = Math.min(1, live.L + DH);
    else if (tag === TAG_ATP_IN) {
      live.L = Math.max(0, live.L - DH);
      live.ringTarget += DEG_PER_H;
      const c = POS.atpRing;
      fx.ring(c, RING_R, 0.5, -(Math.PI * 2 - 0.95), 0.28, 0.1, 1.1, H_COL, 0.06, { tag: TAG_ATP_ORBIT });
    } else if (tag === TAG_ATP_ORBIT) {
      const c = POS.atpRing;
      const ang = 0.5 - (Math.PI * 2 - 0.95);
      fx.lerp([c[0] + RING_R * Math.cos(ang), 0.1, c[2] + RING_R * Math.sin(ang)], [c[0] - 0.55, MEM_BOT - 1.5, c[2] - 0.3], 1.1, H_COL, 0.06, { ctrl: [c[0] - 0.3, MEM_BOT, c[2] - 0.2] });
    }
  }

  /* rotor + ATP formation (3 ATP per 360°) */
  live.ringAngle += (live.ringTarget - live.ringAngle) * (1 - Math.exp(-4 * gdt));
  const crossed = Math.floor(live.ringAngle / 120);
  while (live.atpCross < crossed) {
    live.atpCross++;
    atpBurst(fx);
  }

  for (const g of GLOWS) live.glow[g] = live.glow[g]! * Math.exp(-2.2 * dt);

  /* throttled push to the DOM overlay */
  live.push += dt;
  if (live.push > 0.09) {
    live.push = 0;
    useL08.setState({
      mx: tr.sx, my: tr.E, capId: live.cap.id,
      pHl: lumenPH(live.L), pHs: stromaPH(live.L),
      atp: live.atp, nadph: live.nadph, o2: live.o2,
    });
  }
}
