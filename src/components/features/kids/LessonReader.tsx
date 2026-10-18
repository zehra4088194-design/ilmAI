'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Check } from 'lucide-react';
import { logKidsActivity } from '@/lib/kids/logActivity';
import { KidsPanel } from './kidsUI';

interface Lesson {
  id: string;
  title: string;
  category: string;
  content: string;
  emoji: string;
  xp_reward: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  dua: 'Duas 🤲',
  prophet_story: 'Prophet Stories 🕋',
  value: 'Good Values 🌟',
};

export function LessonReader({ lessons, category }: { lessons: Lesson[]; category: string }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const router = useRouter();
  const active = lessons.find((l) => l.id === activeId) || null;

  const markRead = async () => {
    if (!active || done.has(active.id)) return;
    setDone((prev) => new Set(prev).add(active.id));
    const result = await logKidsActivity(category, active.id, active.xp_reward);
    if (result) router.refresh();
  };

  if (active) {
    return (
      <div className="mx-auto max-w-md space-y-5">
        <button type="button" onClick={() => setActiveId(null)} className="kids-btn kids-btn--soft">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> All lessons
        </button>
        <KidsPanel className="p-6 text-center">
          <p aria-hidden="true" className="text-6xl">
            {active.emoji}
          </p>
          <p className="kids-title mt-3 text-lg">{active.title}</p>
          <p className="kids-sub mt-3 text-sm leading-relaxed">{active.content}</p>
        </KidsPanel>
        <button
          type="button"
          onClick={markRead}
          disabled={done.has(active.id)}
          className={`kids-btn ${done.has(active.id) ? 'kids-btn--success' : 'kids-btn--primary'} mx-auto`}
        >
          <Check aria-hidden="true" className="h-4 w-4" /> {done.has(active.id) ? `Read! +${active.xp_reward} stars` : 'I read it!'}
        </button>
      </div>
    );
  }

  const grouped = lessons.reduce<Record<string, Lesson[]>>((acc, lesson) => {
    (acc[lesson.category] ||= []).push(lesson);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([cat, items]) => (
        <div key={cat}>
          <p className="kids-label mb-2 px-1">{CATEGORY_LABELS[cat] || cat}</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map((lesson) => (
              <button
                key={lesson.id}
                type="button"
                onClick={() => setActiveId(lesson.id)}
                className="kids-card kids-card--green flex flex-col items-center gap-2 p-4 text-center"
              >
                <span aria-hidden="true" className="text-3xl">
                  {lesson.emoji}
                </span>
                <span className="text-xs font-black">{lesson.title}</span>
                {done.has(lesson.id) && (
                  <span className="flex items-center gap-1 text-[10px] font-black text-white/90">
                    <Check aria-hidden="true" className="h-3 w-3" /> Read
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      ))}
      {lessons.length === 0 && <p className="kids-sub">No lessons yet.</p>}
    </div>
  );
}
