'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { MemoryMatchGame } from '@/components/features/kids/MemoryMatchGame';
import { KidsPageHeader, KidsPanel, KidsPillBar } from '@/components/features/kids/kidsUI';
import { logKidsActivity } from '@/lib/kids/logActivity';

const THEMES = [
  { key: 'animals', label: 'Animals', emoji: '🐶' },
  { key: 'fruits', label: 'Fruits', emoji: '🍎' },
  { key: 'shapes', label: 'Shapes', emoji: '⭐' },
  { key: 'space', label: 'Space', emoji: '🚀' },
  { key: 'ocean', label: 'Ocean', emoji: '🐠' },
];

export default function KidsMemoryPage() {
  const [theme, setTheme] = useState('animals');
  const router = useRouter();

  const handleCorrect = () => {
    logKidsActivity('memory', theme, 3).then((result) => {
      if (result) router.refresh();
    });
  };

  return (
    <div className="space-y-5">
      <KidsPageHeader title="Memory Games" emoji="🧠" subtitle="Flip the cards and find the pairs!" />
      <KidsPillBar items={THEMES} activeKey={theme} onSelect={setTheme} label="Choose a card theme" />
      <KidsPanel>
        <MemoryMatchGame key={theme} theme={theme} onCorrect={handleCorrect} />
      </KidsPanel>
    </div>
  );
}
