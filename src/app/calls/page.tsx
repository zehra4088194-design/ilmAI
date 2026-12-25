import { redirect } from 'next/navigation';
import { PhoneCall } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireSchoolContext } from '@/lib/school-erp/access';
import { requireCollegeContext } from '@/lib/college-erp/access';
import { getCallDirectory } from '@/lib/calling/queries';
import { CallDirectoryList } from '@/components/features/calling/CallDirectoryList';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { saveCallPhoneConsent } from '@/lib/calling/actions';

export default async function CallsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login?redirect=%2Fcalls');

  const school = await requireSchoolContext('dashboard.read');
  const schoolContext = school.context;
  const collegeContext = schoolContext
    ? null
    : (await requireCollegeContext('dashboard.read')).context;

  const institutionType = schoolContext
    ? ('school' as const)
    : collegeContext
      ? ('college' as const)
      : ('consumer' as const);

  const organizationId =
    schoolContext?.organization.id || collegeContext?.organization.id || 'consumer';
  const directory = await getCallDirectory(supabase, institutionType, organizationId, user.id);
  const { data: preferences } = await (supabase as any).from('profile_call_preferences')
    .select('share_phone').eq('profile_id', user.id).maybeSingle();

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 py-3">
      <div>
        <h1 className="text-2xl font-black tracking-tight">Contact Directory</h1>
        <p className="text-muted-foreground text-sm">
          In-app person-to-person calling is disabled. Use the saved phone number to call through
          your device&apos;s normal dialer. Only approved contacts with permission can share a number.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Phone privacy</CardTitle></CardHeader>
        <CardContent>
          <form action={saveCallPhoneConsent} className="space-y-3">
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" name="share_phone" defaultChecked={preferences?.share_phone === true} className="mt-1 h-4 w-4" />
              <span>Share my saved phone number with eligible, approved contacts only.</span>
            </label>
            <p className="text-xs text-muted-foreground">Student phone numbers are visible only to linked guardians. No number is shared by default.</p>
            <button type="submit" className="rounded-lg border px-4 py-2 text-sm font-semibold">Save privacy setting</button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <PhoneCall className="h-4 w-4" /> People
          </CardTitle>
        </CardHeader>
        <CardContent>
          <CallDirectoryList
            institutionType={institutionType}
            organizationId={organizationId}
            entries={directory}
          />
        </CardContent>
      </Card>
    </main>
  );
}
