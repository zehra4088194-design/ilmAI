import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { Flame, Lock, Star, Trophy } from 'lucide-react';
import { KidsPageHeader } from '@/components/features/kids/kidsUI';

export const metadata = { title: 'Rewards | ilm AI Kids' };

// Kid-styled reuse of the same achievements/user_achievements query pattern as
// src/components/features/progress/AchievementsList/index.tsx — same tables, bigger
// and more colorful for the kids app.
export default async function KidsRewardsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=%2Fkids%2Frewards');

  const [{ data: profile }, { data: achievements }, { data: earned }] = await Promise.all([
    supabase.from('profiles').select('xp, streak, coins').eq('id', user.id).maybeSingle(),
    supabase.from('achievements').select('id, name, description, icon_url').order('condition_value', { ascending: true }),
    supabase.from('user_achievements').select('achievement_id').eq('user_id', user.id),
  ]);

  const earnedIds = new Set((earned || []).map((row) => row.achievement_id));
  const list = achievements || [];

  return (
    <div className="space-y-6">
      <KidsPageHeader title="Rewards / Achievement Room" emoji="🏆" subtitle="Look at everything you've earned!" />

      <div className="grid grid-cols-3 gap-3">
        <div className="kids-card kids-card--adventure flex flex-col items-center gap-1 p-4 text-center">
          <Star aria-hidden="true" className="h-6 w-6" fill="currentColor" />
          <span className="text-xl font-black">{profile?.xp || 0}</span>
          <span className="text-[10px] font-bold text-white/90">Stars</span>
        </div>
        <div className="kids-card kids-card--pink flex flex-col items-center gap-1 p-4 text-center">
          <Flame aria-hidden="true" className="h-6 w-6" fill="currentColor" />
          <span className="text-xl font-black">{profile?.streak || 0}</span>
          <span className="text-[10px] font-bold text-white/90">Day Streak</span>
        </div>
        <div className="kids-card kids-card--green flex flex-col items-center gap-1 p-4 text-center">
          <Trophy aria-hidden="true" className="h-6 w-6" />
          <span className="text-xl font-black">{earnedIds.size}</span>
          <span className="text-[10px] font-bold text-white/90">Badges</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        {list.map((achievement) => {
          const isEarned = earnedIds.has(achievement.id);
          return (
            <div
              key={achievement.id}
              className={`flex flex-col items-center gap-2 p-4 text-center ${isEarned ? 'kids-card kids-card--purple' : 'kids-panel'}`}
            >
              <span
                aria-hidden="true"
                className={`flex h-12 w-12 items-center justify-center rounded-full ${isEarned ? 'bg-white/25' : 'bg-[var(--k-cream-deep)]'}`}
              >
                {isEarned ? <Trophy className="h-6 w-6 text-white" /> : <Lock className="h-5 w-5 text-[var(--k-ink-soft)]" />}
              </span>
              <span className={`text-xs font-black ${isEarned ? '' : 'text-[var(--k-ink)]'}`}>{achievement.name}</span>
              <span className={`text-[10px] font-semibold ${isEarned ? 'text-white/90' : 'text-[var(--k-ink-soft)]'}`}>
                {achievement.description}
              </span>
            </div>
          );
        })}
        {list.length === 0 && <p className="kids-sub col-span-full text-center">No badges set up yet.</p>}
      </div>
    </div>
  );
}
