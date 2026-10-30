import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/features/institution-admin/AdminShell';
import { buildCollegeAdminNav, buildLegacyCollegeAdminNav } from '@/components/features/institution-admin/nav';
import { createClient } from '@/lib/supabase/server';
import { getCollegeAdminContext } from '@/lib/college/access';
import { requireCollegeContext } from '@/lib/college-erp/access';
import { getCallIdentity } from '@/lib/calling/identity';
import { CallProvider } from '@/components/features/calling/CallProvider';

export default async function CollegeAdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const callIdentity = await getCallIdentity(supabase, user.id);

  // Every new ERP feature reads college_* tenant tables through college_memberships.
  const { context: newContext } = await requireCollegeContext('dashboard.read');
  if (newContext) {
    return (
      <CallProvider identity={callIdentity}>
        <AdminShell
          institution="college"
          organizationName={newContext.organization.name}
          organizationLogoUrl={newContext.organization.logo_url}
          roleLabel={newContext.membership.designation || newContext.membership.member_role.replace('_', ' ')}
          campusName={newContext.campus?.name}
          navGroups={buildCollegeAdminNav({
            permissions: newContext.permissions,
            enabledModules: newContext.enabledModules,
          })}
          memberPortalHref="/college/dashboard"
        >
          {children}
        </AdminShell>
      </CallProvider>
    );
  }

  // Compatibility path for colleges provisioned under the pre-ERP `college_admins`
  // schema. Same shell, legacy navigation; their pages still use src/lib/college.
  const legacyContext = await getCollegeAdminContext(supabase, user.id);
  if (!legacyContext) redirect('/dashboard');

  return (
    <CallProvider identity={callIdentity}>
      <AdminShell
        institution="college"
        organizationName={legacyContext.college.name}
        organizationLogoUrl={legacyContext.college.logo_url}
        roleLabel="Administrator"
        navGroups={buildLegacyCollegeAdminNav()}
        memberPortalHref="/college/dashboard"
      >
        {children}
      </AdminShell>
    </CallProvider>
  );
}
