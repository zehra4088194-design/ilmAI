/** Keep the historical catalogue intact; when assembling a current Grade 9, 10 or 12 scope,
 * prefer the explicit 2026–27 PECTAA chapter edition for each subject independently.
 * Callers must scope rows by board, grade and active status before applying this rule.
 */
const CURRENT_CHAPTER_PREFIXES: Readonly<Record<string, string>> = {
  GRADE_9: 'g9-pectaa-2026-27-',
  GRADE_10: 'g10-pectaa-2026-',
  GRADE_12: 'g12-pectaa-2026-27-',
};

export function preferCurrentChapterEdition<T extends { subject_id: string; slug?: string | null }>(
  chapters: T[], grade: string,
): T[] {
  const prefix = CURRENT_CHAPTER_PREFIXES[grade];
  if (!prefix) return chapters;
  const isCurrent = (chapter: T) => chapter.slug?.startsWith(prefix) === true;
  const currentSubjects = new Set(chapters.filter(isCurrent).map(c => c.subject_id));
  return chapters.filter(c => !currentSubjects.has(c.subject_id) || isCurrent(c));
}

type Subject = { id: string; boards?: string[] | null; grade_levels?: string[] | null; is_active?: boolean };
type Chapter = { subject_id: string; slug?: string | null; boards?: string[] | null; grade_levels?: string[] | null; is_active?: boolean };

/** Same board/grade inheritance used by the learner's Adaptive Practice list and API. */
export function visiblePracticeChapters<T extends Chapter>(chapters: T[], subjects: Subject[], board: string, grade: string, currentIds?:Set<string>|null): T[] {
  const visible = new Map(subjects.filter(s => s.is_active !== false && s.boards?.includes(board) && s.grade_levels?.includes(grade)).map(s => [s.id, s]));
  const scoped=chapters.filter(c => {
    const subject = visible.get(c.subject_id);
    if (!subject || c.is_active === false) return false;
    return (currentIds?currentIds.has((c as T&{id:string}).id):(!c.boards?.length || c.boards.includes(board))) &&
      (c.grade_levels?.length ? c.grade_levels.includes(grade) : (subject.grade_levels?.length || 0) <= 1);
  });
  return currentIds?scoped:preferCurrentChapterEdition(scoped,grade);
}
