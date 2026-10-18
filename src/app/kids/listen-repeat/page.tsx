'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Volume2 } from 'lucide-react';
import { KidsPageHeader } from '@/components/features/kids/kidsUI';
import { logKidsActivity } from '@/lib/kids/logActivity';
import { isSpeechAvailable, speakWord } from '@/lib/kids/speak';

const ITEMS = [
  { text: 'Apple', say: 'AP-ul', emoji: '🍎' },
  { text: 'Cat', say: 'KAT', emoji: '🐱' },
  { text: 'Dog', say: 'DOG', emoji: '🐶' },
  { text: 'Sun', say: 'SUN', emoji: '☀️' },
  { text: 'Ball', say: 'BAWL', emoji: '⚽' },
  { text: 'Star', say: 'STAR', emoji: '⭐' },
  { text: 'Fish', say: 'FISH', emoji: '🐟' },
  { text: 'Tree', say: 'TREE', emoji: '🌳' },
  { text: 'Car', say: 'KAR', emoji: '🚗' },
  { text: 'Book', say: 'BUK', emoji: '📚' },
  { text: 'House', say: 'HOWS', emoji: '🏠' },
  { text: 'Flower', say: 'FLOW-ur', emoji: '🌸' },
];

export default function KidsListenRepeatPage() {
  const [done, setDone] = useState<Set<string>>(new Set());
  const [quietWord, setQuietWord] = useState<string | null>(null);
  const router = useRouter();

  const listen = (item: (typeof ITEMS)[number]) => {
    if (speakWord(item.text) === 'no-audio') setQuietWord(item.text);
  };

  const markDone = async (text: string) => {
    if (done.has(text)) return;
    setDone((prev) => new Set(prev).add(text));
    const result = await logKidsActivity('listen-repeat', text, 2);
    if (result) router.refresh();
  };

  return (
    <div className="space-y-5">
      <KidsPageHeader title="Listen & Repeat" emoji="🔊" subtitle="Tap the speaker, listen carefully, then say the word out loud!" />

      {!isSpeechAvailable() && (
        <p className="kids-panel p-3 text-sm font-bold text-[var(--k-ink)]">
          This device has no voice audio, so each word shows a sound guide when you tap Listen.
        </p>
      )}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {ITEMS.map((item) => (
          <div key={item.text} className="kids-panel flex flex-col items-center gap-2 p-4 text-center">
            <span aria-hidden="true" className="text-4xl">
              {item.emoji}
            </span>
            <span className="text-sm font-black text-[var(--k-ink)]">{item.text}</span>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => listen(item)} aria-label={`Listen to ${item.text}`} className="kids-speak">
                <Volume2 aria-hidden="true" className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => markDone(item.text)}
                disabled={done.has(item.text)}
                className={`kids-btn kids-btn--compact ${done.has(item.text) ? 'kids-btn--success' : 'kids-btn--primary'}`}
              >
                <Check aria-hidden="true" className="h-3.5 w-3.5" /> {done.has(item.text) ? 'Said it!' : 'I said it!'}
              </button>
            </div>
            {quietWord === item.text && (
              <p role="status" className="kids-chip">
                Say it like: {item.say}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
