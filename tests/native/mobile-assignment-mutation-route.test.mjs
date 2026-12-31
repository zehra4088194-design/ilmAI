// @vitest-environment node
import {test} from 'vitest';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(fileURLToPath(new URL('.',import.meta.url)),'../../'),ts=require(path.join(root,'node_modules/typescript'));
const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/lib/mobile-assignment-mutations.ts'),'utf8'),{compilerOptions:{module:1,target:9}}).outputText;
const id='10000000-0000-4000-8000-000000000001',org='20000000-0000-4000-8000-000000000001',section='30000000-0000-4000-8000-000000000001',assignment='40000000-0000-4000-8000-000000000001',sub='50000000-0000-4000-8000-000000000001';
const scope={kind:'school',org,section,assignment},revision='2026-01-01T00:00:00+00:00';
let state;
function init(p={}){state={auth:true,guest:false,complete:true,role:'student',cap:{uploadAvailable:true,gradingAvailable:true},rpcError:null,lookupError:null,reference:false,uploads:[],deletes:[],calls:[],...p};}
function chain(table){const q={select:()=>q,eq:()=>q,limit:async()=>({data:state.reference?[{id:sub}]:[],error:state.lookupError}),maybeSingle:async()=>({data:{title:'Example',created_by:id}})};return q;}
const db={rpc:async(name,args)=>{state.calls.push({name,args});
 if(name==='native_assignment_mutation_capabilities')return {data:state.cap,error:state.capError};
 if(state.rpcError)return {data:null,error:{code:state.rpcError}};
 return {data:name.includes('submit')?{submissionId:sub,submittedAt:revision}:{submissionId:sub,updatedAt:revision,gradedAt:revision},error:null};
},from:chain,storage:{from:b=>({upload:async(p,bytes,opts)=>{assert.equal(b,'institution-assignment-submissions');state.uploads.push({p,bytes,opts});return {error:state.uploadError};}})}};
const fake={exports:{}};new Function('require','module','exports',code)(n=>{
 if(n==='server-only')return {};
 if(n==='zod')return require(path.join(root,'node_modules/zod'));
 if(n==='node:crypto')return require(n);
 if(n==='@/lib/supabase/mobile-context')return {authenticateMobile:async()=>state.auth?{client:db,user:{id,is_anonymous:state.guest}}:null,mobileJson:(b,status)=>Response.json(b,{status,headers:{'Cache-Control':'private, no-store'}})};
 if(n==='@/lib/supabase/student-profile-completion')return {getStudentCompletionState:async()=>({status:state.complete?'complete':'required'})};
 if(n==='@/lib/supabase/service')return {createServiceClient:()=>({storage:{from:()=>({remove:async paths=>{state.deletes.push(...paths);return {error:null}}})}})};
 if(n==='@/lib/school-erp/access')return {getSchoolContext:async()=>({organization:{id:org},membership:{member_role:state.role}}),hasSchoolModule:()=>true,hasSchoolPermission:()=>true};
 if(n==='@/lib/college-erp/access')return {getCollegeContext:async()=>({organization:{id:org},membership:{member_role:state.role}}),hasCollegeModule:()=>true,hasCollegePermission:()=>true};
 if(n==='@/lib/notifications/preferences')return {createNotificationsIfEnabled:async()=>{}};
 if(n==='@/lib/mobile-institution-submission-file')return {approvedAttachmentMime:(bytes,p)=>p.endsWith('.pdf')&&Buffer.from(bytes).toString().startsWith('%PDF-')?'application/pdf':null};
 throw Error(n);
},fake,fake.exports);
const {nativeAssignmentCapabilities:cap,nativeAssignmentUpload:upload,nativeAssignmentGrade:grade}=fake.exports;
function reqCap(extra={}){return new Request('https://study.invalid/api/mobile/institution-submission-capabilities?'+new URLSearchParams(scope),{headers:{...extra}});}
function reqUpload(text='%PDF-1.7 test data',consent='true',extra={},kind='school'){const form=new FormData();for(const [k,v] of Object.entries({...scope,kind}))form.set(k,v);form.set('file',new File([text],'arbitrary-name.pdf',{type:'application/pdf'}));form.set('consent',consent);form.set('text','answer');return new Request('https://study.invalid/upload',{method:'POST',body:form,headers:{'Content-Length':'1024',...extra}});}
function reqGrade(p={},extra={}){const body=JSON.stringify({...scope,submission:sub,expectedUpdatedAt:revision,marks:7,feedback:'Good',...p});return new Request('https://study.invalid/grade',{method:'POST',body,headers:{'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body)),...extra}});}
test('capabilities fail closed before RPC installed, exact role only',async()=>{init({capError:{code:'PGRST202'}});assert.deepEqual(await (await cap(reqCap())).json(),{uploadAvailable:false,gradingAvailable:false});init();assert.deepEqual(await (await cap(reqCap())).json(),{uploadAvailable:true,gradingAvailable:false});init({role:'teacher'});assert.deepEqual(await (await cap(reqCap())).json(),{uploadAvailable:false,gradingAvailable:true});init({role:'parent'});assert.deepEqual(await (await cap(reqCap())).json(),{uploadAvailable:false,gradingAvailable:false});});
test('consent, magic, cap and role reject before storage; authenticated native only',async()=>{init();assert.equal((await upload(reqUpload('fake file contents'))).status,415);assert.equal((await upload(reqUpload('%PDF-1.7 test data','false'))).status,400);assert.equal((await upload(reqUpload('%PDF-1.7 test data','true',{'Content-Length':'20000000'}))).status,413);assert.equal((await upload(reqUpload('%PDF-1.7 test data','true',{cookie:'abc'}))).status,401);state.role='teacher';assert.equal((await upload(reqUpload())).status,409);assert.equal(state.uploads.length,0);});
test('first attachment uses owner UUID random immutable path and atomic RPC for school and college',async()=>{for(const kind of ['school','college']){init();const r=await upload(reqUpload('%PDF-1.7 test data','true',{},kind));assert.equal(r.status,200);assert.deepEqual(await r.json(),{submitted:true,submissionId:sub,submittedAt:revision});assert.equal(state.uploads.length,1);const u=state.uploads[0];assert.match(u.p,new RegExp('^'+id+'/[0-9a-f-]{36}\\.pdf$'));assert.equal(u.opts.upsert,false);const call=state.calls.find(c=>c.name==='native_assignment_submit_attachment');assert.deepEqual(call.args,{p_kind:kind,p_org:org,p_section:section,p_assignment:assignment,p_path:u.p,p_text:'answer'});assert.equal(state.deletes.length,0);}});
test('definite rejected fresh object cleanup only when no own reference; ambiguous response stays',async()=>{init({rpcError:'23505'});assert.equal((await upload(reqUpload())).status,409);assert.deepEqual(state.deletes,[state.uploads[0].p]);init({rpcError:'23505',reference:true});assert.equal((await upload(reqUpload())).status,409);assert.equal(state.deletes.length,0);init({rpcError:'XX000'});assert.equal((await upload(reqUpload())).status,503);assert.equal(state.deletes.length,0);});
test('grade authoritative scope, exact revision, no user spoof, stale not success',async()=>{init();assert.equal((await grade(reqGrade())).status,403);assert.equal(state.calls.some(c=>c.name==='native_assignment_grade'),false);init({role:'teacher'});assert.equal((await grade(reqGrade({ownerId:id}))).status,400);const r=await grade(reqGrade());assert.equal(r.status,200);assert.deepEqual(await r.json(),{graded:true,submissionId:sub,updatedAt:revision,gradedAt:revision});assert.deepEqual(state.calls.find(c=>c.name==='native_assignment_grade').args,{p_kind:'school',p_org:org,p_section:section,p_assignment:assignment,p_submission:sub,p_expected_updated_at:revision,p_marks:7,p_feedback:'Good'});state.rpcError='40001';assert.equal((await grade(reqGrade())).status,409);});

