import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { readAll } from '@/lib/syllabus/server';
import { readStudentChapterScope, StudentChapterScopeError } from './student-chapter-scope';
import { normalizeMcq, normalizeSubjective, type BankMcq, type BankSubjectiveQuestion } from './chapter-question-bank';
import { pickDistinctQuestionGroups } from './paper-selection';

export type FullTestCounts = { mcq: number; short: number; long: number };
type SourcePools = { mcq: BankMcq[]; short: BankSubjectiveQuestion[]; long: BankSubjectiveQuestion[] };
type PaperRow = { type: string; [key: string]: unknown };
type BankRow = { questions?: unknown[]; short_questions?: unknown[]; long_questions?: unknown[] };
export const schoolGrade = (grade: string | null | undefined) => /^GRADE_(9|10|11|12)$/.test(grade || '');

export function validateFullTestCounts(raw: Record<string, unknown>): FullTestCounts {
  const counts = { mcq: raw.mcqCount, short: raw.shortCount, long: raw.longCount };
  if (Object.values(counts).some(n => typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > 30) || Object.values(counts).every(n => n === 0))
    throw new StudentChapterScopeError('Select valid whole question counts (0–30), including at least one question.', 400);
  return counts as FullTestCounts;
}

function written(row: unknown, defaultMarks: number) {
  const parsed = normalizeSubjective(row, defaultMarks);
  return parsed && parsed.modelAnswer && Number.isFinite(parsed.marks) && parsed.marks > 0 && parsed.marks <= 100 ? parsed : null;
}

export function selectSourceFullTest(rows: PaperRow[], banks: BankRow[], counts: FullTestCounts) {
  const pools: SourcePools = { mcq: [], short: [], long: [] };
  function add(type: string, row: unknown) {
    if (type === 'MCQ') { const q = normalizeMcq(row); if (q) pools.mcq.push(q); }
    if (type === 'SHORT') { const q = written(row, 2); if (q) pools.short.push(q); }
    if (type === 'LONG') { const q = written(row, 5); if (q) pools.long.push(q); }
  }
  for (const row of rows) add(row.type, row);
  for (const bank of banks) {
    for (const row of (Array.isArray(bank.questions) ? bank.questions : [])) add('MCQ', row);
    for (const row of (Array.isArray(bank.short_questions) ? bank.short_questions : [])) add('SHORT', row);
    for (const row of (Array.isArray(bank.long_questions) ? bank.long_questions : [])) add('LONG', row);
  }
  const selected = pickDistinctQuestionGroups(pools, counts, 'MIXED');
  const shortages = (Object.keys(counts) as Array<keyof FullTestCounts>).filter(type => selected[type].length < counts[type]);
  return { selected, shortages };
}

/** A school paper is an actual test of the saved, verified catalogue for the requested
 * current subject/chapter scope. We never ask an AI to invent missing questions.
 * An official paper pattern is intentionally not claimed by this count-based practice test.
 */
export async function generateSourceFullTest(subjectId: string, chapterId: string | null, profile: { board?: string | null; grade_level?: string | null } | null, counts: FullTestCounts) {
  const scope = await readStudentChapterScope(subjectId, profile);
  const chapters = chapterId ? scope.chapters.filter(c => c.id === chapterId) : scope.chapters;
  if (!chapters.length) throw new StudentChapterScopeError('Choose a current chapter for this class and board.', 409);
  const ids = chapters.map(c => c.id), db = createServiceClient() as any;
  const rows = await readAll<PaperRow>(() => db.from('questions')
    .select('id,type,text,options,correct_answer,explanation,marks,difficulty')
    .eq('subject_id', subjectId).in('chapter_id', ids).eq('is_verified', true)
    .is('metadata->>duplicate_of', null).in('type', ['MCQ', 'SHORT', 'LONG']).order('id'));
  let result = selectSourceFullTest(rows, [], counts);
  if (result.shortages.length) {
    // Same scoped, ready resource banks used by learner chapter practice. Never
    // import a foreign chapter, board, grade, or unfinished resource into this paper.
    const resources = await readAll<{ id: string }>(() => db.from('library_resources').select('id')
      .eq('subject_id', subjectId).in('chapter_id', ids)
      .or(`grade_level.eq.${scope.gradeLevel},grade_level.is.null`)
      .or(`board.eq.${scope.board},board.is.null`).order('id'));
    const banks: BankRow[] = [];
    for (let i = 0; i < resources.length; i += 80) {
      const resourceIds = resources.slice(i, i + 80).map(r => r.id);
      banks.push(...await readAll<BankRow>(() => db.from('resource_mcq_sets').select('id,questions,short_questions,long_questions')
        .eq('resource_kind', 'library').eq('status', 'ready').in('resource_id', resourceIds).order('id')));
    }
    result = selectSourceFullTest(rows, banks, counts);
  }
  if (result.shortages.length) {
    const details = result.shortages.map(type => `${type} (${result.selected[type].length}/${counts[type]})`).join(', ');
    throw new StudentChapterScopeError(`Not enough verified source questions for this selection: ${details}. Choose more chapters or reduce the counts.`, 409);
  }
  const { mcq: mcqs, short: shortQs, long: longQs } = result.selected;
  return {
    title: `${scope.subject.name} — ${chapterId ? chapters[0]!.name : 'Full Book'} — Class ${scope.gradeLevel.replace('GRADE_', '')}`,
    totalMarks: mcqs.length + [...shortQs, ...longQs].reduce((sum, q) => sum + q.marks, 0),
    timeAllowed: Math.max(15, mcqs.length + 5 * shortQs.length + 12 * longQs.length),
    mcqs, shortQs, longQs,
    source: 'verified-question-bank' as const,
  };
}
