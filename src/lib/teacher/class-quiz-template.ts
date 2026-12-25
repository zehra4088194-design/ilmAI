import 'server-only';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { readAll } from '@/lib/syllabus/server';
import { createServiceClient } from '@/lib/supabase/service';
import { readStudentChapterScope } from '@/lib/tests/student-chapter-scope';
import { normalizeMcq } from '@/lib/tests/chapter-question-bank';
import { pickRandomQuestions } from '@/lib/tests/paper-selection';

export async function buildVerifiedClassQuizTemplate(subjectId:string,grade:string,board:string,count:number){
 if(!await legacyQuestionAccessAllowed())throw Error('Full question bank is disabled. Use Smart Syllabus in Test Studio.');
 if(!Number.isInteger(count)||count<1||count>30)throw Error('Choose 1–30 questions.');
 const scope=await readStudentChapterScope(subjectId,{grade_level:grade,board});
 const chapterIds=scope.chapters.map(c=>c.id);
 const db=createServiceClient() as any;
 const rows=await readAll<any>(()=>db.from('questions').select('id,subject_id,chapter_id,text,options,correct_answer,explanation,difficulty').eq('subject_id',subjectId).in('chapter_id',chapterIds).eq('type','MCQ').eq('is_verified',true).is('metadata->>duplicate_of',null).order('id'));
 const pool=rows.flatMap(row=>{const mcq=normalizeMcq(row);return mcq?[{...mcq,sourceId:row.id,chapterId:row.chapter_id}]:[]});
 const chosen=pickRandomQuestions(pool,count,'MIXED');
 if(chosen.length<count)throw Error(`Only ${chosen.length} distinct verified MCQs are available for this class. Reduce the count.`);
 const questions=chosen.map(q=>({id:q.sourceId,text:q.q,chapterId:q.chapterId,subjectId,type:'MCQ',difficulty:q.difficulty||'MEDIUM',options:q.opts.map((text,index)=>({id:String.fromCharCode(97+index),text})),correctAnswer:String.fromCharCode(97+q.correct),explanation:q.exp,marks:1,isVerified:true,timesAttempted:0,correctRate:0}));
 return {questions,chapterIds:[...new Set(questions.map(q=>q.chapterId))],totalMarks:questions.length};
}
