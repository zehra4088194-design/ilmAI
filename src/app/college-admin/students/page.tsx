import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { createClient } from '@/lib/supabase/server';
import { getCollegeAdminContext } from '@/lib/college/access';
import { getApprovedStudents } from '@/lib/college/queries';
import { StudentRosterTable } from '@/components/college/students/StudentRosterTable';
import { requireCollegeContext } from '@/lib/college-erp/access';

export const metadata = { title: 'Students | College Admin | ilm AI' };

export default async function CollegeAdminStudentsPage() {
  const { context: newContext } = await requireCollegeContext('people.read');
  if (newContext) redirect('/college-admin/people');

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const context = await getCollegeAdminContext(supabase, user.id);
  if (!context) return null;

  const students = await getApprovedStudents(supabase, context.college.id);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Students"
        description="Approved students enrolled through the legacy college portal."
      />
      <StudentRosterTable students={students} />
    </div>
  );
}
