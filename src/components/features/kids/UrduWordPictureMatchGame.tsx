'use client';

import { useState } from 'react';
import { PartyPopper, Sparkles } from 'lucide-react';
import { notoNastaliqUrdu } from '@/lib/fonts/urdu';

const ITEMS = [
  { emoji: '🐶', urdu: 'کتا', english: 'Dog' },
  { emoji: '🐱', urdu: 'بلی', english: 'Cat' },
  { emoji: '🐄', urdu: 'گائے', english: 'Cow' },
  { emoji: '🐦', urdu: 'چڑیا', english: 'Bird' },
  { emoji: '🍎', urdu: 'سیب', english: 'Apple' },
  { emoji: '🍌', urdu: 'کیلا', english: 'Banana' },
  { emoji: '🍊', urdu: 'مالٹا', english: 'Orange' },
  { emoji: '🍉', urdu: 'تربوز', english: 'Watermelon' },
  { emoji: '👨', urdu: 'ابو', english: 'Father' },
  { emoji: '👩', urdu: 'امی', english: 'Mother' },
  { emoji: '👦', urdu: 'بھائی', english: 'Brother' },
  { emoji: '👧', urdu: 'بہن', english: 'Sister' },
  { emoji: '☀️', urdu: 'سورج', english: 'Sun' },
  { emoji: '🌙', urdu: 'چاند', english: 'Moon' },
  { emoji: '💧', urdu: 'پانی', english: 'Water' },
  { emoji: '🏠', urdu: 'گھر', english: 'House' },
];

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function makeRound() {
  const target = ITEMS[Math.floor(Math.random() * ITEMS.length)]!;
  const wrongPool = shuffle(ITEMS.filter((item) => item.english !== target.english)).slice(0, 3);
  const options = shuffle([target, ...wrongPool]);
  return { target, options };
}

/** Everyday vocabulary (animals, fruits, family, home) — Urdu word for a shown picture.
 * Distinct vocab set from ShapeColorMatchGame (shapes/colors) so the /kids/urdu tabs don't overlap. */
export function UrduWordPictureMatchGame({ onCorrect }: { onCorrect?: () => void } = {}) {
  const [round, setRound] = useState(makeRound);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const pick = (english: string) => {
    if (feedback) return;
    if (english === round.target.english) {
      setFeedback('correct');
      setScore((s) => s + 1);
      onCorrect?.();
      setTimeout(() => {
        setRound(makeRound());
        setFeedback(null);
      }, 700);
    } else {
      setFeedback('wrong');
      setTimeout(() => setFeedback(null), 500);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8 py-6">
      <p className="kids-title text-center text-xl">
        What is this called in Urdu? <span className="block text-lg">اردو میں اسے کیا کہتے ہیں؟</span>
      </p>
      <div aria-hidden="true" className="kids-panel p-8 text-7xl">
        {round.target.emoji}
      </div>
      <div className="grid grid-cols-2 gap-4">
        {round.options.map((item) => (
          <button
            key={item.english}
            type="button"
            onClick={() => pick(item.english)}
            className="kids-answer kids-card--green flex w-32 flex-col items-center gap-1 px-3 py-4"
          >
            <span className={`${notoNastaliqUrdu.className} text-3xl leading-none`} dir="rtl" lang="ur">
              {item.urdu}
            </span>
            <span className="text-sm font-bold">{item.english}</span>
          </button>
        ))}
      </div>
      <p role="status" aria-live="polite" className="text-xl font-black">
        {feedback === 'correct' && (
          <span className="flex items-center gap-2 text-[var(--k-green)]">
            <PartyPopper aria-hidden="true" className="h-6 w-6" /> Yay! شاباش!
          </span>
        )}
        {feedback === 'wrong' && <span className="text-[#b3261e]">Try again! / پھر کوشش کرو!</span>}
      </p>
      <p className="flex items-center gap-2 text-lg font-black text-[#b45309]">
        <Sparkles aria-hidden="true" className="h-5 w-5" /> Stars: {score}
      </p>
    </div>
  );
}
