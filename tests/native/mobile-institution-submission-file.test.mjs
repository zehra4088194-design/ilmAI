// @vitest-environment node
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);const __dirname=fileURLToPath(new URL('.',import.meta.url));
const fs=require('node:fs');
const assert=require('node:assert/strict');
import {test} from 'vitest';
const path=require('node:path');
const root=path.resolve(__dirname,'../../node_modules');
const ts=require(path.join(root,'typescript'));
const z=require(path.join(root,'zod'));
const file=fs.readFileSync(path.join(__dirname,'../../src/lib/mobile-institution-submission-file.ts'),'utf8');
const code=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
let authenticated,db,state;
const student='00000000-0000-4000-8000-000000000001',teacher='00000000-0000-4000-8000-000000000002',other='00000000-0000-4000-8000-000000000003';
const org='10000000-0000-4000-8000-000000000001',section='20000000-0000-4000-8000-000000000001',assignment='30000000-0000-4000-8000-000000000001',submission='40000000-0000-4000-8000-000000000001';
const filepath=student+'/50000000-0000-4000-8000-000000000001.pdf';
const initial=()=>({role:'student',profile:student,allow:true,active:true,enrolled:true,owner:student,storedPath:filepath,downloadCount:0,downloadType:'pdf',after:null});
function makeDb(){
 const rows={
  '_sections':[{id:section,organization_id:org,is_active:state.active}],
  '_homework':[{id:assignment,organization_id:org,section_id:section}],
  '_assignments':[{id:assignment,organization_id:org,section_id:section}],
  '_homework_submissions':[{id:submission,organization_id:org,homework_id:assignment,student_id:state.owner,submission_url:state.storedPath}],
  '_assignment_submissions':[{id:submission,organization_id:org,assignment_id:assignment,student_id:state.owner,submission_url:state.storedPath}],
  '_memberships':[{id:'member',organization_id:org,profile_id:student,member_role:'student',status:'active'}],
  '_enrollments':[{organization_id:org,section_id:section,student_id:student,status:state.enrolled?'active':'inactive'}]
 };
 return {auth:{getUser:async()=>({data:{user:authenticated?{id:state.profile,is_anonymous:state.anonymous}:null},error:null})},rpc:async()=>({data:state.allow,error:null}),
 from(table){let items=rows[table.replace(/^(school|college)/,'')]||[];return {select(){return this},eq(k,v){items=items.filter(x=>x[k]===v);return this},limit(){return this},async maybeSingle(){return {data:items[0]||null,error:null}}};}};
}
function init(patch={}){state={...initial(),...patch};authenticated=true;db=makeDb();}
function getContext(_auth,_owner,requested){return state.role&&requested===org?{organization:{id:org},membership:{member_role:state.role}}:null;}
const moduleMock={exports:{}};
new Function('require','module','exports',code)(name=>{
 if(name==='server-only')return {};
 if(name==='zod')return z;
 if(name==='@/lib/supabase/server')return {createClient:async()=>db};
 if(name==='@/lib/supabase/mobile-context')return {mobileJson:(body,status)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})};
 if(name==='@/lib/school-erp/access')return {getSchoolContext:getContext,hasSchoolModule:()=>true,hasSchoolPermission:()=>true};
 if(name==='@/lib/college-erp/access')return {getCollegeContext:getContext,hasCollegeModule:()=>true,hasCollegePermission:()=>true};
 if(name==='@/lib/supabase/service')return {createServiceClient:()=>({storage:{from(bucket){assert.equal(bucket,'institution-assignment-submissions');return {async download(key){assert.equal(key,filepath);state.downloadCount++;if(state.after)state.after();return {data:new Blob([state.downloadType==='pdf'?'%PDF-1.7 test data':'<html>not pdf</html>']),error:null};}}}}})};
 throw Error('Unexpected module '+name);
},moduleMock,moduleMock.exports);
const {mobileInstitutionSubmissionFile,resolveSubmissionFile,approvedAttachmentMime}=moduleMock.exports;
function input(over={}){return {kind:'school',org,section,assignment,submission,...over};}
function req(over={}){return {nextUrl:new URL('https://study.invalid/api/mobile/action/institution-submission-file?'+new URLSearchParams(input(over)))};}
test('own school and college attachment streams bytes, never URL',async()=>{for(const kind of ['school','college']){init();const r=await mobileInstitutionSubmissionFile(req({kind}));assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/pdf');assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal(r.headers.get('location'),null);assert.equal(state.downloadCount,1);assert.match(await r.text(),/^%PDF-/);}});
test('missing, anonymous, non-role, inactive and peer account fail before storage',async()=>{for(const p of [{anonymous:true},{role:'staff'},{role:'parent'},{role:'coordinator'},{active:false},{enrolled:false},{profile:other},{role:null}]){init(p);assert.ok([401,404].includes((await mobileInstitutionSubmissionFile(req())).status),JSON.stringify(p));assert.equal(state.downloadCount,0);}init();authenticated=false;assert.equal((await mobileInstitutionSubmissionFile(req())).status,401);assert.equal(state.downloadCount,0);});
test('teacher must have exact section RPC, both school and college',async()=>{for(const kind of ['school','college']){init({role:'teacher',profile:teacher,allow:true});assert.equal((await mobileInstitutionSubmissionFile(req({kind}))).status,200);init({role:'teacher',profile:teacher,allow:false});assert.equal((await mobileInstitutionSubmissionFile(req({kind}))).status,404);assert.equal(state.downloadCount,0);}});
test('wrong tenant/class/assignment/record or attacker path rejected before storage',async()=>{for(const k of ['org','section','assignment','submission']){init();assert.equal((await mobileInstitutionSubmissionFile(req({[k]:other}))).status,404);assert.equal(state.downloadCount,0);}for(const storedPath of ['https://evil.invalid/file.pdf',other+'/50000000-0000-4000-8000-000000000001.pdf',student+'/../wrong.pdf',student+'/50000000-0000-4000-8000-000000000001.exe']){init({storedPath});assert.equal((await mobileInstitutionSubmissionFile(req())).status,404);assert.equal(state.downloadCount,0);}});
test('metadata may change during download: response must fail closed',async()=>{init({role:'teacher',profile:teacher});state.after=()=>{state.allow=false};const r=await mobileInstitutionSubmissionFile(req());assert.equal(r.status,404);assert.equal(state.downloadCount,1);});
test('unsupported bytes, raw paths and unknown query keys are rejected',async()=>{init({downloadType:'html'});assert.equal((await mobileInstitutionSubmissionFile(req())).status,415);init();assert.equal((await mobileInstitutionSubmissionFile(req({path:filepath}))).status,400);assert.equal(state.downloadCount,0);
assert.equal(approvedAttachmentMime(new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,0]),'a.png'),'image/png');
assert.equal(approvedAttachmentMime(new Uint8Array([82,73,70,70,0,0,0,0,87,69,66,80]),'a.webp'),'image/webp');
assert.equal(approvedAttachmentMime(new Uint8Array([255,216,255,0,0,0,0,0,0,0,0,0]),'a.jpg'),'image/jpeg');
assert.equal(approvedAttachmentMime(new Uint8Array(1024*1024*10+1),'a.png'),null);
});
