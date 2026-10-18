'use client';

import { useState, type ComponentType } from 'react';
import { useRouter } from 'next/navigation';
import { logKidsActivity } from '@/lib/kids/logActivity';
import { KidsPageHeader, KidsPanel, KidsPillBar } from './kidsUI';

interface GameTab {
  key: string;
  label: string;
  emoji: string;
  Component: ComponentType<{ onCorrect?: () => void }>;
  category: string;
  xp: number;
}

/**
 * Shared shell for kids sections that host one or more mini-games (English, Maths, Urdu) —
 * a segmented pill switcher plus the active game, wired so every correct answer logs XP via
 * logKidsActivity/awardXp instead of only incrementing local score.
 */
export function GameTabsSection({ title, subtitle, tabs }: { title: string; subtitle: string; tabs: GameTab[] }) {
  const [activeKey, setActiveKey] = useState(tabs[0]?.key);
  const router = useRouter();
  const active = tabs.find((tab) => tab.key === activeKey) || tabs[0];

  const handleCorrect = () => {
    if (!active) return;
    logKidsActivity(active.category, active.key, active.xp).then((result) => {
      if (result) router.refresh();
    });
  };

  if (!active) return null;

  return (
    <div className="space-y-5">
      <KidsPageHeader title={title} subtitle={subtitle} />

      {tabs.length > 1 && <KidsPillBar items={tabs} activeKey={activeKey} onSelect={setActiveKey} label="Choose a game" />}

      <KidsPanel>
        <active.Component onCorrect={handleCorrect} />
      </KidsPanel>
    </div>
  );
}
