import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { KidsHomeDashboard, type KidsLessonProgress } from '@/components/features/kids/KidsHomeDashboard';
import { buildDailyMissionSteps, computeDailyMissionStatus } from '@/lib/kids/dailyMission';

export const metadata = { title: "Today's Learning | ilm AI Kids" };

/** Activities per week that fill a lesson card's progress bar. */
const WEEKLY_TARGET = 5;

export default async function KidsHomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=%2Fkids');

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const weekStart = new Date(todayStart.getTime() - 6 * 86400000);

  const [{ data: todayLog }, { data: weekLog }, { data: profile }] = await Promise.all([
    supabase.from('kids_activity_log').select('category').eq('user_id', user.id).gte('created_at', todayStart.toISOString()),
    supabase.from('kids_activity_log').select('category').eq('user_id', user.id).gte('created_at', weekStart.toISOString()),
    supabase.from('profiles').select('xp').eq('id', user.id).maybeSingle(),
  ]);

  const todayCategories = new Set((todayLog || []).map((row) => row.category));
  const weekCategories = (weekLog || []).map((row) => row.category);
  const mission = computeDailyMissionStatus(todayCategories);

  const countWeek = (...categories: string[]) => weekCategories.filter((category) => categories.includes(category)).length;

  const progress: Record<string, KidsLessonProgress> = {
    english: { count: countWeek('english'), target: WEEKLY_TARGET, doneToday: todayCategories.has('english') },
    maths: { count: countWeek('maths'), target: WEEKLY_TARGET, doneToday: todayCategories.has('maths') },
    urdu: { count: countWeek('urdu'), target: WEEKLY_TARGET, doneToday: todayCategories.has('urdu') },
    quran: { count: countWeek('quran'), target: WEEKLY_TARGET, doneToday: todayCategories.has('quran') },
  };

  return (
    <KidsHomeDashboard
      xp={profile?.xp || 0}
      steps={buildDailyMissionSteps(mission)}
      rewardDone={mission.rewardDone}
      rewardUnlocked={mission.allFiveDone}
      progress={progress}
    />
  );
}
