import { redirect } from 'next/navigation';
import {getMyProfile} from '@/lib/supabase/my-profile';
import { createClient } from '@/lib/supabase/server';
import { DashboardShell } from '@/components/layout/DashboardShell';
import { PersonalizationModal } from '@/components/features/onboarding/PersonalizationModal';
import { PublicResourceShell } from '@/components/layout/PublicResourceShell';
import { resolveInstitutionBranding } from '@/lib/branding/resolveInstitutionBranding';
import { resolveMembershipRedirect } from '@/lib/auth/resolveMembershipRedirect';
import { getCallIdentity } from '@/lib/calling/identity';
import { CallProvider } from '@/components/features/calling/CallProvider';
import { headers } from 'next/headers';
import type {DashboardAccountSummary} from '@/lib/entry-test/sidebar-summary';
import {entryPortalAccess} from '@/lib/entry-test/access.server';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const pathname = (await headers()).get('x-invoke-path') || '';
  if (!user) {
    if (pathname.startsWith('/library') || pathname.startsWith('/past-papers')) {
      return <PublicResourceShell>{children}</PublicResourceShell>;
    }
    redirect('/login');
  }

  // A school/college member (owner, admin, teacher, staff) landing on a generic consumer
  // route — a direct URL, an old bookmark, the browser back button — used to see the
  // "Teacher Portal" trim built for an individual consumer-app teacher, a confusing mismatch
  // for their real institution role. /school-admin and /college-admin live in their own route
  // groups outside (dashboard), so this never fires for the portal itself — only for exactly
  // the stray-URL case it's meant to catch. Same shared resolver the login/callback flows use
  // (§1's fix), so "which portal wins" logic lives in exactly one place.
  const membershipRedirect = await resolveMembershipRedirect(supabase, user.id, pathname);
  if (membershipRedirect.institutionType) {
    redirect(membershipRedirect.destination);
  }

  const { data: directProfile } = await supabase
    .from('profiles')
    .select('role, board, grade_level, is_profile_complete, ai_onboarding_complete, science_group, optional_subject_ids, full_name, education_level, subscription_tier, xp')
    .eq('id', user.id)
    .single();
  const profile=directProfile??await getMyProfile(supabase,user.id);

  // The switch uses the same private server eligibility as the entry page and API,
  // so an institution staff member with a stale global student role never sees it.
  const entryPortalEnabled=await entryPortalAccess(user.id)==='eligible';
  const accountSummary:DashboardAccountSummary|undefined=profile||entryPortalEnabled?{id:user.id,fullName:profile?.full_name||(entryPortalEnabled?'Student':'Account'),role:entryPortalEnabled?'student':profile!.role,educationLevel:profile?.education_level==='university'?'university':profile?.education_level==='college'?'college':'school',isProfileComplete:entryPortalEnabled||profile?.is_profile_complete===true,subscriptionTier:profile?.subscription_tier??undefined,xp:profile?.xp??undefined,gradeLevel:profile?.grade_level??undefined}:undefined;

  let personalizationSubjects: { id: string; name: string; isOptional: boolean }[] = [];
  const shouldShowPersonalization =
    profile?.role === 'student' &&
    profile.ai_onboarding_complete === false &&
    profile.is_profile_complete === true &&
    profile.board !== null &&
    profile.grade_level !== null;
  const personalizationGradeLevel = shouldShowPersonalization ? profile.grade_level : null;

  if (shouldShowPersonalization) {
    const { data } = await supabase
      .from('subjects')
      .select('id, name, slug, stream, is_optional')
      .eq('is_active', true)
      .contains('boards', [profile.board])
      .contains('grade_levels', [profile.grade_level])
      .order('name');

    personalizationSubjects = (data ?? [])
      .filter((subject) => {
        if (!subject.is_optional || !profile.science_group) return true;
        if ((profile.optional_subject_ids || []).includes(subject.id)) return true;
        const identity = `${subject.name} ${subject.slug} ${subject.stream || ''}`.toLowerCase();
        return profile.science_group === 'biology'
          ? identity.includes('biology') || identity.includes('pre-medical')
          : identity.includes('computer');
      })
      .map((subject) => ({
        id: subject.id,
        name: subject.name,
        isOptional: profile.science_group ? false : subject.is_optional,
      }));
  }

  const branding = await resolveInstitutionBranding(supabase, user.id);
  // Only resolved when the stray-URL redirect above didn't already fire (i.e. this is a genuine
  // /school, /college, or plain consumer page) — school/college membership, if any, for the
  // voice-calling feature. Null for a plain consumer account, which CallProvider treats as
  // "render nothing".
  const callIdentity = await getCallIdentity(supabase, user.id);

  return (
    <CallProvider identity={callIdentity}>
      <DashboardShell branding={branding} entryPortalEnabled={entryPortalEnabled} accountSummary={accountSummary} authenticatedOwner={user.id}>{children}</DashboardShell>
      {shouldShowPersonalization && personalizationGradeLevel && (
        <PersonalizationModal
          gradeLevel={personalizationGradeLevel}
          subjects={personalizationSubjects}
        />
      )}
    </CallProvider>
  );
}
