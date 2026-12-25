import { currentPunjabChapterIds } from '@/lib/curriculum/current-edition-server';
import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { visiblePracticeChapters } from '@/lib/curriculum/chapter-edition';
import { FullTestSetup } from '@/components/features/quiz/FullTestEngine';
import { EmptyState } from '@/components/ui/EmptyState';
import { OnlineOnlyGate } from '@/components/features/offline/OnlineOnlyGate';
import { ClipboardList } from 'lucide-react';
export const metadata: Metadata = { title: 'Full Test' };

export default async function FullTestPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase.from('profiles').select('subscription_tier, board, grade_level').eq('id', user!.id).single();
  let subjectsQuery = supabase.from('subjects').select('id, name, color, boards, grade_levels, is_active').eq('is_active', true).order('name');
  if (profile?.board) subjectsQuery = subjectsQuery.contains('boards', [profile.board]);
  if (profile?.grade_level) subjectsQuery = subjectsQuery.contains('grade_levels', [profile.grade_level]);
  const { data: subjects } = await subjectsQuery;
  const schoolScope = /^GRADE_(9|10|11|12)$/.test(profile?.grade_level || '') && profile?.board;
  const subjectIds = (subjects || []).map(s => s.id);
  const { data: chapters } = schoolScope && subjectIds.length ? await supabase.from('chapters')
    .select('id,name,subject_id,slug,boards,grade_levels,is_active').eq('is_active', true)
    .in('subject_id', subjectIds).order('order_index').order('id') : { data: [] };
  const currentIds=schoolScope?await currentPunjabChapterIds(profile?.board||'',profile?.grade_level||''):null;
  const currentChapters = schoolScope ? visiblePracticeChapters(chapters || [], subjects || [], profile?.board || '', profile?.grade_level || '',currentIds) : [];
  const chaptersBySubject: Record<string, {id: string; name: string}[]> = {};
  for (const chapter of currentChapters) (chaptersBySubject[chapter.subject_id] ??= []).push({ id: chapter.id, name: chapter.name });
  const availableSubjects=schoolScope?(subjects||[]).filter(s=>chaptersBySubject[s.id]?.length):subjects||[];
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div><h1 className="text-2xl font-bold">Full Test 📋</h1><p className="text-muted-foreground">Choose a practice preset or custom counts with MCQs, short questions, and long questions from the question bank.</p></div>
      {availableSubjects.length > 0 ? (
        <OnlineOnlyGate feature="Full Test" description="Generating and taking a live test needs a connection.">
          <FullTestSetup subjects={availableSubjects} chaptersBySubject={chaptersBySubject} defaultBoard={profile?.board || 'FBISE'} defaultGrade={profile?.grade_level || 'GRADE_10'} userTier={(profile?.subscription_tier as any) || 'FREE'} />
        </OnlineOnlyGate>
      ) : (
        <EmptyState
          icon={ClipboardList}
          title="No subjects found for your class"
          description="Complete your board and class profile, or ask an admin to add subjects for your class. AI Tutor can still help by topic."
          primaryHref="/settings"
          primaryLabel="Check Profile"
          secondaryHref="/ai-tutor"
          secondaryLabel="Ask AI Tutor"
        />
      )}
    </div>
  );
}
