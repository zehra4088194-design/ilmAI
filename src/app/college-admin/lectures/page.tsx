import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { createClient } from '@/lib/supabase/server';
import { getCollegeAdminContext } from '@/lib/college/access';
import { getCollegeLectures } from '@/lib/college/queries';
import { LectureList } from '@/components/college/lectures/LectureList';
import { requireCollegeContext } from '@/lib/college-erp/access';

export const metadata = { title: 'Lectures | College Admin | ilm AI' };

export default async function CollegeAdminLecturesPage() {
  const { context: newContext } = await requireCollegeContext('dashboard.read');
  if (newContext) redirect('/college-admin');

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const context = await getCollegeAdminContext(supabase, user.id);
  if (!context) return null;

  const lectures = await getCollegeLectures(supabase, context.college.id);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Lectures"
        description="Recorded lectures published to the legacy college portal."
      />
      <LectureList collegeId={context.college.id} initialLectures={lectures} />
    </div>
  );
}
