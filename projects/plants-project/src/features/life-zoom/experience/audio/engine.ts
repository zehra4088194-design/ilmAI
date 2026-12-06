/**
 * Procedural ambient audio (WebAudio only — zero files).
 * - AudioContext is created lazily INSIDE a user gesture (unmute click) → autoplay-policy compliant.
 * - Per-level scenes crossfade; everything is disposed in dispose().
 */
import type { LevelId, QualityTier } from '../../core/types';

export interface AudioParams {
  /** 0 = deep night, 1 = full day (from sim.hourOfDay) */
  day: number;
  /** lightReactionActivity 0–1 */
  activity: number;
  /** calvinTurnover 0–1 */
  turnover: number;
  /** stomatalOpenness 0–1 */
  stomata: number;
  reduced: boolean;
  quality: QualityTier;
}

export const DEFAULT_PARAMS: AudioParams = { day: 1, activity: 0.7, turnover: 0.6, stomata: 0.7, reduced: false, quality: 'medium' };

/** smooth 0..1 day factor from the hour (sunrise ≈ 6, sunset ≈ 18) */
export function dayness(hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return sm(5, 7.5, h) * (1 - sm(17, 19.5, h));
}

interface Scene {
  out: GainNode;
  update(p: AudioParams): void;
  dispose(): void;
}

type Ctx = AudioContext;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

class Kit {
  readonly timers = new Set<number>();
  readonly nodes: AudioNode[] = [];
  readonly sources: (AudioScheduledSourceNode)[] = [];
  private disposed = false;
  constructor(readonly ctx: Ctx, readonly noise: Record<'white' | 'pink' | 'brown', AudioBuffer>) {}

  track<T extends AudioNode>(n: T): T { this.nodes.push(n); return n; }
  gain(v = 1, to?: AudioNode) { const g = this.track(this.ctx.createGain()); g.gain.value = v; if (to) g.connect(to); return g; }
  filter(type: BiquadFilterType, f: number, q = 0.7, to?: AudioNode) { const n = this.track(this.ctx.createBiquadFilter()); n.type = type; n.frequency.value = f; n.Q.value = q; if (to) n.connect(to); return n; }
  osc(type: OscillatorType, f: number, to?: AudioNode) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; this.sources.push(o); this.nodes.push(o); if (to) o.connect(to); o.start(); return o; }
  loopNoise(kind: 'white' | 'pink' | 'brown', to?: AudioNode) { const s = this.ctx.createBufferSource(); s.buffer = this.noise[kind]; s.loop = true; s.loopStart = 0; s.loopEnd = s.buffer.duration; this.sources.push(s); this.nodes.push(s); if (to) s.connect(to); s.start(0, Math.random() * 1.5); return s; }
  lfo(rate: number, depth: number, target: AudioParam) { const o = this.osc('sine', rate); const g = this.gain(depth); o.connect(g); g.connect(target); return o; }
  every(fn: () => void, minMs: number, maxMs: number) {
    const tick = () => {
      if (this.disposed) return;
      const id = window.setTimeout(() => {
        this.timers.delete(id);
        // A suspended audio clock never reaches onended: do not accumulate silent one-shots.
        if (!this.disposed && this.ctx.state === 'running') fn();
        tick();
      }, rnd(minMs, maxMs));
      this.timers.add(id);
    };
    tick();
  }
  /** one-shot enveloped oscillator (auto-disconnects) */
  blip(opts: { type?: OscillatorType; f0: number; f1?: number; at?: number; dur: number; peak: number; attack?: number; to: AudioNode }) {
    const { ctx } = this; const t = (opts.at ?? ctx.currentTime);
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = opts.type ?? 'sine'; o.frequency.setValueAtTime(opts.f0, t);
    if (opts.f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.f1), t + opts.dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(opts.peak, t + (opts.attack ?? 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + opts.dur);
    o.connect(g); g.connect(opts.to); o.start(t); o.stop(t + opts.dur + 0.05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }
  dispose() {
    this.disposed = true;
    this.timers.forEach((id) => clearTimeout(id)); this.timers.clear();
    this.sources.forEach((s) => { try { s.stop(); } catch { /* already stopped */ } });
    this.nodes.forEach((n) => { try { n.disconnect(); } catch { /* ignore */ } });
    this.sources.length = 0; this.nodes.length = 0;
  }
}

const ramp = (p: AudioParam, v: number, ctx: Ctx, tc = 0.6) => p.setTargetAtTime(v, ctx.currentTime, tc);

/* ---------------- scenes ---------------- */

/** L01 — deep space drone + cosmic shimmer */
function sceneSpace(k: Kit): Scene {
  const out = k.gain(0);
  const low = k.gain(0.5, out);
  k.osc('sine', 55, low); k.osc('sine', 55.4, low); k.osc('sine', 82.4, k.gain(0.25, low));
  const air = k.filter('lowpass', 380, 0.5, k.gain(0.35, out)); k.loopNoise('brown', air);
  k.lfo(0.05, 120, air.frequency);
  const shim = k.gain(0.18, out);
  k.every(() => { const f = [880, 1318.5, 1760, 2349][Math.floor(Math.random() * 4)] ?? 880; k.blip({ f0: f, dur: 3.2, peak: 0.12, attack: 0.8, to: shim }); }, 1800, 4200);
  return { out, update() {}, dispose: () => k.dispose() };
}

/** L02–L03 — wind, birds (day), insects/crickets (night) */
function sceneNature(k: Kit, calm: boolean): Scene {
  const out = k.gain(0);
  const windBand = k.filter('bandpass', 500, 0.6); const windG = k.gain(0.3, out); windBand.connect(windG);
  k.loopNoise('pink', windBand);
  k.lfo(0.13, 220, windBand.frequency); k.lfo(0.09, 0.12, windG.gain);
  const birds = k.gain(0.5, out);
  const crick = k.gain(0, out);
  let day = 1;
  // crickets: a 4.6 kHz tone amplitude-chopped at ~28 Hz (gain 0.5 ± 0.5), slow swell on top
  const crAm = k.gain(0.5, crick); k.osc('sine', 4600, crAm);
  const chop = k.osc('square', 28); const chopG = k.gain(0.5); chop.connect(chopG); chopG.connect(crAm.gain);
  k.lfo(0.35, 0.35, crick.gain);
  const chirp = () => {
    if (day < 0.35 || Math.random() > (calm ? 0.55 : 0.85)) return;
    const base = rnd(2200, 4200); const n = 2 + Math.floor(Math.random() * 3); const t0 = k.ctx.currentTime;
    for (let i = 0; i < n; i++) k.blip({ f0: base, f1: base * rnd(1.15, 1.5), at: t0 + i * 0.11, dur: 0.1, peak: 0.07 * day, to: birds });
  };
  k.every(chirp, calm ? 1800 : 900, calm ? 5200 : 3200);
  return {
    out,
    update(p) {
      day = p.day;
      ramp(windG.gain, (calm ? 0.16 : 0.26) * (0.6 + 0.4 * day), k.ctx, 1.2);
      ramp(crick.gain, (1 - p.day) * 0.05, k.ctx, 1.5);
    },
    dispose: () => k.dispose(),
  };
}

/** L04–L07 — soft hum + water movement */
function sceneInside(k: Kit, hz: number, water: number, bubbles: number, airy: boolean): Scene {
  const out = k.gain(0);
  const hum = k.gain(0.5, k.filter('lowpass', 700, 0.5, out));
  const o1 = k.osc('sine', hz, hum); const o2 = k.osc('sine', hz * 1.5, k.gain(0.35, hum)); k.osc('triangle', hz * 2.003, k.gain(0.12, hum));
  const wBand = k.filter('bandpass', 420, 0.9); const wG = k.gain(water, out); wBand.connect(wG); k.loopNoise('brown', wBand);
  k.lfo(0.21, 160, wBand.frequency); k.lfo(0.37, water * 0.4, wG.gain);
  const bub = k.gain(0.5, out);
  k.every(() => { const f = rnd(300, 900); k.blip({ f0: f, f1: f * rnd(1.4, 2.2), dur: rnd(0.08, 0.16), peak: 0.1, attack: 0.008, to: bub }); }, 350 / bubbles, 1600 / bubbles);
  let airG: GainNode | null = null;
  if (airy) { airG = k.gain(0, out); const hp = k.filter('highpass', 2500, 0.6, airG); k.loopNoise('pink', hp); }
  return {
    out,
    update(p) {
      const detune = 0.94 + 0.06 * p.day;
      ramp(o1.frequency, hz * detune, k.ctx, 2); ramp(o2.frequency, hz * 1.5 * detune, k.ctx, 2);
      if (airG) ramp(airG.gain, 0.01 + 0.05 * p.stomata, k.ctx, 0.8);
    },
    dispose: () => k.dispose(),
  };
}

/** L08–L09 — shimmering electrical / crystal tones */
function sceneCrystal(k: Kit, root: number, sparse: number, withDelay: boolean): Scene {
  const out = k.gain(0);
  let bus: AudioNode = out;
  if (withDelay) {
    const d = k.track(k.ctx.createDelay(1)); d.delayTime.value = 0.31; const fb = k.gain(0.38, d); const lp = k.filter('lowpass', 3200, 0.5, fb); d.connect(lp); const dg = k.gain(0.4, out); d.connect(dg);
    const inG = k.gain(1, d); inG.connect(out); bus = inG;
  }
  const pad = k.gain(0.0, bus);
  const ratios = [1, 1.5, 2, 3, 4.5];
  ratios.forEach((r, i) => { k.osc('sine', root * r * (1 + (i % 2 ? 0.002 : -0.002)), k.gain(0.16 / (i + 1), pad)); });
  k.lfo(0.17, 0.05, pad.gain);
  const pings = k.gain(0.7, bus);
  const pent = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4, 5 / 2];
  let act = 0.7; let day = 1; let reduced = false;
  const ping = () => {
    const f = root * 2 * (pent[Math.floor(Math.random() * pent.length)] ?? 1); const t = k.ctx.currentTime;
    const partials = [1, 2.756, 5.404];
    partials.forEach((m, i) => k.blip({ f0: f * m, at: t, dur: 2.4 / (i + 1), peak: 0.08 / (i + 1), attack: 0.004, to: pings }));
  };
  k.every(() => { if (Math.random() < (0.25 + 0.75 * day) * sparse) ping(); }, 500, 2200);
  const crackle = k.gain(0.0, out); const chp = k.filter('highpass', 5000, 0.8, crackle);
  k.every(() => {
    if (reduced || Math.random() > act * (0.2 + 0.8 * day)) return;
    const s = k.ctx.createBufferSource(); s.buffer = k.noise.white; const g = k.ctx.createGain(); const t = k.ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + rnd(0.012, 0.03));
    s.connect(g); g.connect(chp); s.start(t, Math.random() * 1.5, 0.05); s.onended = () => { s.disconnect(); g.disconnect(); };
  }, 120, 700);
  return {
    out,
    update(p) { act = p.activity; day = p.day; reduced = p.reduced; ramp(pad.gain, 0.5 * (0.35 + 0.65 * p.day), k.ctx, 1.2); ramp(crackle.gain, 0.03 * p.activity, k.ctx, 0.8); },
    dispose: () => k.dispose(),
  };
}

/** L10 — rhythmic cycle pulse (6-step turn, look-ahead scheduler on the audio clock) */
function sceneCycle(k: Kit): Scene {
  const out = k.gain(0);
  const drone = k.gain(0.18, k.filter('lowpass', 500, 0.5, out)); k.osc('sine', 73.4, drone); k.osc('sine', 110, k.gain(0.5, drone));
  const bus = k.gain(0.9, out);
  const notes = [261.6, 329.6, 392, 523.3, 392, 329.6];
  let bpm = 72; let step = 0; let next = k.ctx.currentTime + 0.1; let reduced = false;
  const id = window.setInterval(() => {
    if (k.ctx.state !== 'running') return;
    const spb = 60 / bpm;
    while (next < k.ctx.currentTime + 0.35) {
      if (step % 6 === 0) k.blip({ f0: 110, f1: 45, at: next, dur: 0.35, peak: 0.5, attack: 0.004, to: bus });
      k.blip({ type: 'triangle', f0: notes[step % 6] ?? 261.6, at: next + 0.01, dur: 0.5, peak: step % 6 === 0 ? 0.11 : 0.07, attack: 0.006, to: bus });
      if (!reduced && step % 2 === 1) k.blip({ f0: 1800, f1: 1500, at: next, dur: 0.04, peak: 0.02, attack: 0.002, to: bus });
      next += spb / 2; step++;
    }
  }, 90);
  k.timers.add(id);
  const stop = k.dispose.bind(k);
  return {
    out,
    update(p) { reduced = p.reduced; bpm = p.reduced ? 66 : 58 + 36 * p.turnover * (0.5 + 0.5 * p.day); },
    dispose: () => { clearInterval(id); stop(); },
  };
}

function makeNoise(ctx: Ctx): Record<'white' | 'pink' | 'brown', AudioBuffer> {
  const len = ctx.sampleRate * 2; const mk = () => ctx.createBuffer(1, len, ctx.sampleRate);
  const white = mk(), pink = mk(), brown = mk();
  const w = white.getChannelData(0), p = pink.getChannelData(0), b = brown.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) {
    const x = Math.random() * 2 - 1; w[i] = x;
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11; b6 = x * 0.115926;
    last = (last + 0.02 * x) / 1.02; b[i] = last * 3.5;
  }
  // make loops seamless: short crossfade at the seam
  for (const d of [p, b]) { const n = 512; for (let i = 0; i < n; i++) { const t = i / n; d[len - n + i] = (d[len - n + i] ?? 0) * (1 - t) + (d[i] ?? 0) * t; } }
  return { white, pink, brown };
}

const CtxCtor = (): typeof AudioContext | undefined =>
  typeof window === 'undefined' ? undefined : window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

export class AudioEngine {
  private ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private comp: DynamicsCompressorNode | null = null;
  private ui: GainNode | null = null;
  private noise: Record<'white' | 'pink' | 'brown', AudioBuffer> | null = null;
  private scene: { id: LevelId; s: Scene; k: Kit } | null = null;
  private fading: { s: Scene; k: Kit }[] = [];
  private fadeTimers = new Set<number>();
  private suspendTimer = 0;
  private params: AudioParams = DEFAULT_PARAMS;
  private level: LevelId = 'L01';
  private muted = true;
  private volume = 0.6;
  private unlockBound = () => { void this.resumeIfNeeded(); };
  private visBound = () => { if (!this.ctx) return; if (document.hidden) void this.ctx.suspend().catch(() => undefined); else if (!this.muted) void this.resumeIfNeeded(); };

  get supported() { return !!CtxCtor(); }
  get running() { return !!this.ctx && this.ctx.state === 'running' && !this.muted; }

  /** MUST be called from a user-gesture handler the first time. */
  setMuted(muted: boolean): boolean {
    this.muted = muted;
    if (!muted) {
      if (!this.ensure()) { this.muted = true; return false; }
      window.clearTimeout(this.suspendTimer);
      void this.resumeIfNeeded();
      this.applyMaster(0.35);
      this.mountScene();
      window.addEventListener('pointerdown', this.unlockBound, true);
      window.addEventListener('keydown', this.unlockBound, true);
      window.addEventListener('touchend', this.unlockBound, true);
    } else if (this.ctx && this.master) {
      this.applyMaster(0.2);
      window.clearTimeout(this.suspendTimer);
      this.suspendTimer = window.setTimeout(() => { if (this.muted) void this.ctx?.suspend().catch(() => undefined); }, 700);
      window.removeEventListener('pointerdown', this.unlockBound, true);
      window.removeEventListener('keydown', this.unlockBound, true);
      window.removeEventListener('touchend', this.unlockBound, true);
    }
    return true;
  }
  setVolume(v: number) { this.volume = Math.min(1, Math.max(0, v)); this.applyMaster(0.08); }
  setLevel(id: LevelId) { this.level = id; if (this.ctx && !this.muted) this.mountScene(); }
  setParams(p: AudioParams) {
    this.params = p; this.scene?.s.update(p);
    this.fading.forEach((f) => f.s.update(p));
  }

  /** soft UI sounds */
  focusTick() {
    if (!this.live()) return; const c = this.ctx!; const ui = this.ui!;
    const k = new Kit(c, this.noise!);
    k.blip({ f0: 880, f1: this.params.reduced ? 880 : 1320, dur: 0.12, peak: 0.12, attack: 0.005, to: ui });
  }
  zoomSweep(dir: 'in' | 'out' | 'jump' | null) {
    if (!this.live()) return; const c = this.ctx!; const ui = this.ui!; const t = c.currentTime;
    const k = new Kit(c, this.noise!);
    if (this.params.reduced || dir === 'jump' || !dir) { k.blip({ f0: 660, dur: 0.35, peak: 0.1, attack: 0.02, to: ui }); return; }
    const s = c.createBufferSource(); s.buffer = this.noise!.pink; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2; const g = c.createGain();
    const [a, b] = dir === 'in' ? [300, 2400] : [2400, 300];
    f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + 0.7);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    s.connect(f); f.connect(g); g.connect(ui); s.start(t, Math.random(), 0.8); s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
    k.blip({ f0: dir === 'in' ? 330 : 660, f1: dir === 'in' ? 660 : 330, dur: 0.5, peak: 0.07, attack: 0.05, to: ui });
  }

  dispose() {
    window.clearTimeout(this.suspendTimer);
    this.fadeTimers.forEach((t) => clearTimeout(t)); this.fadeTimers.clear();
    window.removeEventListener('pointerdown', this.unlockBound, true);
    window.removeEventListener('keydown', this.unlockBound, true);
    window.removeEventListener('touchend', this.unlockBound, true);
    document.removeEventListener('visibilitychange', this.visBound);
    this.scene?.k.dispose(); this.scene?.s.dispose(); this.scene = null;
    this.fading.forEach((f) => f.s.dispose()); this.fading = [];
    try { this.master?.disconnect(); this.comp?.disconnect(); this.ui?.disconnect(); } catch { /* ignore */ }
    const c = this.ctx; this.ctx = null; this.master = null; this.comp = null; this.ui = null; this.noise = null;
    if (c && c.state !== 'closed') void c.close().catch(() => undefined);
  }

  /* ---- internals ---- */
  private live() { return !!(this.ctx && this.ui && this.noise && !this.muted && this.ctx.state === 'running'); }
  private ensure(): boolean {
    if (this.ctx) return true;
    const C = CtxCtor(); if (!C) return false;
    try { this.ctx = new C({ latencyHint: 'playback' }); } catch { return false; }
    const c = this.ctx;
    this.noise = makeNoise(c);
    this.master = c.createGain(); this.master.gain.value = 0;
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -18; this.comp.ratio.value = 4;
    this.ui = c.createGain(); this.ui.gain.value = 0.8;
    this.master.connect(this.comp); this.comp.connect(c.destination); this.ui.connect(this.master);
    document.addEventListener('visibilitychange', this.visBound);
    return true;
  }
  private async resumeIfNeeded() { if (this.ctx && this.ctx.state === 'suspended' && !this.muted && !document.hidden) { try { await this.ctx.resume(); } catch { /* needs another gesture */ } } }
  private applyMaster(tc: number) { if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : Math.pow(this.volume, 2) * 0.55, this.ctx.currentTime, tc); }
  private build(id: LevelId, k: Kit): Scene {
    switch (id) {
      case 'L01': return sceneSpace(k);
      case 'L02': return sceneNature(k, false);
      case 'L03': return sceneNature(k, true);
      case 'L04': return sceneInside(k, 110, 0.12, 0.8, false);
      case 'L05': return sceneInside(k, 123.5, 0.08, 0.6, true);
      case 'L06': return sceneInside(k, 98, 0.14, 1.2, false);
      case 'L07': return sceneInside(k, 87.3, 0.1, 0.9, false);
      case 'L08': return sceneCrystal(k, 196, 0.9, this.params.quality !== 'low');
      case 'L09': return sceneCrystal(k, 261.6, 0.6, this.params.quality !== 'low');
      default: return sceneCycle(k);
    }
  }
  private mountScene() {
    if (!this.ctx || !this.master || !this.noise) return;
    if (this.scene?.id === this.level) return;
    const c = this.ctx; const t = c.currentTime;
    const old = this.scene;
    if (old) {
      old.s.out.gain.cancelScheduledValues(t); old.s.out.gain.setTargetAtTime(0, t, 0.6);
      this.fading.push({ s: old.s, k: old.k });
      const tid = window.setTimeout(() => { this.fadeTimers.delete(tid); old.s.dispose(); old.k.dispose(); this.fading = this.fading.filter((f) => f.s !== old.s); }, 3000);
      this.fadeTimers.add(tid);
    }
    const k = new Kit(c, this.noise);
    const s = this.build(this.level, k);
    s.out.connect(this.master); s.update(this.params);
    s.out.gain.setValueAtTime(0, t); s.out.gain.setTargetAtTime(0.9, t + 0.1, 1.1);
    this.scene = { id: this.level, s, k };
  }
}
