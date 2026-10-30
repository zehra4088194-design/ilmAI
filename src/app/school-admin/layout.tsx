import { redirect } from 'next/navigation';
import { AdminShell } from '@/components/features/institution-admin/AdminShell';
import { buildSchoolAdminNav } from '@/components/features/institution-admin/nav';
import { getSchoolContexts, requireSchoolContext, schoolAdminHomeForRole } from '@/lib/school-erp/access';
import { switchSchoolOrganization } from '@/lib/school-erp/context-actions';
import { getCallIdentity } from '@/lib/calling/identity';
import { CallProvider } from '@/components/features/calling/CallProvider';

export default async function SchoolAdminLayout({ children }: { children: React.ReactNode }) {
  const { user, supabase, context } = await requireSchoolContext('dashboard.read');
  if (!user) redirect('/login?redirect=%2Fschool-admin');
  if (!context) redirect('/dashboard');
  if (context.membership.member_role === 'student' || context.membership.member_role === 'parent') {
    redirect(schoolAdminHomeForRole(context.membership.member_role));
  }
  const organizations = (await getSchoolContexts(supabase, user.id))
    .filter((item) => !['student', 'parent'].includes(item.membership.member_role))
    .map((item) => ({
      id: item.organization.id,
      name: item.organization.name,
      role: item.membership.member_role,
    }));

  const callIdentity = await getCallIdentity(supabase, user.id);
  const navGroups = buildSchoolAdminNav({
    permissions: context.permissions,
    enabledModules: context.enabledModules,
  });

  return (
    <CallProvider identity={callIdentity}>
      <AdminShell
        institution="school"
        organizationName={context.organization.name}
        organizationLogoUrl={context.organization.logo_url}
        roleLabel={context.membership.designation || context.membership.member_role.replace('_', ' ')}
        campusName={context.campus?.name}
        navGroups={navGroups}
        organizations={organizations}
        organizationId={context.organization.id}
        switchAction={switchSchoolOrganization}
        memberPortalHref="/school"
      >
        {children}
      </AdminShell>
    </CallProvider>
  );
}
