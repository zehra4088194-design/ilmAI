'use client';

import { useState } from 'react';
import { PartyPopper, Sparkles } from 'lucide-react';

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function makeRound() {
  const a = 1 + Math.floor(Math.random() * 20);
  let b = 1 + Math.floor(Math.random() * 20);
  while (b === a) b = 1 + Math.floor(Math.random() * 20); // never a tie
  const askBigger = Math.random() > 0.5;
  const answer = askBigger ? Math.max(a, b) : Math.min(a, b);
  return { options: shuffle([a, b]), askBigger, answer };
}

/** Tap whichever of two numbers is bigger (or smaller) — number-sense / comparison practice,
 * a different maths skill from CountAndTapGame (counting) and SimpleMathGame (arithmetic). */
export function NumberCompareGame({ onCorrect }: { onCorrect?: () => void } = {}) {
  const [round, setRound] = useState(makeRound);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const pick = (value: number) => {
    if (feedback) return;
    if (value === round.answer) {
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
        Tap the {round.askBigger ? 'BIGGER' : 'SMALLER'} number!
      </p>
      <div className="flex gap-6">
        {round.options.map((value, index) => (
          <button
            key={`${value}-${index}`}
            type="button"
            onClick={() => pick(value)}
            aria-label={`Number ${value}`}
            className="kids-answer kids-answer--flush kids-card--adventure h-28 w-28 text-5xl"
          >
            {value}
          </button>
        ))}
      </div>
      <p role="status" aria-live="polite" className="text-xl font-black">
        {feedback === 'correct' && (
          <span className="flex items-center gap-2 text-[var(--k-green)]">
            <PartyPopper aria-hidden="true" className="h-6 w-6" /> Yay! Great job!
          </span>
        )}
        {feedback === 'wrong' && <span className="text-[#b3261e]">Try again!</span>}
      </p>
      <p className="flex items-center gap-2 text-lg font-black text-[#b45309]">
        <Sparkles aria-hidden="true" className="h-5 w-5" /> Stars: {score}
      </p>
    </div>
  );
}
