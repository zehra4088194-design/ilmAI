import {test} from 'vitest';
import assert from 'node:assert/strict';
import {parseNativeWrittenAssignment,submitNativeWrittenAssignment} from '../../src/lib/mobile-institution-written.ts';
const uid='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',org='00000000-0000-4000-8000-000000000003',section='00000000-0000-4000-8000-000000000004',assignment='00000000-0000-4000-8000-000000000005';
const input={kind:'school',organizationId:org,sectionId:section,assignmentId:assignment,text:'My answer'};
function fixture(kind='school'){
 const table=kind==='school'?'school_homework':'college_assignments',submissions=kind==='school'?'school_homework_submissions':'college_assignment_submissions',fk=kind==='school'?'homework_id':'assignment_id';
 const rows={[kind+'_memberships']:[{id:'membership',organization_id:org,profile_id:uid,member_role:'student',status:'active'}],[kind+'_enrollments']:[{organization_id:org,student_id:uid,section_id:section,status:'active'}],[table]:[{id:assignment,organization_id:org,section_id:section,created_by:other,title:'Assignment'}],[submissions]:[]};
 const calls=[];
 const db={from(table){assert.ok(table in rows);let payload=null;const filters=[];calls.push({table,filters});const q={select(){return q},eq(key,val){filters.push([key,val]);return q},limit(){return q},maybeSingle(){return Promise.resolve({data:rows[table].find(row=>filters.every(([k,v])=>row[k]===v))||null,error:null})},insert(data){assert.equal(table,submissions);payload=data;return q},single(){assert.ok(payload);if(rows[table].some(r=>r[fk]===payload[fk]&&r.student_id===payload.student_id))return Promise.resolve({error:{code:'23505'}});rows[table].push(payload);return Promise.resolve({data:{id:'saved',submitted_at:payload.submitted_at},error:null})}};return q}};
 return {db,rows,calls,table,submissions,fk};
}
test('reject malformed, oversized, unsupported and identity injection input',()=>{
 assert.equal(parseNativeWrittenAssignment({...input,userId:other}),null);
 assert.equal(parseNativeWrittenAssignment({...input,kind:'other'}),null);
 assert.equal(parseNativeWrittenAssignment({...input,text:'x'.repeat(20001)}),null);
 assert.equal(parseNativeWrittenAssignment({...input,assignmentId:'invalid'}),null);
 assert.deepEqual(parseNativeWrittenAssignment({...input,text:'  My answer  '}),input);
});
test('membership and exact class scope prevent unauthorized insert',async()=>{
 for(const [key,mutation] of [['school_memberships',{member_role:'teacher'}],['school_memberships',{status:'inactive'}],['school_enrollments',{section_id:other}],['school_homework',{organization_id:other}],['school_homework',{section_id:other}]]){
  const f=fixture();Object.assign(f.rows[key][0],mutation);const result=await submitNativeWrittenAssignment(f.db,uid,input);
  assert.ok([403,404].includes(result.status));assert.equal(f.rows[f.submissions].length,0);assert.ok(!f.calls.some(c=>c.table===f.submissions));
 }
});
test('school/college concurrent duplicate inserts preserve original text and result exactly one success',async()=>{
 for(const kind of ['school','college']){
  const f=fixture(kind),one={...input,kind,text:'first'},two={...input,kind,text:'second'};
  const results=await Promise.all([submitNativeWrittenAssignment(f.db,uid,one),submitNativeWrittenAssignment(f.db,uid,two)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);assert.equal(f.rows[f.submissions].length,1);assert.equal(f.rows[f.submissions][0].student_id,uid);
  const original=f.rows[f.submissions][0].submission_text;
  assert.equal((await submitNativeWrittenAssignment(f.db,uid,{...input,kind,text:'overwrite'})).status,409);
  assert.equal(f.rows[f.submissions][0].submission_text,original);
 }
});
