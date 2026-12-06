/**
 * L09 simulation core (no React). One "electron journey" = 1 photon at PSII + 1 photon at PSI, scheduled up-front as
 * timed FX + callbacks (all in simulation time, so pause / slow-down / light level scale everything together).
 * 4 absorbed PSII photons make one O₂ (Kok cycle S₀→S₄); every 2 electrons reaching FNR make one NADPH.
 */
import { create } from 'zustand';
import type { Bi, Vec3 } from '../../core/types';
import { Fx } from './fx';
import { P } from './layout';

/* ---------------- spectra (approx., pigments in organic solvent; in the thylakoid peaks shift a few nm) ---------------- */
const g = (x: number, mu: number, s: number, h: number) => h * Math.exp(-0.5 * ((x - mu) / s) ** 2);
export const chlA = (l: number) => Math.min(1, g(l, 430, 15, 1) + g(l, 410, 12, 0.35) + g(l, 662, 10, 0.78) + g(l, 615, 14, 0.12));
export const chlB = (l: number) => Math.min(1, g(l, 453, 15, 1) + g(l, 642, 10, 0.55) + g(l, 595, 14, 0.1));
export const carot = (l: number) => Math.min(1, g(l, 425, 12, 0.5) + g(l, 450, 13, 0.85) + g(l, 478, 12, 1));
export const absorbance = (l: number) => 1 - (1 - chlA(l) * 0.95) * (1 - chlB(l) * 0.9) * (1 - carot(l) * 0.9);
export const pAbsorb = (l: number) => 0.06 + 0.94 * absorbance(l);

export function lambdaColor(l: number): string {
  let r = 0, gg = 0, b = 0;
  if (l < 440) { r = (440 - l) / 60; b = 1; } else if (l < 490) { gg = (l - 440) / 50; b = 1; } else if (l < 510) { gg = 1; b = (510 - l) / 20; }
  else if (l < 580) { r = (l - 510) / 70; gg = 1; } else if (l < 645) { r = 1; gg = (645 - l) / 65; } else { r = 1; }
  const f = l < 420 ? 0.45 + (0.55 * (l - 380)) / 40 : l > 700 ? 0.45 + (0.55 * (780 - l)) / 80 : 1;
  const h = (v: number) => Math.round(255 * Math.min(1, Math.max(0, v * f)) ** 0.8).toString(16).padStart(2, '0');
  return `#${h(r)}${h(gg)}${h(b)}`;
}
const WHITE_SET = [420, 430, 450, 470, 480, 500, 520, 550, 580, 610, 640, 662, 680];

/* ---------------- captions ---------------- */
const b = (en: string, ur: string): Bi => ({ en, ur });
export const STAGES: Record<string, Bi> = {
  idle: b('Light-reaction molecules at work', 'روشنی والے تعاملات کے مالیکیول عمل میں'),
  photon: b('A photon arrives', 'ایک فوٹان پہنچتا ہے'),
  reflect: b('Green light is mostly reflected — so leaves look green', 'سبز روشنی زیادہ تر منعکس ہو جاتی ہے — اسی لیے پتے سبز نظر آتے ہیں'),
  absorb: b('Chlorophyll absorbs the photon: an electron jumps to a higher energy level', 'کلوروفل فوٹان جذب کرتا ہے: الیکٹران اونچی توانائی سطح پر پہنچ جاتا ہے'),
  hop: b('Excitation energy hops between antenna chlorophylls toward P680', 'اینٹینا کلوروفل کے درمیان توانائی P680 کی طرف کودتی ہے'),
  charge: b('P680* gives its electron to pheophytin (charge separation)', 'P680* اپنا الیکٹران فیوفائٹن کو دیتا ہے (چارج علیحدگی)'),
  oec: b('Mn₄CaO₅ cluster gives an electron (via tyrosine Z) to refill P680⁺', 'Mn₄CaO₅ کلسٹر (ٹائروسین Z کے ذریعے) P680⁺ کو الیکٹران دیتا ہے'),
  o2: b('4th electron removed: O–O bond forms and O₂ is released', 'چوتھا الیکٹران نکلا: O–O بندھن بنا اور O₂ خارج ہوئی'),
  relay: b('Electron relay: plastoquinone → b₆f → plastocyanin → P700', 'الیکٹران کا سفر: پلاسٹوکوئنون ← b₆f ← پلاسٹوسائنن ← P700'),
  psi: b('A second photon excites P700; its electron races to ferredoxin', 'دوسرا فوٹان P700 کو برانگیختہ کرتا ہے؛ اس کا الیکٹران فیریڈاکسن کی طرف دوڑتا ہے'),
  fnr: b('Ferredoxin hands the electron to FNR (flavin)', 'فیریڈاکسن الیکٹران FNR (فلیوِن) کو دیتا ہے'),
  nadph: b('NADP⁺ + 2e⁻ + H⁺ → NADPH: a hydride (H⁻) jumps to the ring', 'NADP⁺ + 2e⁻ + H⁺ ← NADPH: ہائیڈرائیڈ (H⁻) چھلے پر منتقل ہوتا ہے'),
  protect: b('Too much light? A carotenoid safely quenches the dangerous excited state as heat', 'روشنی زیادہ ہو تو کیروٹینائڈ خطرناک برانگیختہ حالت کو حرارت بنا کر محفوظ طریقے سے بجھا دیتا ہے'),
};

/* ---------------- live state ---------------- */
export const NCHL = 11;
export const CHL_POS: Vec3[] = [P.hero, ...P.ant, P.p680A, P.p680B, P.pheo, P.p700A, P.p700B, P.a0];
export const live = {
  clock: 0, speed: 1, nextLaunch: 0.6, nextProtect: 20,
  q: [] as { t: number; fn: () => void }[],
  lambda: 662,
  glow: new Float32Array(NCHL),
  mode: new Uint8Array(NCHL), // 0 excited · 1 oxidised (P⁺) · 2 triplet · 3 anion (e⁻ on it)
  piTarget: 0, pi: 0,
  kok: { S: 0, j: -1, p: 1, dock: 1, o2Done: false },
  o2: 0, nadph: 0, photons: 0, absorbed: 0, parity: 0,
  nadMix: 0, nadH: 0, flav: 0, fd: 0, caro: 0, yz: 0, oecGlow: 0,
  stage: 'idle', push: 0,
};
export function resetLive() {
  live.clock = 0; live.nextLaunch = 0.6; live.nextProtect = 20; live.q.length = 0;
  live.glow.fill(0); live.mode.fill(0); live.pi = 0; live.piTarget = 0;
  Object.assign(live.kok, { S: 0, j: -1, p: 1, dock: 1, o2Done: false });
  live.o2 = 0; live.nadph = 0; live.photons = 0; live.absorbed = 0; live.parity = 0;
  live.nadMix = 0; live.nadH = 0; live.flav = 0; live.fd = 0; live.caro = 0; live.yz = 0; live.oecGlow = 0; live.stage = 'idle';
}

export interface L09UI {
  paused: boolean;
  view: string;
  stage: string;
  lambda: number;
  kokS: number;
  kokP: number;
  o2: number;
  nadph: number;
  photons: number;
  absorbed: number;
  setPaused: (b: boolean) => void;
  setView: (v: string) => void;
}
export const useL09 = create<L09UI>((set) => ({
  paused: false, view: 'all', stage: 'idle', lambda: 662, kokS: 0, kokP: 1, o2: 0, nadph: 0, photons: 0, absorbed: 0,
  setPaused: (paused) => set({ paused }), setView: (view) => set({ view }),
}));

/* ---------------- scheduling helpers ---------------- */
const at = (t: number, fn: () => void) => live.q.push({ t: live.clock + t, fn });
const CYAN = '#22d3ee', GOLD = '#fde047', H_COL = '#fb923c';
const add = (a: Vec3, d: Vec3): Vec3 => [a[0] + d[0], a[1] + d[1], a[2] + d[2]];
const mid = (a: Vec3, c: Vec3, d: Vec3): Vec3 => [(a[0] + c[0]) / 2 + d[0], (a[1] + c[1]) / 2 + d[1], (a[2] + c[2]) / 2 + d[2]];
const rnd = (a: number, c: number) => a + Math.random() * (c - a);

function heat(fx: Fx, p: Vec3, n = 8) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, el = rnd(-0.6, 0.6);
    fx.drift(p, [Math.cos(a) * 1.3, el + 0.2, Math.sin(a) * 1.3], 0.9, '#fb923c', 0.06, 3, { halo: 0.35 });
  }
}
function glowChl(i: number, mode: number, v = 1) { live.glow[i] = v; live.mode[i] = mode; }

function kokAdvance() {
  const k = live.kok;
  if (k.j >= 0 || k.dock < 1) return;
  k.j = k.S; k.p = 0; k.o2Done = false; live.oecGlow = 1;
}

function pickLambda(sim: number | null): number {
  if (sim != null) return sim;
  return WHITE_SET[Math.floor(Math.random() * WHITE_SET.length)]!;
}

export function launch(fx: Fx, simLambda: number | null) {
  const lam = pickLambda(simLambda);
  const col = lambdaColor(lam);
  live.lambda = lam;
  live.photons++;
  const hero = P.hero;
  const tgt: Vec3 = [hero[0], hero[1], 0.7];
  fx.lerp([hero[0] - 3.5, hero[1] + 8, 3.5], tgt, 0.9, col, 0.11, { linear: true, stretch: 3.2, halo: 0.5, fade: 2 });
  live.stage = 'photon';
  const absorbed = Math.random() < pAbsorb(lam);
  if (!absorbed) {
    at(0.9, () => {
      live.stage = 'reflect';
      fx.lerp(tgt, [hero[0] - 7, hero[1] + 4, 6], 0.9, col, 0.11, { linear: true, stretch: 3.2, halo: 0.5, fade: 3 });
    });
    return;
  }
  live.absorbed++;
  at(0.9, () => {
    live.stage = 'absorb';
    live.piTarget = lam < 500 ? 1 : 0.62;
    glowChl(0, 0);
    if (lam < 500) { at(0.3, () => { live.piTarget = 0.62; heat(fx, add(hero, [0, 0, 0.8]), 6); }); } // internal conversion S₂→S₁ (heat)
    at(1.4, () => { live.piTarget = 0; });
  });
  const chain: Vec3[] = [P.hero, ...P.ant, P.p680A];
  for (let i = 0; i < 5; i++) {
    const t = 1.2 + i * 0.28;
    at(t, () => {
      if (i === 0) live.stage = 'hop';
      fx.lerp(add(chain[i]!, [0, 0, 0.5]), add(chain[i + 1]!, [0, 0, 0.5]), 0.28, GOLD, 0.12, { fade: 1, halo: 0.7 });
    });
    at(t + 0.28, () => { glowChl(i + 1, 0); });
  }
  const tcs = 1.2 + 5 * 0.28; // 2.6
  const zA = (p: Vec3, z = 0.5) => add(p, [0, 0, z]);
  at(tcs, () => {
    live.stage = 'charge';
    glowChl(5, 1); glowChl(6, 1); glowChl(7, 3);
    fx.lerp(zA(P.p680A), zA(P.pheo), 0.4, CYAN, 0.12, { fade: 2, halo: 0.6 });
  });
  at(tcs + 0.4, () => { fx.lerp(zA(P.pheo), zA(P.qa), 0.55, CYAN, 0.12, { fade: 1, halo: 0.6 }); });
  at(tcs + 0.45, () => { live.glow[7] = 0.3; });
  at(tcs + 0.9, () => { live.glow[7] = 0; });
  // water side: OEC → Yz → P680 (+ Kok step)
  at(tcs + 0.5, () => {
    live.stage = 'oec';
    kokAdvance();
    fx.lerp(zA(P.oec, 0.9), zA(P.yz, 0.9), 0.5, CYAN, 0.12, { fade: 2, halo: 0.6 });
    live.yz = 1;
  });
  at(tcs + 1.0, () => fx.lerp(zA(P.yz, 0.9), zA(P.p680A, 0.9), 0.4, CYAN, 0.12, { fade: 3, halo: 0.6 }));
  at(tcs + 1.4, () => { glowChl(5, 0, 0.35); glowChl(6, 0, 0.35); });
  // relay: Q → PQ → b6f → PC → P700
  const R = P.relay;
  const t0 = tcs + 0.95;
  at(t0, () => {
    live.stage = 'relay';
    fx.lerp(zA(P.qa), add(R.pq, [0, 0, 0.5]), 1.0, CYAN, 0.12, { fade: 1, halo: 0.6, ctrl: mid(P.qa, R.pq, [1.2, -1.5, 0.5]) });
  });
  at(t0 + 1.0, () => fx.lerp(add(R.pq, [0, 0, 0.5]), add(R.b6f, [0, 0, 0.5]), 1.2, CYAN, 0.12, { fade: 1, halo: 0.6, ctrl: mid(R.pq, R.b6f, [1.8, -0.6, 0.5]) }));
  at(t0 + 2.2, () => fx.lerp(add(R.b6f, [0, 0, 0.5]), add(R.pc, [0, 0, 0.5]), 1.3, CYAN, 0.12, { fade: 1, halo: 0.6, ctrl: mid(R.b6f, R.pc, [0.9, 0, 0.5]) }));
  at(t0 + 3.5, () => fx.lerp(add(R.pc, [0, 0, 0.5]), zA(P.p700A), 1.9, CYAN, 0.12, { fade: 3, halo: 0.6, ctrl: mid(R.pc, P.p700A, [1.2, 0.5, 0.5]) }));
  // PSI side
  const tp = t0 + 2.3; // photon 2 launched
  at(tp, () => fx.lerp([P.p700A[0] - 3.5, P.p700A[1] + 8, 3.5], zA(P.p700A, 0.7), 0.9, '#f87171', 0.11, { linear: true, stretch: 3.2, halo: 0.5, fade: 2 }));
  const tps = tp + 0.9;
  at(tps, () => {
    live.stage = 'psi';
    glowChl(8, 1); glowChl(9, 1); glowChl(10, 3);
    fx.lerp(zA(P.p700A), zA(P.a0), 0.4, CYAN, 0.12, { fade: 2, halo: 0.6 });
  });
  at(tps + 0.4, () => fx.lerp(zA(P.a0), zA(P.a1), 0.4, CYAN, 0.12, { fade: 1, halo: 0.6 }));
  at(tps + 0.5, () => { live.glow[10] = 0; });
  at(tps + 0.8, () => fx.lerp(zA(P.a1), zA(P.fes), 0.5, CYAN, 0.12, { fade: 1, halo: 0.6 }));
  at(tps + 1.3, () => fx.lerp(zA(P.fes), zA(P.fd), 0.6, CYAN, 0.12, { fade: 1, halo: 0.6 }));
  at(tps + 1.9, () => { live.fd = 1; fx.lerp(zA(P.fd), zA(P.flavin, 0.7), 1.2, CYAN, 0.12, { fade: 3, halo: 0.6, ctrl: mid(P.fd, P.flavin, [0, -1.2, 0.7]) }); });
  at(t0 + 5.4, () => { glowChl(8, 0, 0.3); glowChl(9, 0, 0.3); });
  at(tps + 3.1, () => {
    live.parity++;
    live.flav = 1;
    live.stage = 'fnr';
    if (live.parity % 2 === 0) nadphSequence(fx);
  });
}

function nadphSequence(fx: Fx) {
  const fl = P.flavin, nd = P.nadp;
  at(0.2, () => {
    live.stage = 'nadph';
    fx.lerp([fl[0] + 0.3, fl[1] - 4, 0.8], [fl[0], fl[1] - 0.6, 0.6], 0.9, H_COL, 0.1, { fade: 3, halo: 0.6 }); // H⁺ from the stroma → N5
  });
  at(1.2, () => fx.lerp(add(fl, [-0.4, -0.5, 0.7]), add(nd, [0, 0.56, 0.7]), 1.1, '#e0f2fe', 0.13, { fade: 1, halo: 0.9, wob: 0.1 })); // hydride H⁻
  at(2.3, () => { live.nadH = 1; live.nadMix = 1; live.nadph++; });
  at(2.6, () => { for (let i = 0; i < 7; i++) fx.drift(add(nd, [rnd(-0.8, 0.8), -0.5, 0.5]), [rnd(-0.4, 0.4), rnd(-1.1, -0.5), rnd(-0.2, 0.4)], 2.6, '#d946ef', 0.1, 1.0, { halo: 0.6 }); });
  at(5.2, () => { live.nadH = 0; live.nadMix = 0; });
}

function protect(fx: Fx) {
  const hero = P.hero, car = P.caro;
  live.stage = 'protect';
  glowChl(0, 2);
  fx.lerp(add(hero, [-3.6, -2.5, 1.5]), add(hero, [-1.3, -0.6, 1.2]), 0.9, '#fb7185', 0.14, { halo: 0.7, fade: 2 }); // ¹O₂ threat
  at(0.9, () => fx.lerp(add(hero, [-1.3, -0.6, 1.2]), add(hero, [-4.5, -3, 2.5]), 0.9, '#9ca3af', 0.12, { halo: 0.2, fade: 3 }));
  at(0.5, () => fx.lerp(add(hero, [1.2, 0, 0.8]), add(car, [0, 1.8, 0.4]), 0.5, '#a78bfa', 0.13, { halo: 0.9 }));
  at(1.0, () => { live.caro = 1; heat(fx, add(car, [0, 1.6, 0.5]), 12); });
  at(2.2, () => { live.glow[0] = 0; });
}

/* ---------------- per-frame step ---------------- */
export function step(dt: number, o: { activity: number; reduced: boolean; fx: Fx; lambda: number | null }) {
  const ui = useL09.getState();
  const on = o.activity > 0.03;
  const speed = ui.paused || !on ? 0 : (0.35 + 0.65 * o.activity) * (o.reduced ? 0.4 : 1);
  live.speed = speed;
  const d = dt * speed;
  if (d > 0) {
    live.clock += d;
    if (live.clock >= live.nextLaunch) { launch(o.fx, o.lambda); live.nextLaunch = live.clock + 4.2; }
    if (live.clock >= live.nextProtect && o.activity > 0.6) { protect(o.fx); live.nextProtect = live.clock + 26; }
    const due = live.q.filter((e) => e.t <= live.clock).sort((a, c) => a.t - c.t);
    if (due.length) { live.q = live.q.filter((e) => e.t > live.clock); due.forEach((e) => e.fn()); }
    // Kok cycle
    const k = live.kok;
    if (k.j >= 0 && k.p < 1) {
      k.p = Math.min(1, k.p + d / 1.9);
      if (k.j === 3 && !k.o2Done && k.p > 0.62) { k.o2Done = true; live.o2++; live.stage = 'o2'; }
      if (k.p >= 1) { if (k.j < 3) k.S = k.j + 1; else { k.S = 0; k.dock = 0; } k.j = -1; }
    }
    if (k.dock < 1) k.dock = Math.min(1, k.dock + d / 1.5);
    const dec = Math.exp(-1.1 * d);
    for (let i = 0; i < NCHL; i++) if (live.mode[i] !== 1 && live.mode[i] !== 3) live.glow[i] *= dec; else if (live.glow[i] > 0.4 && live.mode[i] === 3) live.glow[i] *= Math.exp(-0.5 * d);
    live.pi += (live.piTarget - live.pi) * (1 - Math.exp(-6 * d));
    live.caro *= Math.exp(-0.8 * d); live.flav *= Math.exp(-0.5 * d); live.fd *= Math.exp(-0.9 * d); live.yz *= Math.exp(-1.6 * d); live.oecGlow *= Math.exp(-0.7 * d);
  }
  o.fx.update(d);
  live.push += dt;
  if (live.push > 0.1) {
    live.push = 0;
    const k = live.kok;
    useL09.setState({ stage: live.stage, lambda: live.lambda, kokS: k.j === 3 && k.p < 1 ? 4 : k.S, kokP: k.p, o2: live.o2, nadph: live.nadph, photons: live.photons, absorbed: live.absorbed });
  }
}
export { Fx };
