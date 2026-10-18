'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpenText, Check, Clock, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { QuranCallRoom } from '@/components/features/quran/QuranCallRoom';
import type { QuranStudentGroup } from '@/lib/quran/access';
import type { QuranAttendanceSummary } from '@/lib/quran/attendance-summary';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function todayDow(): number {
  const jsDay = new Date().getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 7 : jsDay;
}

function classStatus(group: QuranStudentGroup, attendedToday: boolean): { label: string; tone: 'green' | 'amber' | 'muted' } {
  if (attendedToday) return { label: "You joined today's class! ✅", tone: 'green' };
  if (!group.days_of_week.includes(todayDow())) {
    const nextDay = group.days_of_week[0];
    return { label: `No class today. Next class: ${nextDay ? DAY_LABELS[nextDay - 1] : '—'}`, tone: 'muted' };
  }
  const [hourStr, minuteStr] = (group.session_time || '00:00').split(':');
  const sessionMinutes = Number(hourStr) * 60 + Number(minuteStr || 0);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (nowMinutes < sessionMinutes) {
    return { label: `Class starts today at ${group.session_time}`, tone: 'amber' };
  }
  if (nowMinutes <= sessionMinutes + 60) {
    return { label: "Class time! Tap Join to enter now.", tone: 'green' };
  }
  return { label: "Today's class time has passed.", tone: 'muted' };
}

export function KidsQuranView({
  groups,
  attendance,
  practiceDoneToday,
}: {
  groups: QuranStudentGroup[];
  attendance: QuranAttendanceSummary;
  practiceDoneToday: boolean;
}) {
  const [activeGroup, setActiveGroup] = useState<QuranStudentGroup | null>(null);
  const [practiceDone, setPracticeDone] = useState(practiceDoneToday);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const markPractice = async () => {
    if (practiceDone || saving) return;
    setSaving(true);
    try {
      const res = await fetch('/api/quran/practice', { method: 'POST' });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Could not save your practice.');
        return;
      }
      setPracticeDone(true);
      toast.success('Great job reading today! +10 stars');
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (activeGroup) {
    return <QuranCallRoom groupId={activeGroup.id} groupName={activeGroup.name} role="student" onLeave={() => setActiveGroup(null)} />;
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div>
        <h1 className="kids-title flex items-center gap-2 text-xl">
          <BookOpenText aria-hidden="true" className="h-6 w-6 text-[var(--k-green)]" /> Quran Class 📗
        </h1>
        <p className="kids-sub">Your daily morning recitation class.</p>
      </div>

      {groups.length === 0 ? (
        <div className="kids-panel p-6 text-center">
          <p aria-hidden="true" className="text-4xl">
            📗
          </p>
          <p className="mt-2 text-sm font-bold text-[var(--k-ink)]">No Quran class yet</p>
          <p className="mt-1 text-xs font-semibold text-[var(--k-ink-soft)]">Ask your parent to add you to a Quran group.</p>
        </div>
      ) : (
        groups.map((group) => {
          const status = classStatus(group, attendance.attendedToday);
          return (
            <div key={group.id} className="kids-panel space-y-4 p-5">
              <div>
                <p className="text-lg font-black text-[var(--k-ink)]">{group.name}</p>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--k-ink-soft)]">
                  <Clock aria-hidden="true" className="h-3.5 w-3.5" />
                  {group.session_time} · {group.days_of_week.map((d) => DAY_LABELS[d - 1]).join(', ')} · with {group.teacher_name}
                </p>
              </div>

              <div className="kids-panel kids-panel--flat p-3">
                <p className="text-[11px] font-black text-[var(--k-green)]">Today&apos;s Lesson</p>
                <p className="text-sm font-semibold text-[var(--k-ink)]">
                  {group.current_lesson || 'Your teacher hasn\'t set today\'s lesson yet.'}
                </p>
              </div>

              <div
                className={`p-3 text-sm font-bold ${
                  status.tone === 'green'
                    ? 'bg-[#e2f6ec] text-[var(--k-green)]'
                    : status.tone === 'amber'
                      ? 'bg-[#fff1d6] text-[#8a5000]'
                      : 'bg-[var(--k-cream-deep)] text-[var(--k-ink-soft)]'
                } rounded-2xl`}
              >
                {status.label}
              </div>

              <button type="button" disabled={group.status !== 'active'} onClick={() => setActiveGroup(group)} className="kids-btn kids-btn--success w-full">
                <Phone aria-hidden="true" className="h-4 w-4" /> Join Class
              </button>
            </div>
          );
        })
      )}

      <div className="kids-panel p-5">
        <p className="text-sm font-black text-[var(--k-ink)]">Reading &amp; Practice</p>
        <p className="mt-1 text-xs font-semibold text-[var(--k-ink-soft)]">Did you read/practice your Quran lesson today?</p>
        <button
          type="button"
          onClick={markPractice}
          disabled={practiceDone || saving}
          className={`kids-btn mt-3 w-full ${practiceDone ? 'kids-btn--success' : 'kids-btn--primary'}`}
        >
          <Check aria-hidden="true" className="h-4 w-4" /> {practiceDone ? 'Done for today!' : 'I practiced today!'}
        </button>
      </div>

      <div className="kids-panel p-5">
        <p className="text-sm font-black text-[var(--k-ink)]">Attendance</p>
        <p className="mt-1 text-3xl font-black text-[var(--k-green)]">{attendance.thisMonthCount}</p>
        <p className="text-xs font-semibold text-[var(--k-ink-soft)]">classes attended this month</p>
      </div>
    </div>
  );
}
