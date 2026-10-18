'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PartyPopper, Sparkles } from 'lucide-react';
import { logKidsActivity } from '@/lib/kids/logActivity';

export interface McqItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  emoji: string;
  xpReward: number;
  funFact?: string | null;
}

const OPTION_ACCENTS = ['cyan', 'purple', 'pink', 'green'];

/** Shared one-question-at-a-time MCQ deck used by GK, standalone Quiz, and the Daily Mini Challenge. */
export function McqDeck({ items, category }: { items: McqItem[]; category: string }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const router = useRouter();
  const item = items[index];

  const pick = async (optionIndex: number) => {
    if (picked !== null || !item) return;
    setPicked(optionIndex);
    if (optionIndex === item.correctIndex) {
      setScore((s) => s + 1);
      const result = await logKidsActivity(category, item.id, item.xpReward);
      if (result) router.refresh();
    }
  };

  const next = () => {
    setPicked(null);
    setIndex((i) => i + 1);
  };

  if (!item) {
    return (
      <div className="flex flex-col items-center gap-3 py-10 text-center">
        <p className="flex items-center gap-2 text-xl font-black text-[var(--k-green)]">
          <PartyPopper aria-hidden="true" className="h-6 w-6" /> All done for now!
        </p>
        <p className="kids-sub">You got {score} / {items.length} right. Come back tomorrow for more!</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6 py-4">
      <p className="flex items-center gap-2 text-lg font-black text-[#b45309]">
        <Sparkles aria-hidden="true" className="h-5 w-5" /> Score: {score} / {items.length}
      </p>
      <div aria-hidden="true" className="text-6xl">
        {item.emoji}
      </div>
      <p className="max-w-md text-center text-xl font-black text-[var(--k-ink)]">{item.question}</p>
      <div className="grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
        {item.options.map((option, optionIndex) => {
          const isCorrect = optionIndex === item.correctIndex;
          const showState = picked !== null;
          const accent = OPTION_ACCENTS[optionIndex % OPTION_ACCENTS.length];
          return (
            <button
              key={option}
              type="button"
              onClick={() => pick(optionIndex)}
              disabled={picked !== null}
              className={`kids-answer kids-card--${accent} ${
                showState && isCorrect ? 'kids-answer--right' : showState && optionIndex === picked ? 'kids-answer--wrong' : ''
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="flex flex-col items-center gap-2">
          <p
            role="status"
            aria-live="polite"
            className={`text-lg font-black ${picked === item.correctIndex ? 'text-[var(--k-green)]' : 'text-[#b3261e]'}`}
          >
            {picked === item.correctIndex ? 'Correct! Great job! 🎉' : 'Not quite — the right answer is highlighted!'}
          </p>
          {item.funFact && <p className="kids-sub max-w-sm text-center text-xs">💡 {item.funFact}</p>}
          <button type="button" onClick={next} className="kids-btn kids-btn--primary">
            Next
          </button>
        </div>
      )}
    </div>
  );
}
