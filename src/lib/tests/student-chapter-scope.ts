import { currentPunjabChapterIds } from '@/lib/curriculum/current-edition-server';
import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { visiblePracticeChapters } from '@/lib/curriculum/chapter-edition';

export class StudentChapterScopeError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

/** Validate current-edition chapter selection from the real learner profile, not the request body.
 * Explicit Library resource tests have their own route and remain accessible in either edition.
 */
export async function readStudentChapterScope(
  subjectId: string, profile: { board?: string | null; grade_level?: string | null } | null,
) {
  const board = profile?.board, grade = profile?.grade_level;
  if (!board || !grade) throw new StudentChapterScopeError('Select your class and board in Profile Settings first.', 400);
  const db = createServiceClient();
  const [{ data: subject, error: subjectError }, { data: chapters, error: chapterError }] = await Promise.all([
    db.from('subjects').select('id,name,boards,grade_levels,is_active').eq('id', subjectId).eq('is_active', true).maybeSingle(),
    db.from('chapters').select('id,name,subject_id,slug,boards,grade_levels,is_active').eq('subject_id', subjectId).eq('is_active', true).order('id'),
  ]);
  if (subjectError || chapterError) throw new StudentChapterScopeError('Unable to verify the selected chapter. Please try again.', 503);
  const currentIds=await currentPunjabChapterIds(board,grade);
  const visible = subject ? visiblePracticeChapters(chapters || [], [subject], board, grade,currentIds) : [];
  if (!subject || !visible.length) throw new StudentChapterScopeError('No chapters are available for this subject in your current class and board.', 409);
  return { gradeLevel: grade, board, subject, chapters: visible };
}

export async function validateStudentChapterScope(subjectId: string, chapterId: string, profile: { board?: string | null; grade_level?: string | null } | null) {
  const { gradeLevel, board, chapters } = await readStudentChapterScope(subjectId, profile);
  if (!chapters.some(c => c.id === chapterId)) throw new StudentChapterScopeError('The selected chapter is not available in your current class, board or edition. Return to Practice and choose a current chapter.', 409);
  return { gradeLevel, board };
}
