import 'server-only';
import { currentTextbookChapterIds,type MappedTextbookRoot } from './current-textbook-roots';
import { readAll, selectableSyllabusBooks, syllabusDb } from '@/lib/syllabus/server';
/** Only current Punjab textbook edition roots, including chapters omitted by ALP.
 * Other boards retain their own catalogue rather than silently using Punjab IDs. */
export async function currentPunjabChapterIds(board:string,grade:string):Promise<Set<string>|null>{
 if(!['BISE_LHR','BISE_RWP','BISE_FSD'].includes(board)||!/^GRADE_(9|10|11|12)$/.test(grade))return null;
 const books=(await selectableSyllabusBooks()).filter(b=>b.grade_level===grade&&['BISE_LHR','BISE_RWP','BISE_FSD'].includes(b.board));
 if(!books.length)return null;
 const rows=await readAll<MappedTextbookRoot>(()=>syllabusDb().from('smart_syllabus_tree').select('chapter_id,source_metadata').in('book_id',books.map(b=>b.id)).is('parent_id',null).is('retired_at',null).not('chapter_id','is',null).order('id'));
 return currentTextbookChapterIds(rows);
}
export function restrictCurrentEdition<T extends {id:string}>(rows:T[],ids:Set<string>|null):T[]{
 return ids?rows.filter(c=>ids.has(c.id)):rows;
}
