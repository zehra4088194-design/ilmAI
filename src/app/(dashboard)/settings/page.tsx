import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile } from '@/lib/supabase/my-profile';
import { SettingsTabs } from '@/components/features/settings/SettingsTabs';
import { getUserGradeLevel } from '@/lib/supabase/getUserGradeLevel';
import { CurriculumFeatureToggle } from '@/components/features/curriculum/CurriculumFeatureToggle';
import { getStudentApplicationContext } from '@/lib/student-applications/server';
export const metadata: Metadata = { title: 'Settings' };

export default async function SettingsPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string; linkId?: string; view?: string; mfa?: string; next?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = user ? await getMyProfile(supabase,user.id) : null;
  const { gradeLevel } = await getUserGradeLevel(supabase, user!.id);
  const institutions = profile?.role === 'student' ? await getStudentApplicationContext(user!.id) : [];
  const params = await searchParams;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences.</p>
      </div>
      <CurriculumFeatureToggle />
      <SettingsTabs
        profile={profile}
        currentGradeLevel={gradeLevel}
        initialTab={params?.tab}
        initialLinkId={params?.linkId}
        initialParentView={params?.view === 'files' ? 'files' : params?.view === 'chat' ? 'chat' : undefined}
        autoStartMfa={params?.mfa === 'start'}
        continueAfterMfaHref={params?.next && params.next.startsWith('/') && !params.next.startsWith('//') ? params.next : null}
        hasInstitutionConnection={profile?.role === 'student' ? institutions.length > 0 : true}
      />
    </div>
  );
}
