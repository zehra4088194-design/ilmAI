import {test} from 'vitest';
import assert from 'node:assert/strict';
import {institutionLibraryInput,approvedInstitutionPdf,schoolResourceAllowed,collegeResourceAllowed,institutionLibrary} from '../../src/lib/mobile-institution-library.ts';
const student='00000000-0000-4000-8000-000000000001',org='00000000-0000-4000-8000-000000000002',section='00000000-0000-4000-8000-000000000003',klass='00000000-0000-4000-8000-000000000004',other='00000000-0000-4000-8000-000000000005',resource='00000000-0000-4000-8000-000000000006';
const url='https://drive.google.com/file/d/abc123/view';
test('only exact Drive file source; no arbitrary URLs or storage keys',()=>{
 assert.equal(approvedInstitutionPdf(url),url);
 for(const v of ['https://drive.google.com.evil.test/file/d/abc/view','http://drive.google.com/file/d/abc/view','https://127.0.0.1/metadata','r2://private/other-user/secret.pdf','https://drive.google.com@evil.test/file/d/abc/view','https://drive.google.com/drive/folders/abc'])assert.equal(approvedInstitutionPdf(v),null);
 assert.equal(institutionLibraryInput({kind:'school',organizationId:org,studentId:other},false),null);
});
test('exact school scope and college profile constraints',()=>{
 const row={organization_id:org,status:'active',visibility:'students',class_id:klass,section_id:section};
 assert.ok(schoolResourceAllowed(row,org,[{id:section,class_id:klass}]));
 for(const v of [{organization_id:other},{status:'draft'},{visibility:'teacher'},{class_id:other},{section_id:other}])assert.equal(schoolResourceAllowed({...row,...v},org,[{id:section,class_id:klass}]),false);
 assert.ok(collegeResourceAllowed({college_id:org,semester:'1'},org,{college_id:org,university_semester:'1'}));
 assert.equal(collegeResourceAllowed({college_id:org,semester:'2'},org,{college_id:org,university_semester:'1'}),false);
});
function fixture(){
 const rows={school_memberships:[{organization_id:org,profile_id:student,member_role:'student',status:'active'}],
 school_enrollments:[{organization_id:org,student_id:student,status:'active',section_id:section}],
 school_sections:[{id:section,class_id:klass,organization_id:org,is_active:true}],
 school_resources:[{id:resource,organization_id:org,class_id:klass,section_id:section,status:'active',visibility:'students',title:'Public to class',file_url:url}]};
 const calls=[];
 const db={from(table){assert.ok(table in rows);calls.push(table);const predicates=[];const q={select(){return q},eq(k,v){predicates.push(r=>r[k]===v);return q},in(k,v){predicates.push(r=>v.includes(r[k]));return q},or(){return q},limit(){return q},order(){return q},maybeSingle(){return Promise.resolve({data:result()[0]||null,error:null})},then(resolve,reject){return Promise.resolve({data:result(),error:null}).then(resolve,reject)}};function result(){return rows[table].filter(r=>predicates.every(p=>p(r)));}return q}};
 return {db,calls,rows};
}
test('no file lookup for inactive membership; wrong scope fails closed; catalog strips raw URL',async()=>{
 const f=fixture();
 let result=await institutionLibrary(f.db,student,{kind:'school',organizationId:org,mode:'light'});
 assert.equal(result.status,200);assert.equal(result.body.resources[0].readable,true);assert.ok(!('file_url' in result.body.resources[0]));assert.equal(result.sourceUrl,undefined);
 result=await institutionLibrary(f.db,student,{kind:'school',organizationId:org,resourceId:resource,mode:'light'});assert.equal(result.sourceUrl,url);
 f.rows.school_resources[0].section_id=other;
 result=await institutionLibrary(f.db,student,{kind:'school',organizationId:org,resourceId:resource,mode:'light'});assert.equal(result.status,404);assert.equal(result.sourceUrl,undefined);
 const bad=fixture();bad.rows.school_memberships[0].status='inactive';
 result=await institutionLibrary(bad.db,student,{kind:'school',organizationId:org,resourceId:resource,mode:'light'});assert.equal(result.status,403);assert.deepEqual(bad.calls,['school_memberships']);
});
