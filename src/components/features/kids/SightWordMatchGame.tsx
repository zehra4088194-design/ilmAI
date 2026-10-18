'use client';

import { useState } from 'react';
import { PartyPopper, Sparkles } from 'lucide-react';

const WORDS: Array<{ word: string; emoji: string }> = [
  { word: 'APPLE', emoji: '🍎' },
  { word: 'BANANA', emoji: '🍌' },
  { word: 'ELEPHANT', emoji: '🐘' },
  { word: 'UMBRELLA', emoji: '☂️' },
  { word: 'BUTTERFLY', emoji: '🦋' },
  { word: 'MOUNTAIN', emoji: '⛰️' },
  { word: 'BICYCLE', emoji: '🚲' },
  { word: 'RAINBOW', emoji: '🌈' },
  { word: 'GUITAR', emoji: '🎸' },
  { word: 'BALLOON', emoji: '🎈' },
  { word: 'CAMERA', emoji: '📷' },
  { word: 'ROCKET', emoji: '🚀' },
  { word: 'PENGUIN', emoji: '🐧' },
  { word: 'DOLPHIN', emoji: '🐬' },
  { word: 'CASTLE', emoji: '🏰' },
  { word: 'SANDWICH', emoji: '🥪' },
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
  const target = WORDS[Math.floor(Math.random() * WORDS.length)]!;
  const wrongPool = shuffle(WORDS.filter((w) => w.word !== target.word)).slice(0, 3);
  const options = shuffle([target, ...wrongPool]);
  return { target, options };
}

/** Read the word, tap the matching picture — sight-word / reading recognition (the reverse
 * skill of SpellingPopGame, which goes picture -> spelling instead of word -> picture). */
export function SightWordMatchGame({ onCorrect }: { onCorrect?: () => void } = {}) {
  const [round, setRound] = useState(makeRound);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const pick = (word: string) => {
    if (feedback) return;
    if (word === round.target.word) {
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
      <p className="kids-title text-center text-xl">Which picture matches this word?</p>
      <div className="kids-card kids-card--cyan px-8 py-5 text-4xl font-black tracking-widest">{round.target.word}</div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {round.options.map((option, index) => (
          <button
            key={`${option.word}-${index}`}
            type="button"
            onClick={() => pick(option.word)}
            aria-label={option.word}
            className="kids-answer kids-answer--flush kids-panel kids-answer--light h-20 w-20 text-5xl"
          >
            {option.emoji}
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
