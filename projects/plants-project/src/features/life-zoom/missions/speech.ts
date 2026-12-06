/**
 * Optional narration through the Web Speech API. Everything is feature-detected and wrapped in try/catch:
 * a missing API, a missing voice or a browser error simply means "no sound" — the mission never waits on it
 * for more than a short grace period (see runner.ts).
 */
import type { Lang } from '../core/types';

type Synth = SpeechSynthesis;
const synth = (): Synth | null => {
  try {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null;
  } catch {
    return null;
  }
};

export const speechSupported = (): boolean => synth() !== null;

const PREFS: Record<Lang, string[]> = {
  ur: ['ur-PK', 'ur-IN', 'ur'],
  en: ['en-IN', 'en-GB', 'en-US', 'en'],
};

export function pickVoice(lang: Lang): SpeechSynthesisVoice | null {
  const s = synth();
  if (!s) return null;
  let voices: SpeechSynthesisVoice[] = [];
  try {
    voices = s.getVoices();
  } catch {
    return null;
  }
  const ok = (v: SpeechSynthesisVoice) => v.lang?.toLowerCase().startsWith(lang);
  const pool = voices.filter(ok);
  for (const p of PREFS[lang]) {
    const hit = pool.find((v) => v.lang.toLowerCase().replace('_', '-') === p.toLowerCase() && v.localService) ?? pool.find((v) => v.lang.toLowerCase().replace('_', '-') === p.toLowerCase());
    if (hit) return hit;
  }
  return pool[0] ?? null;
}

export const hasVoiceFor = (lang: Lang): boolean => pickVoice(lang) !== null;

/** Subscribe to the (asynchronous) arrival of voices. Returns an unsubscribe function. */
export function onVoicesChanged(cb: () => void): () => void {
  const s = synth();
  if (!s) return () => {};
  try {
    s.addEventListener('voiceschanged', cb);
    return () => s.removeEventListener('voiceschanged', cb);
  } catch {
    return () => {};
  }
}

/** Makes chemistry notation speakable ("H⁺" → "H plus", "CO₂" → "CO2"). */
export function speakable(text: string, lang: Lang): string {
  const sub: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
  let t = text.replace(/[₀-₉]/g, (c) => sub[c] ?? c);
  t = lang === 'ur'
    ? t.replace(/⁺/g, ' پلس ').replace(/⁻/g, ' مائنس ').replace(/→/g, ' سے ')
    : t.replace(/⁺/g, ' plus ').replace(/⁻/g, ' minus ').replace(/→/g, ' gives ');
  return t.replace(/\s+/g, ' ').trim();
}

export function cancelSpeech(): void {
  cancelActive?.();
  try {
    synth()?.cancel();
  } catch {
    /* ignore */
  }
}

let cancelActive: (() => void) | null = null;

/** Speaks `text`; `onDone` fires once on end, error or timeout. Cancellation discards callbacks from that utterance. */
export function speak(text: string, lang: Lang, rate: number, onDone: () => void): boolean {
  cancelSpeech();
  const s = synth();
  if (!s) return false;
  const voice = pickVoice(lang);
  if (!voice) return false;
  let finished = false;
  let start: ReturnType<typeof setTimeout> | undefined;
  let safety: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => {
    finished = true;
    clearTimeout(start);
    clearTimeout(safety);
    if (cancelActive === cancel) cancelActive = null;
  };
  cancelActive = cancel;
  const done = () => {
    if (finished) return;
    cancel();
    onDone();
  };
  const maxMs = Math.min(40000, 3000 + text.length * 120 / Math.max(0.5, rate));
  safety = setTimeout(done, maxMs);
  try {
    const u = new SpeechSynthesisUtterance(speakable(text, lang));
    u.voice = voice;
    u.lang = voice.lang;
    u.rate = Math.min(1.6, Math.max(0.6, rate));
    u.onend = done;
    u.onerror = done;
    // Chrome drops speak() calls issued in the same tick as cancel() — defer slightly.
    start = setTimeout(() => {
      if (finished) return;
      try {
        s.speak(u);
      } catch {
        done();
      }
    }, 60);
    return true;
  } catch {
    done();
    return false;
  }
}
