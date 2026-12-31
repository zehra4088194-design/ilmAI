// @vitest-environment node
import {test} from 'vitest';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../package.json',import.meta.url));
const ts=require('typescript'),{z}=require('zod');
const source=await fs.readFile(new URL('../../src/app/api/mobile/curriculum-test/route.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const U='11111111-1111-4111-8111-111111111111',N='22222222-2222-4222-8222-222222222222',A='33333333-3333-4333-8333-333333333333',Q='44444444-4444-4444-8444-444444444444';
const request=(body,headers={})=>{
 const raw=JSON.stringify(body);const r=new Request('https://study.test/api/mobile/curriculum-test',{method:'POST',body:raw,headers:{Authorization:'Bearer owner','Content-Type':'application/json','Content-Length':String(Buffer.byteLength(raw)),...headers}});r.nextUrl=new URL(r.url);return r;
};
const probe=(id=N,headers={})=>{const r=new Request('https://study.test/api/mobile/curriculum-test?node_id='+id,{headers:{Authorization:'Bearer owner',...headers}});r.nextUrl=new URL(r.url);return r;};
const valid={action:'start',node_id:N,request_id:A,count:10,types:['mcq']};
const publicAttempt={attempt_id:A,status:'in_progress',node:{id:N,title:'Test',number:null},questions:[{id:Q,question_type:'mcq',exact_text:'Question',options:[{id:'0',text:'a'},{id:'1',text:'b'}],marks:1,difficulty:null,source_page:null}]};
function fixture({authed=true,role='student',exempt=false,feature=true,legacy=true,result=publicAttempt,rpcError=false}={}){
 const calls=[];
 const modules={
  'next/server':{},zod:{z},
  '@/lib/supabase/mobile-context':{authenticateMobile:async()=>authed?{user:{id:U,is_anonymous:false},client:{}}:null,mobileJson:(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})},
  '@/lib/supabase/student-profile-completion':{getStudentCompletionState:async()=>({status:'complete',profile:{role},exempt})},
  '@/lib/supabase/service':{createServiceClient:()=>({rpc:async(name,args)=>{calls.push({name,args});return rpcError?{error:{code:'PGRST202'},data:null}:{data:result,error:null};}})},
  '@/lib/features/curriculum':{isCurriculumEnabled:async()=>feature},
  '@/lib/syllabus/legacy-access':{legacyQuestionAccessAllowed:async()=>legacy},
 };
 const exports={};vm.runInNewContext(compiled,{exports,require:m=>modules[m],Response,Request,TextEncoder,Number,JSON});
 return {route:exports,calls};
}
test('capability requires native student bearer, actual feature gate, stock, and RPC readiness',async()=>{
 for(const opts of [{feature:false},{legacy:false},{authed:false},{role:'teacher'},{exempt:true}]){
  const f=fixture(opts);const result=await f.route.GET(probe());assert.deepEqual(await result.json(),{available:false});assert.equal(f.calls.length,0);
 }
 const missing=fixture({rpcError:true});assert.deepEqual(await(await missing.route.GET(probe())).json(),{available:false});
 const ready=fixture({result:true});assert.deepEqual(await(await ready.route.GET(probe())).json(),{available:true});
 assert.deepEqual(JSON.parse(JSON.stringify(ready.calls)),[{name:'mobile_curriculum_test_available',args:{p_user:U,p_node:N}}]);
});
test('reject unknown fields, cookie/cross-site, malicious answer ids and no bearer before RPC',async()=>{
 for(const [body,headers] of [
  [{...valid,user_id:'attacker'},{}],
  [{...valid,types:['short']},{}],
  [valid,{Cookie:'x=1'}],
  [valid,{'sec-fetch-site':'cross-site'}],
  [valid,{'content-type':'text/plain'}],
  [valid,{'content-length':'90000'}],
  [{action:'submit',node_id:N,attempt_id:A,answers:{[Q]:'9'}},{}],
 ]){const f=fixture();const r=await f.route.POST(request(body,headers));assert.ok(r.status>=400,JSON.stringify({body,headers,status:r.status}));assert.equal(f.calls.length,0);}
 const denied=fixture({authed:false});assert.equal((await denied.route.POST(request(valid))).status,401);
});
test('safe start returns only declared public DTO and maps owner from verified session',async()=>{
 const f=fixture();const r=await f.route.POST(request(valid));assert.equal(r.status,200);assert.deepEqual(await r.json(),publicAttempt);
 assert.deepEqual(JSON.parse(JSON.stringify(f.calls)),[{name:'mobile_curriculum_test_start',args:{p_user:U,p_node:N,p_request:A,p_count:10,p_types:['mcq']}}]);
 const leaked=fixture({result:{...publicAttempt,questions:[{...publicAttempt.questions[0],correct_option_id:'0'}]}});
 const denied=await leaked.route.POST(request(valid));assert.equal(denied.status,503);assert.ok(!(await denied.text()).includes('correct_option_id'));
});
test('submit forwards answers only; completed result is validated; conflict and unavailable paths sanitized',async()=>{
 const payload={action:'submit',node_id:N,attempt_id:A,answers:{[Q]:'0'}};
 const complete={attempt_id:A,status:'completed',result:{score:1,total_marks:1,percentage:100,correct_count:1,mcq_total:1}};
 const f=fixture({result:complete});const r=await f.route.POST(request(payload));assert.deepEqual(await r.json(),complete);
 assert.deepEqual(JSON.parse(JSON.stringify(f.calls)),[{name:'mobile_curriculum_test_submit',args:{p_user:U,p_node:N,p_attempt:A,p_answers:{[Q]:'0'}}}]);
 for(const [code,status] of [['not_found',404],['already_completed',409],['invalid_answers',400]]){const f=fixture({result:{code}});assert.equal((await f.route.POST(request(payload))).status,status);}
 const noSchema=fixture({rpcError:true});assert.equal((await noSchema.route.POST(request(payload))).status,503);
});
