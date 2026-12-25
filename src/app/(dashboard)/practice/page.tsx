import { currentPunjabChapterIds } from '@/lib/curriculum/current-edition-server';
import { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { visiblePracticeChapters } from '@/lib/curriculum/chapter-edition';
import { AiPracticeHub } from '@/components/features/quiz/AiPracticeHub';
import type { Board, GradeLevel } from '@/types';

export const metadata: Metadata = { title: 'Adaptive Practice' };

type SourceFile = {
  id: string;
  title: string;
  chapter_id: string | null;
  subject_id: string | null;
  board: string | null;
  grade_level: string | null;
};

export default async function PracticePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let grade: GradeLevel = 'GRADE_10';
  let board: Board = 'FBISE';
  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('board, grade_level')
      .eq('id', user.id)
      .single();
    grade = (profile?.grade_level as GradeLevel | null) || 'GRADE_10';
    board = (profile?.board as Board | null) || 'FBISE';
  }

  const subjectsQuery = supabase
    .from('subjects')
    .select('*')
    .eq('is_active', true)
    .contains('boards', [board])
    .contains('grade_levels', [grade])
    .order('name');

  const { data: subjects } = await subjectsQuery;
  const visibleSubjectIds = new Set((subjects || []).map((subject) => subject.id));

  const { data: allChapters } = visibleSubjectIds.size ? await supabase
    .from('chapters')
    .select('id, subject_id, name, slug, order_index, boards, grade_levels, is_active')
    .eq('is_active', true)
    .in('subject_id', [...visibleSubjectIds])
    .order('order_index', { ascending: true }) : { data: [] };

  const chaptersBySubject: Record<string, { id: string; name: string }[]> = {};
  const currentIds=await currentPunjabChapterIds(board,grade);
  const practiceChapters = visiblePracticeChapters(allChapters || [], subjects || [], board, grade,currentIds);
  const chapterIds = new Set(practiceChapters.map(c => c.id));
  practiceChapters.forEach(c => {
    if (!chaptersBySubject[c.subject_id]) chaptersBySubject[c.subject_id] = [];
    chaptersBySubject[c.subject_id]!.push({ id: c.id, name: c.name });
  });

  let sourceFiles: SourceFile[] = [];
  if (visibleSubjectIds.size > 0) {
    try {
      const { data } = await createServiceClient()
        .from('library_resources')
        .select('id, title, chapter_id, subject_id, board, grade_level')
        .eq('resource_type', 'notes')
        .in('subject_id', Array.from(visibleSubjectIds))
        .not('chapter_id', 'is', null)
        .order('title');
      sourceFiles = (data || []) as SourceFile[];
    } catch {
      sourceFiles = [];
    }
  }

  const resourcesByChapter: Record<string, { id: string; title: string }[]> = {};
  sourceFiles.forEach((resource) => {
    if (!resource.chapter_id || !chapterIds.has(resource.chapter_id) || !resource.subject_id || !visibleSubjectIds.has(resource.subject_id)) return;
    if (resource.board && resource.board !== board) return;
    if (resource.grade_level && resource.grade_level !== grade) return;
    if (!resourcesByChapter[resource.chapter_id]) resourcesByChapter[resource.chapter_id] = [];
    resourcesByChapter[resource.chapter_id]!.push({ id: resource.id, title: resource.title });
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Adaptive Practice</h1>
        <p className="text-muted-foreground">Choose a chapter and question type. Every attempt is rebuilt in a fresh random order from all of its uploaded source text.</p>
      </div>
      <AiPracticeHub subjects={((subjects as any[]) || []).filter(s=>chaptersBySubject[s.id]?.length)} chaptersBySubject={chaptersBySubject} resourcesByChapter={resourcesByChapter} />
    </div>
  );
}
