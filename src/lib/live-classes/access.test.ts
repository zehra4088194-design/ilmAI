// @vitest-environment node
import {describe,it,expect,vi} from 'vitest';
import {getLiveSessionForViewer} from './access';
const teacher='11111111-1111-4111-8111-111111111111',student='22222222-2222-4222-8222-222222222222';
function db(enrolled:boolean,teacherId:string=teacher){
 const q=(data:unknown)=>{const chain:any={select:vi.fn(),eq:vi.fn(),maybeSingle:vi.fn(async()=>({data}))};chain.select.mockReturnValue(chain);chain.eq.mockReturnValue(chain);return chain};
 return {from:vi.fn((table:string)=>table==='class_live_sessions'?q({class_id:'class',teacher_classes:{id:'class',name:'Math',teacher_id:teacherId}}):q(enrolled?{id:'enrollment'}:null))} as any;
}
describe('authenticated class teacher identity',()=>{
 it('uses the authoritative class teacher for enrolled students and the teacher',async()=>{
  expect((await getLiveSessionForViewer(db(true),'session',student))?.teacherIdentity).toBe(teacher);
  expect((await getLiveSessionForViewer(db(false),'session',teacher))?.teacherIdentity).toBe(teacher);
 });
 it('refuses outsider and missing authoritative teacher',async()=>{
  expect(await getLiveSessionForViewer(db(false),'session',student)).toBeNull();
  expect(await getLiveSessionForViewer(db(true,''),'session',student)).toBeNull();
 });
});
