import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { smartSyllabusEnabled, selectSyllabusQuestions, SyllabusShortageError } from '@/lib/syllabus/policy';
import { syllabusDb,readAll,syllabusPool,syllabusChapterPool } from '@/lib/syllabus/server';
import { nanoid } from 'nanoid';
import { getCorrectOptionIndex } from '@/lib/diagnostic/questions';
import { createServiceClient } from '@/lib/supabase/service';
import {
  buildResourceSourceTest,
  filterSavedSourceMcqs,
  sanitizeSourceQuestionText,
} from '@/lib/resources/source-fallback';
import { fetchResourceContext, getResourceForProcessing } from '@/lib/resources/server';
import { pickDistinctQuestionGroups, type DifficultyFilter } from '@/lib/tests/paper-selection';

export type BankMcq = {
  q: string;
  opts: string[];
  correct: number;
  exp: string;
  difficulty?: string | null;
};

export type BankSubjectiveQuestion = {
  q: string;
  marks: number;
  keyPoints: string[];
  modelAnswer: string;
  guide?: string;
  difficulty?: string | null;
};

export type BankExtendedQuestion = {
  q: string;
  marks: number;
  subtype?: string;
  keyPoints: string[];
  modelAnswer: string;
  difficulty?: string | null;
};

export type ChapterQuestionPaper = {
  subject: { id: string; name: string };
  chapter: { id: string; name: string };
  gradeLevel: string;
  mcqs: BankMcq[];
  shortQuestions: BankSubjectiveQuestion[];
  longQuestions: BankSubjectiveQuestion[];
  letterQuestions: BankExtendedQuestion[];
  vocabQuestions: BankExtendedQuestion[];
  grammarQuestions: BankExtendedQuestion[];
  numericalQuestions: BankExtendedQuestion[];
  // Always empty here — populated only by the teacher/tests/generate route from hand-typed
  // input, since there's no chapter-bank category for "anything else" to pick from.
  extraQuestions: BankExtendedQuestion[];
  sourceCount: number;
  syllabusBookId?:string;
  syllabusChapterIds?:string[];
  legacyChapterIds?:string[];
};

type GenerateOptions = {
  subjectId: string;
  chapterId: string;
  gradeLevel?: string;
  board?: string;
  syllabusNodeId?: string;
  syllabusBookId?:string;
  syllabusChapterIds?:string[];
  mcqCount: number;
  shortCount: number;
  longCount: number;
  letterCount?: number;
  vocabCount?: number;
  grammarCount?: number;
  numericalCount?: number;
  difficulty?: DifficultyFilter;
};

export function normalizeMcq(value: any): BankMcq | null {
  const q = String(value?.q || value?.text || value?.question || '').trim();
  const rawOptions = value?.opts || value?.options;
  const opts = Array.isArray(rawOptions)
    ? rawOptions
        .map((option: any) => String(option?.text ?? option))
        .slice(0, 4)
    : [];
  const rawCorrect = value?.correct ?? value?.correctAnswer ?? value?.correct_answer;
  const correct = getCorrectOptionIndex(rawOptions, rawCorrect);
  if (correct === null) return null;
  const normalized = filterSavedSourceMcqs([
    { q, opts, correct, exp: String(value?.exp || value?.explanation || '') },
  ])[0];
  if (!normalized) return null;
  const difficulty = value?.difficulty ? String(value.difficulty).toUpperCase() : null;
  return { ...normalized, difficulty };
}

export function normalizeSubjective(value: any, defaultMarks: number): BankSubjectiveQuestion | null {
  const q = sanitizeSourceQuestionText(value?.q || value?.text || value?.question);
  if (!q) return null;
  const keyPoints = Array.isArray(value?.keyPoints)
    ? value.keyPoints.map(String).filter(Boolean)
    : Array.isArray(value?.correct_answer)
      ? value.correct_answer.map(String).filter(Boolean)
      : [];
  const modelAnswer = String(
    value?.modelAnswer || value?.model_answer || value?.answer ||
    (typeof value?.correct_answer === 'string' ? value.correct_answer : '') ||
    value?.explanation || keyPoints.join(' ')
  ).trim();
  return {
    q,
    marks: Number(value?.marks) || defaultMarks,
    keyPoints,
    modelAnswer,
    guide: value?.guide ? String(value.guide) : undefined,
    difficulty: value?.difficulty ? String(value.difficulty).toUpperCase() : null,
  };
}

function normalizeExtended(value: any, defaultMarks: number): BankExtendedQuestion | null {
  const q = sanitizeSourceQuestionText(value?.q || value?.text);
  if (!q) return null;
  const keyPoints = Array.isArray(value?.keyPoints)
    ? value.keyPoints.map(String).filter(Boolean)
    : [];
  const modelAnswer = String(value?.modelAnswer || value?.model_answer || (typeof value?.correct_answer === 'string' ? value.correct_answer : '') || keyPoints.join(' ')).trim();
  return {
    q,
    marks: Number(value?.marks) || defaultMarks,
    subtype: value?.subtype ? String(value.subtype) : undefined,
    keyPoints,
    modelAnswer,
    difficulty: value?.difficulty ? String(value.difficulty).toUpperCase() : null,
  };
}

async function sourcePaper(resourceId: string, title: string, counts: GenerateOptions) {
  const resource = await getResourceForProcessing('library', resourceId);
  if (!resource) return null;
  const context = await fetchResourceContext(resource);
  return buildResourceSourceTest(title, context, {
    mcq: Math.max(30, counts.mcqCount),
    short: Math.max(15, counts.shortCount),
    long: Math.max(8, counts.longCount),
  });
}

async function approvedChapterPaper(options:GenerateOptions):Promise<ChapterQuestionPaper>{
 const db=syllabusDb();
 const {data:subject,error:subjectError}=await db.from('subjects').select('id,name,grade_levels').eq('id',options.subjectId).single();
 if(subjectError||!subject)throw Error('Invalid subject');
 let bookId:string,grade:string,chapter:{id:string;name:string},rootIds:string[],legacyChapterIds:string[],pool:Awaited<ReturnType<typeof syllabusPool>>;
 if(options.syllabusBookId||options.syllabusChapterIds){
  if(!options.syllabusBookId||!options.syllabusChapterIds?.length||options.syllabusNodeId)throw Error('Select a subject and one or more syllabus chapters');
  const {data:book,error}=await db.from('smart_syllabus_books').select('id,subject_id,grade_level,board').eq('id',options.syllabusBookId).maybeSingle();
  if(error||!book||book.subject_id!==subject.id||book.grade_level!==options.gradeLevel||(options.board&&book.board!==options.board))throw Error('Invalid book for the selected class and subject');
  bookId=book.id;grade=book.grade_level;rootIds=[...new Set(options.syllabusChapterIds)];
  pool=await syllabusChapterPool(bookId,rootIds);
  const roots=await readAll<{id:string;title:string;chapter_id:string|null;sort_order:number}>(()=>db.from('smart_syllabus_tree').select('id,title,chapter_id,sort_order').eq('book_id',bookId).is('parent_id',null).is('retired_at',null).eq('effective_enabled',true).in('id',rootIds).order('sort_order').order('id'));
  if(roots.length!==rootIds.length)throw Error('Selected syllabus chapters changed; refresh and try again');
  chapter={id:roots[0].id,name:roots.map(r=>r.title).join(' · ')};
  rootIds=roots.map(r=>r.id);
  legacyChapterIds=[...new Set(roots.flatMap(r=>r.chapter_id?[r.chapter_id]:[]))];
 }else{
  const {data:legacy,error}=await db.from('chapters').select('id,name,subject_id').eq('id',options.chapterId).single();
  if(error||!legacy||legacy.subject_id!==subject.id)throw Error('Invalid chapter');
  const roots=await readAll<{id:string;book_id:string}>(()=>db.from('smart_syllabus_tree').select('id,book_id').eq('chapter_id',options.chapterId).is('parent_id',null).eq('effective_enabled',true).is('retired_at',null).order('id'));
  const books=await readAll<{id:string;grade_level:string;board:string}>(()=>db.from('smart_syllabus_books').select('id,grade_level,board').eq('subject_id',options.subjectId).order('id'));
  const allowed=new Set(books.filter(b=>(!options.gradeLevel||b.grade_level===options.gradeLevel)&&(!options.board||b.board===options.board)).map(b=>b.id));
  const matching=roots.filter(r=>allowed.has(r.book_id));if(matching.length!==1)throw Error('Choose an unambiguous approved syllabus chapter in Test Studio');
  const root=matching[0];bookId=root.book_id;grade=books.find(b=>b.id===bookId)?.grade_level??'';chapter={id:legacy.id,name:legacy.name};rootIds=[root.id];legacyChapterIds=[legacy.id];
  let nodeId=root.id;if(options.syllabusNodeId){const {data:n,error:e}=await db.from('smart_syllabus_tree').select('id').eq('id',options.syllabusNodeId).eq('book_id',bookId).contains('ancestor_ids',[root.id]).eq('effective_enabled',true).maybeSingle();if(e||!n)throw Error('Invalid sub-topic');nodeId=n.id;}
  pool=await syllabusPool(bookId,nodeId);
 }
 const counts={mcq:options.mcqCount,short:options.shortCount,long:options.longCount,numerical:options.numericalCount??0};
 const {selected,shortages}=selectSyllabusQuestions(pool,counts,Math.random,options.difficulty);
 if(Object.keys(shortages).length)throw new SyllabusShortageError(shortages);
 if(!selected.length)throw Error('Select at least one available question');
 const written=(q:any)=>({q:q.question_text,marks:q.marks,keyPoints:[],modelAnswer:q.model_answer,guide:q.explanation,difficulty:q.difficulty,syllabusQuestionId:q.id});
 return {subject:{id:subject.id,name:subject.name},chapter,gradeLevel:grade,syllabusBookId:bookId,syllabusChapterIds:rootIds,legacyChapterIds,mcqs:selected.filter(q=>q.question_type==='mcq').map(q=>({q:q.question_text,opts:q.options,correct:q.correct_index!,exp:q.explanation,difficulty:q.difficulty,syllabusQuestionId:q.id})),shortQuestions:selected.filter(q=>q.question_type==='short').map(written),longQuestions:selected.filter(q=>q.question_type==='long').map(written),letterQuestions:[],vocabQuestions:[],grammarQuestions:[],numericalQuestions:selected.filter(q=>q.question_type==='numerical').map(written),extraQuestions:[],sourceCount:rootIds.length};
}
export async function generateChapterQuestionPaper(options: GenerateOptions): Promise<ChapterQuestionPaper> {
  if (smartSyllabusEnabled() && (options.syllabusBookId || options.syllabusChapterIds || options.syllabusNodeId || !(await legacyQuestionAccessAllowed()))) return approvedChapterPaper(options);
  const db = createServiceClient() as any;
  // questions + resource_mcq_sets now live in the standalone question-bank project.
  const questionBank = createServiceClient() as any;
  // library_resources now lives in the standalone pdf-storage project.
  const pdfStorage = createServiceClient() as any;
  let resourcesQuery = pdfStorage
    .from('library_resources')
    .select('id, title')
    .eq('subject_id', options.subjectId)
    .eq('chapter_id', options.chapterId);
  if (options.gradeLevel) {
    resourcesQuery = resourcesQuery.or(`grade_level.eq.${options.gradeLevel},grade_level.is.null`);
  }
  if (options.board) {
    resourcesQuery = resourcesQuery.or(`board.eq.${options.board},board.is.null`);
  }
  resourcesQuery = resourcesQuery.order('created_at', { ascending: false }).limit(30);
  const [{ data: subject }, { data: chapter }, { data: resources }, { data: databaseQuestions }] = await Promise.all([
    db.from('subjects').select('id, name, grade_levels').eq('id', options.subjectId).maybeSingle(),
    db.from('chapters').select('id, name, subject_id').eq('id', options.chapterId).maybeSingle(),
    resourcesQuery,
    questionBank
      .from('questions')
      .select('id, type, text, options, correct_answer, explanation, marks, tags, difficulty, metadata').is('metadata->>duplicate_of', null)
      .eq('subject_id', options.subjectId)
      .eq('chapter_id', options.chapterId)
      .eq('is_verified',true)
      .limit(500),
  ]);

  if (!subject || !chapter || chapter.subject_id !== subject.id)
    throw new Error('The selected subject or chapter was not found.');
  if (
    options.gradeLevel &&
    Array.isArray(subject.grade_levels) &&
    subject.grade_levels.length &&
    !subject.grade_levels.includes(options.gradeLevel)
  ) {
    throw new Error('The selected subject is not available for this class.');
  }
  const resourceRows = resources || [];
  const resourceIds = resourceRows.map((resource: any) => resource.id);
  const { data: cachedBanks } = resourceIds.length
    ? await questionBank
        .from('resource_mcq_sets')
        .select('resource_id, questions, short_questions, long_questions, extended_questions, status')
        .eq('resource_kind', 'library')
        .in('resource_id', resourceIds)
        .eq('status', 'ready')
    : { data: [] };

  const mcqs: BankMcq[] = [];
  const shortQuestions: BankSubjectiveQuestion[] = [];
  const longQuestions: BankSubjectiveQuestion[] = [];
  const letterQuestions: BankExtendedQuestion[] = [];
  const vocabQuestions: BankExtendedQuestion[] = [];
  const grammarQuestions: BankExtendedQuestion[] = [];
  const numericalQuestions: BankExtendedQuestion[] = [];

  // Canonical legacy schema stores only MCQ/SHORT/LONG. A vetted LONG with an
  // explicit Smart source ID may nevertheless be a numerical. Recover only
  // the recorded source type (never guess from the wording or mix chapters).
  const numericalSourceIds = new Map<string, string>();
  if (options.numericalCount) {
    const linkedIds = [...new Set<string>((databaseQuestions || [])
      .map((row: any) => row.metadata?.sourceSmartQuestionId)
      .filter((id: unknown): id is string => typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id)))];
    for (let i = 0; i < linkedIds.length; i += 100) {
      const { data: linked, error } = await questionBank.from('smart_syllabus_questions')
        .select('id,question_type,question_text').eq('question_type', 'numerical').in('id', linkedIds.slice(i, i + 100));
      if (error) throw error;
      for (const source of linked || []) numericalSourceIds.set(source.id, sanitizeSourceQuestionText(source.question_text));
    }
  }
  for (const row of databaseQuestions || []) {
    const type = String(row.type || '').toUpperCase();
    if (type === 'MCQ') {
      const item = normalizeMcq(row);
      if (item) mcqs.push(item);
    } else if (type === 'SHORT') {
      const item = normalizeSubjective(row, 3);
      if (item) shortQuestions.push(item);
    } else if (type === 'LONG') {
      const item = normalizeSubjective(row, 8);
      if (item) {
        longQuestions.push(item);
        if (numericalSourceIds.get(row.metadata?.sourceSmartQuestionId) === item.q && item.modelAnswer) {
          numericalQuestions.push({ ...item, subtype: 'numerical' });
        }
      }
    } else if (type === 'LETTER') {
      const item = normalizeExtended(row, 3);
      if (item) letterQuestions.push(item);
    } else if (type === 'VOCAB') {
      const item = normalizeExtended(row, 3);
      if (item) vocabQuestions.push(item);
    } else if (type === 'GRAMMAR') {
      const item = normalizeExtended(row, 3);
      if (item) grammarQuestions.push(item);
    } else if (type === 'NUMERICAL') {
      const item = normalizeExtended(row, 5);
      if (item) numericalQuestions.push(item);
    }
  }

  const cachedResourceIds = new Set<string>();
  for (const bank of cachedBanks || []) {
    cachedResourceIds.add(bank.resource_id);
    for (const raw of bank.questions || []) {
      const item = normalizeMcq(raw);
      if (item) mcqs.push(item);
    }
    for (const raw of bank.short_questions || []) {
      const item = normalizeSubjective(raw, 3);
      if (item) shortQuestions.push(item);
    }
    for (const raw of bank.long_questions || []) {
      const item = normalizeSubjective(raw, 8);
      if (item) longQuestions.push(item);
    }
    const extendedQs = bank.extended_questions || {};
    for (const raw of extendedQs['LETTER'] || []) {
      const item = normalizeExtended(raw, 3);
      if (item) letterQuestions.push(item);
    }
    for (const raw of extendedQs['VOCAB'] || []) {
      const item = normalizeExtended(raw, 3);
      if (item) vocabQuestions.push(item);
    }
    for (const raw of extendedQs['GRAMMAR'] || []) {
      const item = normalizeExtended(raw, 3);
      if (item) grammarQuestions.push(item);
    }
    for (const raw of extendedQs['NUMERICAL'] || []) {
      const item = normalizeExtended(raw, 5);
      if (item) numericalQuestions.push(item);
    }
  }

  const needsSourceFallback =
    mcqs.length < options.mcqCount ||
    shortQuestions.length < options.shortCount ||
    longQuestions.length < options.longCount;
  if (needsSourceFallback && !smartSyllabusEnabled()) {
    const candidates = resourceRows
      .filter((resource: any) => !cachedResourceIds.has(resource.id))
      .concat(resourceRows.filter((resource: any) => cachedResourceIds.has(resource.id)))
      .slice(0, 8);
    for (const resource of candidates) {
      try {
        const paper = await sourcePaper(resource.id, resource.title, options);
        if (!paper) continue;
        mcqs.push(...(paper.mcqs.map((item) => normalizeMcq(item)).filter(Boolean) as BankMcq[]));
        shortQuestions.push(
          ...(paper.shortQs.map((item) => normalizeSubjective(item, 3)).filter(Boolean) as BankSubjectiveQuestion[])
        );
        longQuestions.push(
          ...(paper.longQs.map((item) => normalizeSubjective(item, 8)).filter(Boolean) as BankSubjectiveQuestion[])
        );
      } catch (error) {
        console.warn(`Chapter bank skipped resource ${resource.id}:`, error);
      }
      if (
        mcqs.length >= options.mcqCount * 2 &&
        shortQuestions.length >= options.shortCount * 2 &&
        longQuestions.length >= options.longCount * 2
      )
        break;
    }
  }

  return {
    subject: { id: subject.id, name: subject.name },
    chapter: { id: chapter.id, name: chapter.name },
    gradeLevel: options.gradeLevel || subject.grade_levels?.[0] || '',
    ...pickDistinctQuestionGroups({
      mcqs, shortQuestions, longQuestions, letterQuestions, vocabQuestions, grammarQuestions, numericalQuestions,
    }, {
      mcqs: options.mcqCount, shortQuestions: options.shortCount, longQuestions: options.longCount,
      letterQuestions: options.letterCount || 0, vocabQuestions: options.vocabCount || 0,
      grammarQuestions: options.grammarCount || 0, numericalQuestions: options.numericalCount || 0,
    }, options.difficulty),
    extraQuestions: [],
    sourceCount: resourceRows.length,
  };
}

export function chapterMcqsToQuizSession(
  paper: ChapterQuestionPaper,
  userId: string,
  sourceTitle = 'Chapter question bank'
) {
  const questions = paper.mcqs.map((question) => {
    const options = question.opts.map((text, optionIndex) => ({
      id: String.fromCharCode(97 + optionIndex),
      text,
    }));
    return {
      id: nanoid(),
      chapterId: paper.chapter.id,
      subjectId: paper.subject.id,
      type: 'MCQ' as const,
      difficulty: 'MEDIUM' as const,
      text: question.q,
      options,
      correctAnswer: options[question.correct]?.id || options[0]?.id || 'a',
      explanation: question.exp || 'Answer verified from the saved chapter source.',
      marks: 1,
      isVerified: true,
      timesAttempted: 0,
      correctRate: 0,
      createdAt: new Date().toISOString(),
    };
  });
  return {
    id: nanoid(),
    userId,
    subjectId: paper.subject.id,
    chapterIds: [paper.chapter.id],
    sourceTitle,
    questions,
    currentIndex: 0,
    answers: {},
    startedAt: new Date().toISOString(),
    timeSpent: 0,
    status: 'IN_PROGRESS',
    totalMarks: questions.length,
    correctCount: 0,
    incorrectCount: 0,
    skippedCount: 0,
    mode: 'PRACTICE',
  };
}
