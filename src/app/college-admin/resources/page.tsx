import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { getCollegeAdminContext } from '@/lib/college/access';
import { getCollegeResources } from '@/lib/college/queries';
import { ResourceList } from '@/components/college/resources/ResourceList';
import { requireCollegeContext } from '@/lib/college-erp/access';

export const metadata = { title: 'Resources | College Admin | ilm AI' };

export default async function CollegeAdminResourcesPage() {
  const { context: newContext } = await requireCollegeContext('dashboard.read');
  if (newContext) redirect('/college-admin');

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const context = await getCollegeAdminContext(supabase, user.id);
  if (!context) return null;

  const admin = await createAdminClient();
  const resources = await getCollegeResources(admin, context.college.id);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Resources"
        description="Study material published to the legacy college portal."
      />
      <ResourceList collegeId={context.college.id} initialResources={resources} />
    </div>
  );
}
