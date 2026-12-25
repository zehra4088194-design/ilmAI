/**
 * A chapter with no board tags inherits its already-scoped subject board.
 * Explicit chapter tags must match the selected board. Grade tags are
 * mandatory: empty or different grades must never enter a learner's test.
 */
export function diagnosticChapterVisible(
  chapter: { id: string; subject_id: string; boards?: string[] | null; grade_levels?: string[] | null; is_active?: boolean },
  subjectIds: Set<string>,
  board: string,
  grade: string,
): boolean {
  const boards = chapter.boards || [];
  return chapter.is_active !== false && subjectIds.has(chapter.subject_id) &&
    Boolean(chapter.grade_levels?.includes(grade)) &&
    (boards.length === 0 || boards.includes(board));
}
