import { bankNumericalRows, emptyNumericalEvidence, isStoredNumerical, withoutNumericalCopies, type NumericalEvidence } from './numerical-classification';
import { loadNumericalEvidence } from './numerical-evidence';
import 'server-only';
import { createServiceClient } from '@/lib/supabase/service';
import { readAll } from '@/lib/syllabus/server';
import { readStudentChapterScope, StudentChapterScopeError } from './student-chapter-scope';
import { normalizeMcq, normalizeSubjective, type BankMcq, type BankSubjectiveQuestion } from './chapter-question-bank';
import { pickDistinctQuestionGroups } from './paper-selection';

export type FullTestCounts = { mcq: number; short: number; long: number; numerical?:number };
type SourcePools = { mcq: BankMcq[]; short: BankSubjectiveQuestion[]; long: BankSubjectiveQuestion[]; numerical:BankSubjectiveQuestion[] };
type PaperRow = { type: string; [key: string]: unknown };
type BankRow = { questions?: unknown[]; short_questions?: unknown[]; long_questions?: unknown[];extended_questions?:unknown };
export const schoolGrade = (grade: string | null | undefined) => /^GRADE_(9|10|11|12)$/.test(grade || '');

export function validateFullTestCounts(raw: Record<string, unknown>): FullTestCounts {
  const counts = { mcq: raw.mcqCount, short: raw.shortCount, long: raw.longCount, ...(raw.numericalCount===undefined?{}:{numerical:raw.numericalCount}) };
  if (Object.values(counts).some(n => typeof n !== 'number' || !Number.isSafeInteger(n) || n < 0 || n > 30) || Object.values(counts).every(n => n === 0))
    throw new StudentChapterScopeError('Select valid whole question counts (0–30), including at least one question.', 400);
  return counts as FullTestCounts;
}

function written(row: unknown, defaultMarks: number) {
  const parsed = normalizeSubjective(row, defaultMarks);
  return parsed && parsed.modelAnswer && Number.isFinite(parsed.marks) && parsed.marks > 0 && parsed.marks <= 100 ? parsed : null;
}

export function selectSourceFullTest(rows: PaperRow[], banks: BankRow[], counts: FullTestCounts,evidence:NumericalEvidence=emptyNumericalEvidence()) {
  const pools: SourcePools = { mcq: [], short: [], long: [],numerical:[] };
  function add(type: string, row: unknown) {
    if (type === 'MCQ') { const q = normalizeMcq(row); if (q) pools.mcq.push(q); }
    if(type==='SHORT'){const numerical=isStoredNumerical(row,evidence),q=written(row,numerical?5:2);if(q)(numerical?pools.numerical:pools.short).push(q);}
    if(type==='LONG'||type==='NUMERICAL'){const q=written(row,5);if(q)(type==='NUMERICAL'||isStoredNumerical(row,evidence)?pools.numerical:pools.long).push(q);}
  }
  for (const row of rows) add(row.type, row);
  for (const bank of banks) {
    for (const row of (Array.isArray(bank.questions) ? bank.questions : [])) add('MCQ', row);
    for (const row of (Array.isArray(bank.short_questions) ? bank.short_questions : [])) add('SHORT', row);
    for (const row of (Array.isArray(bank.long_questions) ? bank.long_questions : [])) add('LONG', row);
    for(const row of bankNumericalRows(bank))add('NUMERICAL',row);
  }
  pools.long=withoutNumericalCopies(pools.long,pools.numerical);
  pools.short=withoutNumericalCopies(pools.short,pools.numerical);
  const requested={...counts,numerical:counts.numerical??0};
  const selected = pickDistinctQuestionGroups(pools, requested, 'MIXED');
  const shortages = (Object.keys(requested) as Array<keyof typeof requested>).filter(type => selected[type].length < requested[type]);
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
    .select('id,type,question_type,text,options,correct_answer,explanation,marks,difficulty,metadata')
    .eq('subject_id', subjectId).in('chapter_id', ids).eq('is_verified', true)
    .is('metadata->>duplicate_of', null).in('type', ['MCQ', 'SHORT', 'LONG']).order('id'));
  let result=selectSourceFullTest(rows,[],counts,await loadNumericalEvidence(db,rows));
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
      banks.push(...await readAll<BankRow>(() => db.from('resource_mcq_sets').select('id,questions,short_questions,long_questions,extended_questions')
        .eq('resource_kind', 'library').eq('status', 'ready').in('resource_id', resourceIds).order('id')));
    }
    const cacheRows=banks.flatMap(bank=>[...(bank.short_questions||[]),...(bank.long_questions||[]),...bankNumericalRows(bank)]);
    result=selectSourceFullTest(rows,banks,counts,await loadNumericalEvidence(db,rows,cacheRows));
  }
  if (result.shortages.length) {
    const details = result.shortages.map(type => `${type} (${result.selected[type].length}/${counts[type]??0})`).join(', ');
    throw new StudentChapterScopeError(`Not enough verified source questions for this selection: ${details}. Choose more chapters or reduce the counts.`, 409);
  }
  const {mcq:mcqs,short:shortQs,long,numerical}=result.selected;
  const longQs=[...long,...numerical.map(q=>({...q,chapterQuestionType:'numerical' as const}))];
  return {
    title: `${scope.subject.name} — ${chapterId ? chapters[0]!.name : 'Full Book'} — Class ${scope.gradeLevel.replace('GRADE_', '')}`,
    totalMarks: mcqs.length + [...shortQs, ...longQs].reduce((sum, q) => sum + q.marks, 0),
    timeAllowed: Math.max(15, mcqs.length + 5 * shortQs.length + 12 * longQs.length),
    mcqs, shortQs, longQs,
    source: 'verified-question-bank' as const,
  };
}
