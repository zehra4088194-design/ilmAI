// WebAudio cues. Created lazily from a user gesture; every call is a no-op if audio is unavailable or muted.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let rumble: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let muted = false;
const cueTimers = new Set<ReturnType<typeof setTimeout>>();

function laterCue(fn: () => void, delay: number) {
  const timer = setTimeout(() => { cueTimers.delete(timer); fn(); }, delay);
  cueTimers.add(timer);
}

export function audioInit() {
  if (ctx || typeof window === "undefined") return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.25; master.connect(ctx.destination);
  } catch { ctx = null; }
}
export function audioMute(m: boolean) { muted = m; if (master) master.gain.value = m ? 0 : 0.25; if (m) audioStop(); }
export function audioMuted() { return muted; }
export function beep(freq = 880, dur = 0.12, vol = 0.6, type: OscillatorType = "sine") {
  if (!ctx || !master || muted) return;
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
/** Countdown tick: short beeps each second from T-10, a longer one at zero. */
export function countdownCue(secLeft: number) {
  if (secLeft <= 0) beep(1320, 0.6, 0.7);
  else if (secLeft <= 10) beep(secLeft <= 3 ? 990 : 740, 0.1, 0.5);
}
export function chime() { beep(520, 0.15, 0.4, "triangle"); laterCue(() => beep(780, 0.2, 0.4, "triangle"), 140); }
export function alarm() { beep(300, 0.25, 0.6, "square"); laterCue(() => beep(300, 0.25, 0.6, "square"), 320); }
export function rumbleStart() {
  if (!ctx || !master || muted || rumble) return;
  const n = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.sin(i * 12.9898) * 43758.5453 % 1)) / 1.02; d[i] = last * 3.5; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260;
  const gain = ctx.createGain(); gain.gain.value = 0.0001;
  src.connect(lp); lp.connect(gain); gain.connect(master); src.start();
  gain.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 1.5);
  rumble = { src, gain };
}
export function rumbleLevel(v: number) { if (rumble && ctx) rumble.gain.gain.setTargetAtTime(Math.max(0.0001, v), ctx.currentTime, 0.2); }
export function rumbleStop(immediate = false) {
  if (!rumble || !ctx) return;
  const r = rumble; rumble = null;
  if (immediate) { try { r.src.stop(); } catch { /* already stopped */ } return; }
  r.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.4);
  setTimeout(() => { try { r.src.stop(); } catch { /* already stopped */ } }, 1500);
}

/** Stop flight-owned sound when its view is hidden or unmounted. */
export function audioStop() {
  for (const timer of cueTimers) clearTimeout(timer);
  cueTimers.clear();
  rumbleStop(true);
}
