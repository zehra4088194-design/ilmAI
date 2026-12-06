import 'server-only';
import { z } from 'zod';
import { parseSourceBank, type SourceFile, type SourceNode } from './source-bank';
import { parseSyllabusImport } from './import';
import { syllabusDb, readAll } from './server';

const bookSchema=z.object({title:z.string().trim().min(1).max(500),subjectId:z.string().uuid(),grade:z.string().regex(/^GRADE_(9|10|11|12)$/),board:z.string().trim().min(1).max(100)}).strict();
type ResourceRow = {id:string;title:string;chapter_id:string;content_section:string;board:string|null};
type ChapterRow = {id:string;name:string;order_index:number;grade_levels:string[];boards:string[]};
export async function prepareSourceBank(raw:unknown,bookInput:unknown){
  const book=bookSchema.parse(bookInput);
  const parsed=parseSourceBank(z.string().min(1).max(12_000_000).parse(raw));
  const db=syllabusDb();
  const {data:subject,error}=await db.from('subjects').select('id,grade_levels,boards').eq('id',book.subjectId).single();
  if(error||!subject||!subject.grade_levels?.includes(book.grade)||!subject.boards?.includes(book.board))throw Error('Select a valid subject/class/board.');
  const chapters=await readAll<ChapterRow>(()=>db.from('chapters').select('id,name,order_index,grade_levels,boards').eq('subject_id',book.subjectId).contains('grade_levels',[book.grade]).order('order_index').order('id'));
  const chapterById=new Map(chapters.filter(c=>!c.boards?.length||c.boards.includes(book.board)).map(c=>[c.id,c]));
  const resources=await readAll<ResourceRow>(()=>db.from('library_resources').select('id,title,chapter_id,content_section,board').eq('subject_id',book.subjectId).eq('grade_level',book.grade).in('content_section',['mcq','short','long']).order('id'));
  const files=parsed.files.map((file:SourceFile)=>({ ...file,chapterTitle:parsed.nodes.find(n=>n.number===String(file.chapter))?.title??'',
    candidates:resources.filter(r=>(r.board===null||r.board===book.board)&&r.content_section===file.sourceType&&chapterById.get(r.chapter_id)?.order_index===file.chapter).map(r=>({id:r.id,title:r.title,chapterId:r.chapter_id,chapterTitle:chapterById.get(r.chapter_id)?.name??''})) }));
  return {book,parsed,files};
}
export async function replaceSourceBank(raw:unknown,bookInput:unknown,linksInput:unknown){
  const {book,parsed,files}=await prepareSourceBank(raw,bookInput);
  const links=z.record(z.string().min(1),z.string().uuid()).parse(linksInput);
  if(Object.keys(links).length!==files.length||new Set(Object.values(links)).size!==files.length)throw Error('Confirm exactly one distinct existing resource per source file.');
  const chapterIds=new Map<number,string>();
  const bindings=files.map(f=>{
    const resource=f.candidates.find(c=>c.id===links[f.filename]);
    if(!resource)throw Error('Missing or changed mapping for '+f.filename);
    const previous=chapterIds.get(f.chapter);if(previous&&previous!==resource.chapterId)throw Error('Sources for one chapter must use the same existing chapter.');
    chapterIds.set(f.chapter,resource.chapterId);
    return {filename:f.filename,resourceId:resource.id,chapter:f.chapter,chapterId:resource.chapterId,sourceType:f.sourceType};
  });
  const roots:SourceNode[]=parsed.nodes.map(n=>{const chapterId=chapterIds.get(Number(n.number));if(!chapterId)throw Error('Missing chapter mapping for '+n.title);return {...n,chapterId};});
  const flattened=parseSyllabusImport({book,nodes:roots});
  const {data,error}=await syllabusDb().rpc('replace_source_question_bank',{p_book:book,p_nodes:flattened.nodes,p_bindings:bindings});
  if(error)throw Error(error.message);return {ok:true,bookId:data,nodes:flattened.nodes.length,questions:flattened.questionCount,files:bindings.length,reviewCount:parsed.reviewCount};
}
