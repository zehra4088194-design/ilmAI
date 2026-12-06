// Procedural ambient audio for Apsis. Pure WebAudio, no audio files.
//
// Public API for other modules:
//   import { setScale, play } from "@/modules/polish/audio";
//   setScale("galaxy");        // crossfades the drone/pad to that scale's mood
//   play("missionComplete");   // one-shot motif / rumble / chime
// Also: setVolume, setMuted, toggleMute, getAudioState, subscribeAudio, unlockAudio.
//
// Autoplay rules: nothing is created until a user gesture (pointerdown / keydown / touchend) calls unlockAudio().
// Before that, setScale() only remembers the mood and play() is ignored.
import {
  BELL_PARTIALS,
  MOODS,
  chordNotes,
  clamp01,
  discoveryPhrase,
  midiToHz,
  missionMotif,
  moodForScale,
  mulberry,
  type EventName,
  type Mood,
  type MoodSpec,
} from "./audio-theory.ts";
import { getSettings, subscribeSettings, updateSettings } from "./settings.ts";

export type { EventName, Mood } from "./audio-theory.ts";

/** Structural subset of AudioContext we use (lets tests inject a fake). */
export type CtxLike = AudioContext;

export type AudioState = {
  unlocked: boolean;
  running: boolean;
  muted: boolean;
  volume: number;
  mood: Mood;
  scale: string;
};

const PAD_VOICES = 4;
const MASTER_CEILING = 0.55; // volume 1.0 maps to this gain; keeps the mix comfortably below clipping
const MIN_GAP: Record<EventName, number> = {
  discovery: 0.4,
  missionComplete: 1,
  supernova: 1.2,
  blackHole: 1.5,
  launch: 0.06,
  merge: 0.08,
  click: 0.04,
  tutorialStep: 0.3,
  warning: 0.8,
};

export class AudioEngine {
  private ctx: CtxLike | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private padGain!: GainNode;
  private padFilter!: BiquadFilterNode;
  private padOscs: OscillatorNode[] = [];
  private subOsc!: OscillatorNode;
  private subGain!: GainNode;
  private airGain!: GainNode;
  private airFilter!: BiquadFilterNode;
  private wet!: GainNode;
  private chordTimer: ReturnType<typeof setTimeout> | null = null;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private chordIndex = 0;
  private lastPlayed = new Map<EventName, number>();
  private rand = mulberry(20261130);
  private listeners = new Set<() => void>();
  private lite = false;
  private pendingScale = "sandbox";
  private override: Mood | null = null;
  private unlocked = false;
  private offSettings: (() => void) | null = null;
  private volume = getSettings().volume;
  private muted = getSettings().muted;

  mood: Mood = "calm";
  scale = "sandbox";

  private readonly makeContext: () => CtxLike | null;

  constructor(makeContext: () => CtxLike | null = defaultContextFactory) {
    this.makeContext = makeContext;
    this.offSettings = subscribeSettings(() => this.syncSettings());
  }

  // ---------- state ----------
  private snap: AudioState | null = null;

  /** Cached snapshot with a stable identity until something changes (for useSyncExternalStore). */
  snapshot(): AudioState {
    if (!this.snap) this.snap = this.getState();
    return this.snap;
  }

  getState(): AudioState {
    const s = getSettings();
    return {
      unlocked: this.unlocked,
      running: this.ctx?.state === "running",
      muted: s.muted,
      volume: s.volume,
      mood: this.override ?? this.mood,
      scale: this.scale,
    };
  }

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    this.snap = null;
    for (const l of [...this.listeners]) l();
  }

  // ---------- lifecycle ----------
  /** Call from a user gesture. Creates the graph on first call and resumes a suspended context. */
  unlock(): boolean {
    if (!this.offSettings) this.offSettings = subscribeSettings(() => this.syncSettings());
    if (!this.unlocked) {
      let ctx: CtxLike | null;
      try { ctx = this.makeContext(); } catch { return false; }
      if (!ctx) return false;
      this.ctx = ctx;
      ctx.onstatechange = () => this.emit();
      this.unlocked = true;
      this.build();
      this.applyMood(this.override ?? moodForScale(this.pendingScale), true);
      this.scheduleChords();
      this.applyVolume();
    }
    this.resume();
    this.emit();
    return true;
  }

  /** Pause the audio clock when the tab is hidden or when muted for a while; saves battery. */
  suspendSoon() {
    if (!this.ctx) return;
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.suspendTimer = setTimeout(() => {
      this.suspendTimer = null;
      void this.ctx?.suspend().then(() => this.emit()).catch(() => {});
    }, 450);
  }

  resume() {
    if (!this.ctx || getSettings().muted) return;
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.suspendTimer = null;
    if (this.ctx.state === "suspended") void this.ctx.resume().then(() => this.emit()).catch(() => {});
  }

  close() {
    if (this.chordTimer) clearTimeout(this.chordTimer);
    if (this.suspendTimer) clearTimeout(this.suspendTimer);
    this.chordTimer = this.suspendTimer = null;
    if (this.ctx) this.ctx.onstatechange = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.unlocked = false;
    this.padOscs = [];
    this.lastPlayed.clear();
    this.offSettings?.();
    this.offSettings = null;
    this.emit();
  }

  // ---------- controls ----------
  /** Settings can also change through Reset, so the audible graph must follow the store. */
  private syncSettings() {
    const s = getSettings();
    if (this.volume === s.volume && this.muted === s.muted) return;
    const muteChanged = this.muted !== s.muted;
    this.volume = s.volume;
    this.muted = s.muted;
    this.applyVolume();
    if (muteChanged) {
      if (s.muted) this.suspendSoon();
      else this.resume();
    }
    this.emit();
  }

  setScale(name: string) {
    this.scale = name;
    this.pendingScale = name;
    const mood = moodForScale(name);
    this.mood = mood;
    if (this.ctx && !this.override) this.applyMood(mood);
    this.emit();
  }

  /** Temporarily force a mood (e.g. "tense" or "blackhole") regardless of scale. Pass null to release. */
  setMoodOverride(mood: Mood | null) {
    if (this.override === mood) return;
    this.override = mood;
    if (this.ctx) this.applyMood(mood ?? this.mood);
    this.emit();
  }

  setVolume(v: number) {
    updateSettings({ volume: clamp01(v) });
    this.syncSettings();
  }

  setMuted(m: boolean) {
    updateSettings({ muted: m });
    this.syncSettings();
    if (!m && !this.unlocked) this.unlock();
  }

  toggleMute() {
    this.setMuted(!getSettings().muted);
  }

  /** Low-power mode (set by the quality auto-scaler): drops the noise bed. */
  setLite(on: boolean) {
    if (this.lite === on) return;
    this.lite = on;
    if (this.ctx) this.applyMood(this.override ?? this.mood);
  }

  // ---------- events ----------
  play(event: EventName, intensity = 1) {
    const ctx = this.ctx;
    if (!ctx || getSettings().muted || ctx.state !== "running") return;
    const t = ctx.currentTime;
    const last = this.lastPlayed.get(event) ?? -1e9;
    if (t - last < MIN_GAP[event]) return;
    this.lastPlayed.set(event, t);
    const k = clamp01(intensity);
    switch (event) {
      case "discovery":
        for (const n of discoveryPhrase(this.rand)) this.bell(n.midi, t + 0.02 + n.at, n.dur, n.vel * (0.6 + 0.4 * k));
        break;
      case "missionComplete":
        for (const n of missionMotif(69)) this.bell(n.midi, t + 0.05 + n.at, n.dur, n.vel);
        this.swell(t + 0.05, 3.2, 0.1, [57, 64, 69, 76]);
        break;
      case "supernova":
        this.rumble(t, 4.5, 0.55 * (0.5 + 0.5 * k));
        break;
      case "blackHole":
        this.subSwell(t, 6, 0.6 * (0.5 + 0.5 * k));
        break;
      case "launch":
        this.blip(t, 520 - 140 * k, 0.11, 0.05);
        break;
      case "merge":
        this.blip(t, 150 - 60 * k, 0.26, 0.07, true);
        break;
      case "click":
        this.blip(t, 880, 0.05, 0.025);
        break;
      case "tutorialStep":
        this.bell(81, t, 0.9, 0.3);
        this.bell(88, t + 0.09, 1.1, 0.26);
        break;
      case "warning":
        this.blip(t, 196, 0.22, 0.06);
        this.blip(t + 0.24, 185, 0.3, 0.06);
        break;
    }
  }

  // ---------- graph ----------
  private build() {
    const ctx = this.ctx!;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.bus = ctx.createGain();
    this.bus.connect(this.master);
    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx, 2.6, this.rand);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.5;
    this.bus.connect(convolver);
    convolver.connect(this.wet);
    this.wet.connect(this.master);

    // pad: PAD_VOICES x 2 detuned oscillators -> lowpass (slow LFO) -> bus
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = "lowpass";
    this.padFilter.frequency.value = 900;
    this.padFilter.Q.value = 0.7;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0;
    this.padFilter.connect(this.padGain);
    this.padGain.connect(this.bus);
    for (let i = 0; i < PAD_VOICES * 2; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? "triangle" : "sawtooth";
      const g = ctx.createGain();
      g.gain.value = (i % 2 === 0 ? 0.16 : 0.05) / PAD_VOICES;
      osc.frequency.value = 110;
      osc.connect(g);
      g.connect(this.padFilter);
      osc.start();
      this.padOscs.push(osc);
    }
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 260;
    lfo.connect(lfoGain);
    lfoGain.connect(this.padFilter.frequency);
    lfo.start();

    // sub bass
    this.subOsc = ctx.createOscillator();
    this.subOsc.type = "sine";
    this.subOsc.frequency.value = 45;
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0;
    this.subOsc.connect(this.subGain);
    this.subGain.connect(this.master);
    this.subOsc.start();

    // air: looping filtered noise
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoise(ctx, 3, this.rand);
    noise.loop = true;
    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = "bandpass";
    this.airFilter.frequency.value = 1200;
    this.airFilter.Q.value = 0.6;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0;
    noise.connect(this.airFilter);
    this.airFilter.connect(this.airGain);
    this.airGain.connect(this.bus);
    noise.start();
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.07;
    const lfo2g = ctx.createGain();
    lfo2g.gain.value = 400;
    lfo2.connect(lfo2g);
    lfo2g.connect(this.airFilter.frequency);
    lfo2.start();
  }

  private applyVolume() {
    if (!this.ctx) return;
    const s = getSettings();
    const target = s.muted ? 0 : s.volume * s.volume * MASTER_CEILING; // squared = perceptually smoother slider
    this.master.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  private applyMood(mood: Mood, immediate = false) {
    const ctx = this.ctx;
    if (!ctx) return;
    const spec: MoodSpec = MOODS[mood];
    const t = ctx.currentTime;
    const tc = immediate ? 0.05 : 2.2;
    this.padGain.gain.setTargetAtTime(spec.pad * 0.7, t, tc);
    this.padFilter.frequency.setTargetAtTime(spec.cutoff, t, tc);
    this.subGain.gain.setTargetAtTime(spec.sub * 0.35, t, tc);
    this.subOsc.frequency.setTargetAtTime(spec.subHz, t, tc);
    this.airGain.gain.setTargetAtTime(this.lite ? 0 : spec.air * 0.12, t, tc);
    this.airFilter.frequency.setTargetAtTime(spec.airHz, t, tc);
    this.wet.gain.setTargetAtTime(spec.wet, t, tc);
    this.setChord(spec, tc);
  }

  private setChord(spec: MoodSpec, tc: number) {
    const ctx = this.ctx;
    if (!ctx) return;
    const notes = chordNotes(spec, this.chordIndex);
    const t = ctx.currentTime;
    for (let v = 0; v < PAD_VOICES; v++) {
      const note = notes[v % notes.length]! + (v >= notes.length ? 12 : 0);
      const hz = midiToHz(note);
      for (let k = 0; k < 2; k++) {
        const osc = this.padOscs[v * 2 + k]!;
        osc.frequency.setTargetAtTime(hz, t, tc);
        osc.detune.setTargetAtTime((k === 0 ? -1 : 1) * spec.detune * (0.5 + v * 0.2), t, tc);
      }
    }
  }

  private scheduleChords() {
    if (this.chordTimer) clearTimeout(this.chordTimer);
    const spec = MOODS[this.override ?? this.mood];
    this.chordTimer = setTimeout(() => {
      this.chordIndex += 1;
      this.setChord(MOODS[this.override ?? this.mood], 3);
      this.scheduleChords();
    }, spec.chordEvery * 1000);
  }

  // ---------- voices ----------
  private bell(midi: number, at: number, dur: number, vel: number) {
    const ctx = this.ctx!;
    const hz = midiToHz(midi);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, at);
    out.gain.exponentialRampToValueAtTime(Math.max(0.0002, vel * 0.22), at + 0.01);
    out.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    out.connect(this.bus);
    for (const [ratio, gain] of BELL_PARTIALS) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = hz * ratio;
      const g = ctx.createGain();
      g.gain.value = gain;
      osc.connect(g);
      g.connect(out);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    }
  }

  private swell(at: number, dur: number, vel: number, notes: number[]) {
    const ctx = this.ctx!;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, at);
    out.gain.exponentialRampToValueAtTime(vel, at + dur * 0.4);
    out.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    out.connect(this.bus);
    for (const n of notes) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = midiToHz(n);
      osc.connect(out);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    }
  }

  private blip(at: number, hz: number, dur: number, gain: number, slideDown = false) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(Math.max(40, hz), at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideDown ? hz * 0.45 : hz * 1.35), at + dur);
    g.gain.setValueAtTime(gain, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g);
    g.connect(this.bus);
    osc.start(at);
    osc.stop(at + dur + 0.03);
  }

  /** Star-death rumble: filtered noise sweeping down + a sine dropping into the sub range. */
  private rumble(at: number, dur: number, vel: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = makeNoise(ctx, 2, this.rand);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(900, at);
    f.frequency.exponentialRampToValueAtTime(60, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vel * 0.5, at + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.bus);
    src.start(at);
    src.stop(at + dur + 0.05);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(70, at);
    osc.frequency.exponentialRampToValueAtTime(24, at + dur);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, at);
    og.gain.exponentialRampToValueAtTime(vel * 0.7, at + 0.1);
    og.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(og);
    og.connect(this.master);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  /** Black-hole sub-bass: slow swell of two close low sines (beating) with a tremolo. */
  private subSwell(at: number, dur: number, vel: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vel * 0.5, at + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(this.master);
    for (const hz of [27.5, 28.4, 41.2]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = hz;
      const og = ctx.createGain();
      og.gain.value = hz > 40 ? 0.3 : 1;
      osc.connect(og);
      og.connect(g);
      osc.start(at);
      osc.stop(at + dur + 0.05);
    }
  }
}

function defaultContextFactory(): CtxLike | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? new Ctor({ latencyHint: "playback" }) : null;
}

function makeNoise(ctx: CtxLike, seconds: number, rand: () => number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    // brown-ish noise: integrated white, leaky
    last = (last + (rand() * 2 - 1) * 0.08) * 0.985;
    data[i] = last * 6;
  }
  return buf;
}

function makeImpulse(ctx: CtxLike, seconds: number, rand: () => number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < length; i++) data[i] = (rand() * 2 - 1) * Math.pow(1 - i / length, 2.6);
  }
  return buf;
}

// ---------- singleton + helpers ----------
let engine: AudioEngine | null = null;
export function getAudioEngine(): AudioEngine {
  if (!engine) engine = new AudioEngine();
  return engine;
}

/** Set the soundtrack mood by scale name: sandbox | solar | stellar | galaxy | universe | blackhole | ... */
export const setScale = (name: string) => getAudioEngine().setScale(name);
/** Fire a one-shot sound. Ignored until the first user gesture and while muted. */
export const play = (event: EventName, intensity = 1) => getAudioEngine().play(event, intensity);
export const setVolume = (v: number) => getAudioEngine().setVolume(v);
export const setMuted = (m: boolean) => getAudioEngine().setMuted(m);
export const toggleMute = () => getAudioEngine().toggleMute();
export const unlockAudio = () => getAudioEngine().unlock();
export const getAudioState = () => getAudioEngine().getState();
export const getAudioSnapshot = () => getAudioEngine().snapshot();
export const subscribeAudio = (fn: () => void) => getAudioEngine().subscribe(fn);

let autoUnlockInstalled = false;
/** Start audio on the first user interaction (browser autoplay policy). Safe to call many times. */
export function installAutoUnlock(target: Window = window) {
  if (autoUnlockInstalled) return;
  autoUnlockInstalled = true;
  const events = ["pointerdown", "keydown", "touchend"] as const;
  const handler = () => {
    if (getSettings().muted) return; // stay silent until the person unmutes
    if (getAudioEngine().unlock()) for (const e of events) target.removeEventListener(e, handler, true);
  };
  for (const e of events) target.addEventListener(e, handler, { capture: true, passive: true });
  target.document.addEventListener("visibilitychange", () => {
    const a = getAudioEngine();
    if (target.document.hidden) a.suspendSoon();
    else a.resume();
  });
}
