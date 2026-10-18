'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, PartyPopper } from 'lucide-react';
import { logKidsActivity } from '@/lib/kids/logActivity';
import { KidsPanel } from './kidsUI';

interface StoryPage {
  emoji: string;
  text: string;
}

interface Story {
  id: string;
  title: string;
  cover_emoji: string;
  pages: StoryPage[];
  xp_reward: number;
}

export function StoryReader({ stories }: { stories: Story[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const router = useRouter();
  const active = stories.find((s) => s.id === activeId) || null;

  const openStory = (id: string) => {
    setActiveId(id);
    setPageIndex(0);
    setFinished(false);
  };

  const closeStory = () => {
    setActiveId(null);
    setPageIndex(0);
    setFinished(false);
  };

  const next = async () => {
    if (!active) return;
    if (pageIndex < active.pages.length - 1) {
      setPageIndex((i) => i + 1);
      return;
    }
    if (!finished) {
      setFinished(true);
      const result = await logKidsActivity('stories', active.id, active.xp_reward);
      if (result) router.refresh();
    }
  };

  if (active) {
    const page = active.pages[pageIndex];
    return (
      <div className="mx-auto max-w-md space-y-6">
        <button type="button" onClick={closeStory} className="kids-btn kids-btn--soft">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> All stories
        </button>
        <KidsPanel className="p-6 text-center">
          <p aria-hidden="true" className="text-6xl">
            {page?.emoji}
          </p>
          <p className="mt-4 text-lg font-black text-[var(--k-ink)]">{page?.text}</p>
        </KidsPanel>
        <div className="flex items-center justify-between">
          <p className="text-xs font-black text-[var(--k-ink-soft)]">
            Page {pageIndex + 1} / {active.pages.length}
          </p>
          {finished ? (
            <p role="status" className="flex items-center gap-1.5 text-sm font-black text-[var(--k-green)]">
              <PartyPopper aria-hidden="true" className="h-4 w-4" /> The End! +{active.xp_reward} stars
            </p>
          ) : (
            <button type="button" onClick={next} className="kids-btn kids-btn--primary">
              {pageIndex < active.pages.length - 1 ? 'Next' : 'Finish'} <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
      {stories.map((story) => (
        <button
          key={story.id}
          type="button"
          onClick={() => openStory(story.id)}
          className="kids-card kids-card--adventure flex flex-col items-center gap-2 p-5 text-center"
        >
          <span aria-hidden="true" className="text-4xl">
            {story.cover_emoji}
          </span>
          <span className="text-sm font-black">{story.title}</span>
        </button>
      ))}
      {stories.length === 0 && <p className="kids-sub col-span-full text-center">No stories yet.</p>}
    </div>
  );
}
