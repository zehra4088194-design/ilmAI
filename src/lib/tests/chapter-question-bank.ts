import { selectSyllabusQuestions } from '@/lib/syllabus/policy';
import { syllabusDb,readAll,syllabusPool } from '@/lib/syllabus/server';
import { nanoid } from 'nanoid';
import type { DifficultyFilter } from '@/lib/tests/paper-selection';

export type BankMcq = {
  q: string;
  opts: string[];
  correct: number;
  exp: string;
  difficulty?: string | null;
  syllabusQuestionId?: string;
  marks?: number;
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
};

type GenerateOptions = {
  subjectId: string;
  chapterId: string;
  gradeLevel?: string;
  board?: string;
  syllabusNodeId?: string;
  bookId?: string;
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
 const db=syllabusDb();const [{data:subject},{data:chapter}]=await Promise.all([db.from('subjects').select('id,name,grade_levels').eq('id',options.subjectId).single(),db.from('chapters').select('id,name,subject_id').eq('id',options.chapterId).single()]);
 if(!subject||!chapter||chapter.subject_id!==subject.id)throw Error('Invalid chapter');
 const roots=await readAll(()=>db.from('smart_syllabus_tree').select('id,book_id').eq('chapter_id',options.chapterId).eq('effective_enabled',true).order('id'));
 const books=await readAll(()=>db.from('smart_syllabus_books').select('*').eq('subject_id',options.subjectId).order('id'));
 const allowed=new Set(books.filter((b:any)=>(!options.gradeLevel||b.grade_level===options.gradeLevel)&&(!options.board||b.board===options.board)).map((b:any)=>b.id));
 const matching=roots.filter((x:any)=>allowed.has(x.book_id)&&(!options.bookId||x.book_id===options.bookId));if(matching.length!==1)throw Error('Choose an unambiguous approved syllabus chapter or book in Smart Syllabus');
 const root=matching[0];let nodeId=root.id;if(options.syllabusNodeId){const {data:n,error}=await db.from('smart_syllabus_tree').select('id').eq('id',options.syllabusNodeId).eq('book_id',root.book_id).contains('ancestor_ids',[root.id]).maybeSingle();if(error||!n)throw Error('Invalid sub-topic');nodeId=n.id;}
 if(options.letterCount||options.vocabCount||options.grammarCount)throw Error('Use the approved short/long categories for language questions; separate legacy categories are unavailable.');
 const pool=await syllabusPool(root.book_id,nodeId);const eligible=options.difficulty&&options.difficulty!=='MIXED'?pool.filter(q=>q.difficulty?.toUpperCase()===options.difficulty):pool;
 const {selected,shortages}=selectSyllabusQuestions(eligible,{mcq:options.mcqCount,short:options.shortCount,long:options.longCount,numerical:options.numericalCount??0});
 if(Object.keys(shortages).length)throw Error('Not enough approved questions for the selected topics: '+JSON.stringify(shortages));
 const written=(q:any)=>({q:q.question_text,marks:q.marks,keyPoints:[],modelAnswer:q.model_answer,guide:q.explanation,difficulty:q.difficulty,syllabusQuestionId:q.id});
 return {subject:{id:subject.id,name:subject.name},chapter:{id:chapter.id,name:chapter.name},gradeLevel:options.gradeLevel||books.find((b:any)=>b.id===root.book_id)?.grade_level||'',mcqs:selected.filter(q=>q.question_type==='mcq').map(q=>({q:q.question_text,opts:q.options,correct:q.correct_index!,exp:q.explanation,difficulty:q.difficulty,marks:q.marks,syllabusQuestionId:q.id})),shortQuestions:selected.filter(q=>q.question_type==='short').map(written),longQuestions:selected.filter(q=>q.question_type==='long').map(written),letterQuestions:[],vocabQuestions:[],grammarQuestions:[],numericalQuestions:selected.filter(q=>q.question_type==='numerical').map(written),extraQuestions:[],sourceCount:1};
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
      marks: question.marks ?? 1,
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
    totalMarks: questions.reduce((sum,q)=>sum+q.marks,0),
    correctCount: 0,
    incorrectCount: 0,
    skippedCount: 0,
    mode: 'PRACTICE',
  };
}
