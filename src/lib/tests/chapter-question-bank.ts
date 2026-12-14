import { selectSyllabusQuestions, SyllabusShortageError } from '@/lib/syllabus/policy';
import { syllabusDb,readAll,syllabusPool,syllabusChapterPool } from '@/lib/syllabus/server';
import { nanoid } from 'nanoid';
import type { DifficultyFilter } from '@/lib/tests/paper-selection';

export type BankMcq = {
  q: string;
  opts: string[];
  correct: number;
  exp: string;
  difficulty?: string | null;
  syllabusQuestionId?: string;
};

export type BankSubjectiveQuestion = {
  q: string;
  marks: number;
  keyPoints: string[];
  modelAnswer: string;
  guide?: string;
  difficulty?: string | null;
  syllabusQuestionId?: string;
};

export type BankExtendedQuestion = {
  q: string;
  marks: number;
  subtype?: string;
  keyPoints: string[];
  modelAnswer: string;
  difficulty?: string | null;
  syllabusQuestionId?: string;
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
  syllabusNodeId?:string;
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

async function approvedChapterPaper(options:GenerateOptions):Promise<ChapterQuestionPaper>{
 const db=syllabusDb();
 const {data:subject,error:subjectError}=await db.from('subjects').select('id,name,grade_levels').eq('id',options.subjectId).single();
 if(subjectError||!subject)throw Error('Invalid subject');
 let bookId:string,grade:string,chapter:{id:string;name:string},rootIds:string[],legacyChapterIds:string[],pool:Awaited<ReturnType<typeof syllabusPool>>;
 if(options.syllabusBookId||options.syllabusChapterIds){
  if(!options.syllabusBookId||!options.syllabusChapterIds?.length)throw Error('Select a subject and one or more syllabus chapters');
  const {data:book,error}=await db.from('smart_syllabus_books').select('id,subject_id,grade_level,board').eq('id',options.syllabusBookId).maybeSingle();
  if(error||!book||book.subject_id!==subject.id||book.grade_level!==options.gradeLevel||(options.board&&book.board!==options.board))throw Error('Invalid book for the selected class and subject');
  bookId=book.id;grade=book.grade_level;rootIds=[...new Set(options.syllabusChapterIds)];
  pool=await syllabusChapterPool(bookId,rootIds,options.syllabusNodeId);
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
 if(options.letterCount||options.vocabCount||options.grammarCount)throw Error('Use approved short and long categories for language questions.');
 const counts={mcq:options.mcqCount,short:options.shortCount,long:options.longCount,numerical:options.numericalCount??0};
 const {selected,shortages}=selectSyllabusQuestions(pool,counts,Math.random,options.difficulty);
 if(Object.keys(shortages).length)throw new SyllabusShortageError(shortages);
 if(!selected.length)throw Error('Select at least one available question');
 const written=(q:any)=>({q:q.question_text,marks:q.marks,keyPoints:[],modelAnswer:q.model_answer,guide:q.explanation,difficulty:q.difficulty,syllabusQuestionId:q.id});
 return {subject:{id:subject.id,name:subject.name},chapter,gradeLevel:grade,syllabusBookId:bookId,syllabusChapterIds:rootIds,syllabusNodeId:options.syllabusNodeId,legacyChapterIds,mcqs:selected.filter(q=>q.question_type==='mcq').map(q=>({q:q.question_text,opts:q.options,correct:q.correct_index!,exp:q.explanation,difficulty:q.difficulty,syllabusQuestionId:q.id})),shortQuestions:selected.filter(q=>q.question_type==='short').map(written),longQuestions:selected.filter(q=>q.question_type==='long').map(written),letterQuestions:[],vocabQuestions:[],grammarQuestions:[],numericalQuestions:selected.filter(q=>q.question_type==='numerical').map(written),extraQuestions:[],sourceCount:rootIds.length};
}
export async function generateChapterQuestionPaper(options: GenerateOptions): Promise<ChapterQuestionPaper> {
  return approvedChapterPaper(options);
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
      id: question.syllabusQuestionId || nanoid(),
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
