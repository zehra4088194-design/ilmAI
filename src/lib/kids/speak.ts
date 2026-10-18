// Tap-to-hear speech for the kids zone. Nothing here ever speaks on its own — every call
// comes from a click — and when the device has no speech engine the caller falls back to the
// written pronunciation guide instead of failing silently.

export type SpeakStatus = 'spoken' | 'no-audio';

export function isSpeechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function speakWord(text: string, lang = 'en-US'): SpeakStatus {
  if (!isSpeechAvailable()) return 'no-audio';
  try {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.85;
    utterance.pitch = 1.1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return 'spoken';
  } catch {
    return 'no-audio';
  }
}
