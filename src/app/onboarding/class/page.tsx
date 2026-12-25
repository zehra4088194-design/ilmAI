import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { safeProfileCompletionNext } from '@/lib/utils/checkProfileComplete';
import { ClassSelectStep } from '@/components/features/onboarding/ClassSelectStep';
import { completionView, getStudentCompletionState } from '@/lib/supabase/student-profile-completion';
import { resolveKidsDashboardEligibility } from '@/lib/kids/resolveEligibility';

export default async function OnboardingClassPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=%2Fonboarding%2Fclass');
  const state = await getStudentCompletionState(supabase, user.id);
  let next = safeProfileCompletionNext((await searchParams).next);
  if (next === '/dashboard' && (state.status === 'required' || (state.status === 'complete' && !state.exempt))) {
    const eligibility = await resolveKidsDashboardEligibility(supabase, user.id);
    if (eligibility.eligible) next = '/kids';
  }
  if (state.status === 'complete') redirect(next);
  return <ClassSelectStep initial={completionView(state)} next={next} />;
}
