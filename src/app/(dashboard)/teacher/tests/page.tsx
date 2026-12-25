import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { TeacherTestStudio } from '@/components/features/teacher/TeacherTestStudio';
import { Button } from '@/components/ui/button';
import { smartSyllabusEnabled } from '@/lib/syllabus/policy';
import { selectableSyllabusBooks } from '@/lib/syllabus/server';
import { isTeacherAuthorized } from '@/lib/teacher/authorization';

export const metadata: Metadata = { title: 'Teacher Test Studio' };

export default async function TeacherTestsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role, subscription_tier, full_name, avatar_url').eq('id', user.id).maybeSingle();
  if (!profile || !(await isTeacherAuthorized(supabase,user.id))) redirect('/dashboard');

  const planTier = ['PRO', 'ELITE'].includes(String((profile as any).subscription_tier)) ? ((profile as any).subscription_tier as 'PRO' | 'ELITE') : 'FREE';
  const [{ data: subjects }, { data: chapters }] = await Promise.all([
    supabase.from('subjects').select('id, name, grade_levels, content_profile').eq('is_active', true).order('name'),
    supabase.from('chapters').select('id, subject_id, name, order_index, grade_levels').eq('is_active', true).order('order_index'),
  ]);

  const smartBooks = smartSyllabusEnabled() ? await selectableSyllabusBooks() : undefined;
  const legacyAllowed=await legacyQuestionAccessAllowed();
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="print:hidden flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold text-amber-400">Teacher tools</p><h1 className="text-2xl font-bold sm:text-3xl">Test Paper Studio</h1><p className="text-muted-foreground mt-1 max-w-3xl text-sm">Build a fresh paper from chapter material, brand it, and print/save it as a PDF.</p></div>
        <Button asChild variant="outline"><Link href="/teacher/tests/share">Share a generated test</Link></Button>
      </div>
      <TeacherTestStudio smartBooks={smartBooks} legacyAllowed={legacyAllowed} subjects={(subjects as any) || []} chapters={chapters || []} planTier={planTier} initialInstitutionName={(profile as any).full_name || undefined} initialLogoUrl={(profile as any).avatar_url || undefined} />
    </div>
  );
}
