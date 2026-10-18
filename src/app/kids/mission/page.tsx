import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { TodaysLearningStrip } from '@/components/features/kids/TodaysLearningStrip';
import { MissionCheckIn } from '@/components/features/kids/MissionCheckIn';
import { KidsPageHeader, KidsPanel } from '@/components/features/kids/kidsUI';
import { buildDailyMissionSteps, computeDailyMissionStatus } from '@/lib/kids/dailyMission';

export const metadata = { title: 'Daily Learning Mission | ilm AI Kids' };

export default async function KidsMissionPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=%2Fkids%2Fmission');

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const { data: todayLog } = await supabase
    .from('kids_activity_log')
    .select('category')
    .eq('user_id', user.id)
    .gte('created_at', todayStart.toISOString());

  const status = computeDailyMissionStatus((todayLog || []).map((row) => row.category));

  return (
    <div className="space-y-6">
      <KidsPageHeader title="Daily Learning Mission" emoji="🎯" subtitle="Complete today's 5 steps to unlock your reward!" />

      <KidsPanel>
        <div className="mb-3 flex items-center justify-between text-sm font-black text-[var(--k-ink)]">
          <span>Today&apos;s Progress</span>
          <span>
            {status.doneCount} / 5
          </span>
        </div>
        <div
          className="kids-meter kids-meter--light"
          role="progressbar"
          aria-valuenow={Math.round((status.doneCount / 5) * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Today's steps completed"
        >
          <span style={{ width: `${(status.doneCount / 5) * 100}%` }} />
        </div>
      </KidsPanel>

      {!status.missionDone && <MissionCheckIn />}

      <TodaysLearningStrip
        steps={buildDailyMissionSteps(status)}
        rewardDone={status.rewardDone}
        rewardUnlocked={status.allFiveDone}
      />
    </div>
  );
}
