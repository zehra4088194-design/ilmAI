import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { getMyProfile } from '@/lib/supabase/my-profile';
import { UniversityDashboard } from '@/components/features/dashboard/UniversityDashboard';

export const metadata: Metadata = { title: 'University Hub' };

export default async function UniversityIndexPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const profile = user ? await getMyProfile(supabase,user.id) : null;

  return <UniversityDashboard profile={profile} />;
}
