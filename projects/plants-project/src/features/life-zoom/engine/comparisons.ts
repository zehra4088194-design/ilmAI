/** Real-world size comparisons for the log-scale ruler (nearest by log10 metres). */
import type { Bi } from '../core/types';

interface Cmp { log: number; text: Bi }

const TABLE: Cmp[] = [
  { log: 11.2, text: { en: 'Sun–Earth ≈ 150 million km — light needs 8 min 20 s', ur: 'سورج سے زمین ≈ 15 کروڑ کلومیٹر — روشنی کو 8 منٹ 20 سیکنڈ لگتے ہیں' } },
  { log: 7.1, text: { en: 'the whole Earth ≈ 12,700 km across', ur: 'پوری زمین ≈ 12,700 کلومیٹر چوڑی' } },
  { log: 3, text: { en: 'about ten football fields ≈ 1 km', ur: 'تقریباً دس فٹ بال گراؤنڈ ≈ 1 کلومیٹر' } },
  { log: 0, text: { en: 'a doorway ≈ 1 m', ur: 'ایک دروازے کی چوڑائی ≈ 1 میٹر' } },
  { log: -1, text: { en: 'a human palm ≈ 10 cm', ur: 'انسانی ہتھیلی ≈ 10 سینٹی میٹر' } },
  { log: -3, text: { en: 'a grain of sand ≈ 1 mm', ur: 'ریت کا ایک ذرہ ≈ 1 ملی میٹر' } },
  { log: -4.15, text: { en: 'a human hair ≈ 70 µm', ur: 'انسانی بال ≈ 70 مائیکرومیٹر' } },
  { log: -5, text: { en: 'a red blood cell ≈ 7 µm', ur: 'خون کا سرخ خلیہ ≈ 7 مائیکرومیٹر' } },
  { log: -6, text: { en: 'a bacterium ≈ 1–2 µm', ur: 'ایک جرثومہ ≈ 1–2 مائیکرومیٹر' } },
  { log: -7, text: { en: 'a flu virus ≈ 100 nm', ur: 'فلو کا وائرس ≈ 100 نینو میٹر' } },
  { log: -8, text: { en: 'a ribosome ≈ 20–25 nm', ur: 'رائبوسوم ≈ 20–25 نینو میٹر' } },
  { log: -9, text: { en: 'DNA double helix ≈ 2 nm wide', ur: 'ڈی این اے کا دہرا گچھا ≈ 2 نینو میٹر چوڑا' } },
  { log: -10, text: { en: 'a single atom ≈ 0.1–0.3 nm', ur: 'ایک ایٹم ≈ 0.1–0.3 نینو میٹر' } },
];

export function compareFor(log10m: number): Bi {
  let best = TABLE[0] as Cmp;
  for (const c of TABLE) if (Math.abs(c.log - log10m) < Math.abs(best.log - log10m)) best = c;
  return best.text;
}
