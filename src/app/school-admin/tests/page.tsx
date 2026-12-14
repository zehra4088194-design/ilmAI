import { syllabusDb,readAll } from '@/lib/syllabus/server';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminPageHeader } from '@/components/features/institution-admin/AdminPageHeader';
import { TeacherTestStudio } from '@/components/features/teacher/TeacherTestStudio';
import { requireSchoolContext } from '@/lib/school-erp/access';

export const metadata: Metadata = { title: 'Test Studio' };

export default async function SchoolAdminTestsPage() {
  const { supabase, user, context } = await requireSchoolContext('exams.manage', 'tests');
  if (!user) redirect('/login?redirect=%2Fschool-admin%2Ftests');
  if (!context) redirect('/school-admin');

  const { data: profile } = await supabase
    .from('profiles')
    .select('subscription_tier')
    .eq('id', user.id)
    .maybeSingle();
  const planTier = ['PRO', 'ELITE'].includes(String((profile as any)?.subscription_tier))
    ? ((profile as any).subscription_tier as 'PRO' | 'ELITE')
    : 'FREE';

  const [{ data: subjects }, { data: chapters }] = await Promise.all([
    supabase.from('subjects').select('id, name, grade_levels, content_profile').eq('is_active', true).order('name'),
    supabase
      .from('chapters')
      .select('id, subject_id, name, order_index, grade_levels')
      .eq('is_active', true)
      .order('order_index'),
  ]);

  const smartBooks=await readAll<{id:string;subject_id:string;grade_level:string;board:string;title:string}>(()=>syllabusDb().from('smart_syllabus_books').select('id,subject_id,grade_level,board,title').order('id'));
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Test Studio"
        description="Build an editable test paper from approved Smart Syllabus chapters, then preview and export."
      />
      <TeacherTestStudio
        smartBooks={smartBooks}
        subjects={(subjects as any) || []}
        chapters={(chapters as any) || []}
        planTier={planTier}
        initialInstitutionName={context.organization.name}
        initialLogoUrl={context.organization.logo_url || undefined}
      />
    </div>
  );
}
