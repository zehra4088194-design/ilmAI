import 'server-only';
import { syllabusDb, readAll } from './server';
import { selectSyllabusQuestions, type SyllabusQuestion, type Counts } from './policy';
export type ResourceBinding={book_id:string;resource_id:string;source_filename:string;source_type:string};
export type ApprovedResourceQuestion=SyllabusQuestion & {source_filename:string;source_metadata?:{topicPath?:string;recordId?:string;lineStart?:number;lineEnd?:number}};
export async function resourceBinding(kind:string,id:string):Promise<ResourceBinding|null>{
 if(kind!=='library')return null;
 const {data,error}=await syllabusDb().from('smart_syllabus_resource_bindings').select('book_id,resource_id,source_filename,source_type').eq('resource_id',id).maybeSingle();
 if(error)throw Error('Approved resource binding unavailable');return data??null;
}
export async function approvedResourcePool(kind:string,id:string){
 const binding=await resourceBinding(kind,id);if(!binding)return null;
 const questions=await readAll<ApprovedResourceQuestion>(()=>syllabusDb().from('smart_syllabus_resource_questions').select('id,node_id,question_type,question_text,options,correct_index,model_answer,explanation,marks,difficulty,source_filename,source_metadata').eq('resource_id',id).order('id'));
 return {binding,questions};
}
export function resourceAnalysis(questions:ApprovedResourceQuestion[]){
 return {documentType:'approved source question bank',topics:[...new Set(questions.map(q=>q.source_metadata?.topicPath).filter((v):v is string=>!!v))],detectedSections:['Approved questions only'],available:{mcq:Math.min(30,questions.filter(q=>q.question_type==='mcq').length),short:Math.min(15,questions.filter(q=>q.question_type==='short').length),long:Math.min(8,questions.filter(q=>q.question_type==='long').length),numerical:Math.min(20,questions.filter(q=>q.question_type==='numerical').length)}};
}
export function resourceSelection(questions:ApprovedResourceQuestion[],counts:Counts){return selectSyllabusQuestions(questions,counts);}
