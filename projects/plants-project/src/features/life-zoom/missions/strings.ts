import type { Bi } from '../core/types';

/** Every user-facing UI string of the missions module, bilingual (Urdu = Pakistani textbook wording, see docs/URDU_GLOSSARY.md). */
export const S = {
  missions: { en: 'Missions', ur: 'مشنز' },
  pickerTitle: { en: 'Follow a particle through the zoom', ur: 'ایک ذرّے کے ساتھ پورے زوم کا سفر' },
  pickerHint: { en: 'Pick a mission. The camera takes you through the levels while a guide tells the story.', ur: 'ایک مشن چنیں۔ کیمرا آپ کو مختلف سطحوں سے گزارتا ہے اور ساتھ ساتھ کہانی سنائی جاتی ہے۔' },
  close: { en: 'Close', ur: 'بند کریں' },
  start: { en: 'Start', ur: 'شروع کریں' },
  done: { en: 'Completed', ur: 'مکمل' },
  basic: { en: 'Basic · Class 9–10', ur: 'بنیادی · جماعت 9–10' },
  advanced: { en: 'Advanced · Class 11–12', ur: 'اعلیٰ · جماعت 11–12' },
  steps: { en: 'steps', ur: 'مراحل' },
  moreAdvanced: { en: 'more advanced missions are available in Class 11–12 mode.', ur: 'مزید اعلیٰ مشنز جماعت 11–12 کے موڈ میں دستیاب ہیں۔' },
  switchDepth: { en: 'Switch', ur: 'تبدیل کریں' },
  noMissions: { en: 'No missions available.', ur: 'کوئی مشن دستیاب نہیں۔' },

  step: { en: 'Step', ur: 'مرحلہ' },
  of: { en: 'of', ur: 'از' },
  prev: { en: 'Previous step', ur: 'پچھلا مرحلہ' },
  next: { en: 'Next step', ur: 'اگلا مرحلہ' },
  finish: { en: 'Finish mission', ur: 'مشن مکمل کریں' },
  play: { en: 'Play', ur: 'چلائیں' },
  pause: { en: 'Pause', ur: 'روکیں' },
  speed: { en: 'Playback speed', ur: 'چلنے کی رفتار' },
  exit: { en: 'Exit mission', ur: 'مشن سے باہر نکلیں' },
  narrationOn: { en: 'Voice narration on', ur: 'آواز میں بیان چالو' },
  narrationOff: { en: 'Voice narration off', ur: 'آواز میں بیان بند' },
  noVoice: { en: 'No voice for this language on this device', ur: 'اس آلے پر اس زبان کی آواز دستیاب نہیں' },
  heading: { en: 'Heading to', ur: 'منزل' },
  strayed: { en: 'You left this step’s scene, so the mission is paused.', ur: 'آپ اس مرحلے کے منظر سے باہر آ گئے ہیں، اس لیے مشن رکا ہوا ہے۔' },
  resume: { en: 'Resume', ur: 'جاری رکھیں' },

  complete: { en: 'Mission complete!', ur: 'مشن مکمل!' },
  badge: { en: 'Badge earned', ur: 'بیج حاصل ہوا' },
  route: { en: 'Your route', ur: 'آپ کا راستہ' },
  recap: { en: 'Quick recap', ur: 'فوری جائزہ' },
  noQuiz: { en: 'Recap questions for these levels are not available yet.', ur: 'ان سطحوں کے جائزہ سوالات ابھی دستیاب نہیں۔' },
  correct: { en: 'Correct!', ur: 'درست!' },
  notQuite: { en: 'Not quite.', ur: 'درست نہیں۔' },
  nextQ: { en: 'Next question', ur: 'اگلا سوال' },
  seeScore: { en: 'See my score', ur: 'میرا نتیجہ دیکھیں' },
  score: { en: 'You answered', ur: 'آپ نے' },
  scoreOf: { en: 'correctly', ur: 'درست جواب دیے' },
  replay: { en: 'Replay', ur: 'دوبارہ چلائیں' },
  moreMissions: { en: 'More missions', ur: 'مزید مشنز' },
  question: { en: 'Question', ur: 'سوال' },
} satisfies Record<string, Bi>;

export const OPTION_LETTERS: Record<'en' | 'ur', string[]> = {
  en: ['A', 'B', 'C', 'D'],
  ur: ['الف', 'ب', 'ج', 'د'],
};
