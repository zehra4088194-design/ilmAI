// @vitest-environment node
import { beforeEach, describe, expect,it,vi } from 'vitest';
const f=vi.hoisted(()=>({rows:[] as any[],books:[] as any[],select:vi.fn()}));
vi.mock('@/lib/syllabus/server',()=>({
 selectableSyllabusBooks:async()=>f.books,
 readAll:async(make:()=>any)=>make().range(0,499).then((r:any)=>r.data),
 syllabusDb:()=>({from:()=>{
  let rows=[...f.rows];const q={select(fields:string){f.select(fields);return this},in(k:string,values:unknown[]){rows=rows.filter(r=>values.includes(r[k]));return this},is(k:string,value:unknown){rows=rows.filter(r=>(r[k]??null)===value);return this},not(k:string,_op:string,value:unknown){rows=rows.filter(r=>(r[k]??null)!==value);return this},order(){return this},range:async(a:number,b:number)=>({data:rows.slice(a,b+1)})};return q;
 }})
}));
import {currentPunjabChapterIds} from './current-edition-server';
import {currentTextbookChapterIds} from './current-textbook-roots';
beforeEach(()=>{
 f.select.mockClear();f.books=[{id:'urdu9',grade_level:'GRADE_9',board:'BISE_LHR'},{id:'other',grade_level:'GRADE_10',board:'BISE_LHR'}];
 const mk=(chapter_id:string,source_metadata:unknown=null,extra={})=>({chapter_id,source_metadata,book_id:'urdu9',parent_id:null,retired_at:null,...extra});
 f.rows=[mk('official',null),mk('alpExcluded',{alp2027:{status:'excluded',reviewHold:true}},{effective_enabled:false}),mk('reviewHeld',{alp2027:{status:'review_hold',reviewHold:true}},{effective_enabled:false}),mk('supplemental20',{alp2027:{status:'supplemental_source_hold',reviewHold:true}},{effective_enabled:false}),mk('supplemental21',{alp2027:{status:'supplemental_source_hold',reviewHold:true}},{effective_enabled:false}),mk('retired',null,{retired_at:'2026-01-01'}),mk('child',null,{parent_id:'official'}),mk('anotherGrade',null,{book_id:'other'})];
});
describe('current Punjab textbook roots',()=>{
 it('keeps valid disabled ALP/excluded/review-held roots and drops only explicit supplemental source holds',async()=>{
  expect(await currentPunjabChapterIds('BISE_RWP','GRADE_9')).toEqual(new Set(['official','alpExcluded','reviewHeld']));
  expect(f.select).toHaveBeenCalledWith('chapter_id,source_metadata');
 });
 it('does not infer exclusion from enabled state or other metadata, and leaves non-Punjab boards unchanged',async()=>{
  expect(currentTextbookChapterIds([{chapter_id:'x',source_metadata:{alp2027:{status:'excluded'}}},{chapter_id:'y',source_metadata:{tag:'supplemental_source_hold'}}])).toEqual(new Set(['x','y']));
  expect(await currentPunjabChapterIds('FBISE','GRADE_9')).toBeNull();
 });
});
