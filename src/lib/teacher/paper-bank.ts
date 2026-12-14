import 'server-only';
import { syllabusDb,syllabusChapterPool,approvedPaper } from '@/lib/syllabus/server';
import type { SyllabusQuestion } from '@/lib/syllabus/policy';
import type { Paper } from '@/components/features/teacher/TeacherTestStudio/types';
/** Only an owned canonical generated paper may grant editor-bank access. */
export async function loadOwnedCanonicalPaper(userId:string,id:string){
 const db=syllabusDb();
 const {data:row,error}=await db.from('teacher_generated_tests').select('id,paper_snapshot').eq('id',id).eq('created_by',userId).maybeSingle();
 if(error||!row)throw Error('Paper not found.');
 const originalId=row.paper_snapshot?.draftRevision===true?row.paper_snapshot.originalTestId:row.id;
 const {data:source,error:sourceError}=await db.from('teacher_generated_tests').select('id,paper_snapshot').eq('id',originalId).eq('created_by',userId).maybeSingle();
 if(sourceError||!source||!await approvedPaper(source.paper_snapshot))throw Error('Original approved paper is unavailable or the syllabus changed.');
 return source.paper_snapshot as Paper;
}
export async function paperBankPool(paper:Paper):Promise<SyllabusQuestion[]>{
 if(!paper.syllabusBookId||!paper.syllabusChapterIds?.length)throw Error('Generate a new approved paper to use the scoped question picker.');
 return syllabusChapterPool(paper.syllabusBookId,paper.syllabusChapterIds,paper.syllabusNodeId);
}
