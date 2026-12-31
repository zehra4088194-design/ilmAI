// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({admin:{id:'actor'} as {id:string}|null,rpc:vi.fn(),from:vi.fn()}));
vi.mock('@/lib/admin/auth',()=>({requireAdminUser:async()=>m.admin}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc:m.rpc,from:m.from})}));
import {GET,POST} from './route';
const req=(body:unknown,headers={})=>new NextRequest('https://study.invalid/api/admin/entry-test',{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)});
const fixture={subject:'math',grade:11,chapter:'Test',stem:'Synthetic test stem?',options:['Fixture A','Fixture B','Fixture C','Fixture D'],correctIndex:0,explanation:'Synthetic explanation',source:'Synthetic source',rights:'original',rightsEvidence:'Authored for fixtures only'};
beforeEach(()=>{vi.clearAllMocks();m.admin={id:'actor'};m.rpc.mockResolvedValue({data:{valid:true,errors:[]},error:null});});
describe('entry-only admin API',()=>{
 it('denies nonadmins before making service calls',async()=>{
   m.admin=null;expect((await GET(new NextRequest('https://study.invalid/api/admin/entry-test'))).status).toBe(403);
   expect((await POST(req({action:'stage',label:'test',items:[fixture],rightsConfirmed:true}))).status).toBe(403);
   expect(m.rpc).not.toHaveBeenCalled();expect(m.from).not.toHaveBeenCalled();
 });
 it('validation calls read-only validator, never stage/activate',async()=>{
   expect((await POST(req({action:'validate',items:[fixture]}))).status).toBe(200);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_admin_validate',{p_items:[fixture],p_exclude_batch:null});
 });
 it('requires rights affirmation before staging',async()=>{
   expect((await POST(req({action:'stage',label:'test',items:[fixture],rightsConfirmed:false}))).status).toBe(400);
   expect(m.rpc).not.toHaveBeenCalled();
   expect((await POST(req({action:'stage',label:'test',items:[fixture],rightsConfirmed:true}))).status).toBe(201);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_admin_stage',{p_actor:'actor',p_label:'test',p_items:[fixture]});
 });
 it('requires explicit review decision and exact expected count',async()=>{
   const data={action:'review',batchId:'00000000-0000-4000-8000-000000000002',decision:'approved',expectedCount:1,note:'Test review note'};
   expect((await POST(req({...data,reviewConfirmed:false}))).status).toBe(400);
   expect(m.rpc).not.toHaveBeenCalled();
   expect((await POST(req({...data,reviewConfirmed:true,p_actor:'spoof'}))).status).toBe(400);
   expect(m.rpc).not.toHaveBeenCalled();
   expect((await POST(req({...data,reviewConfirmed:true}))).status).toBe(200);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_admin_review',{p_actor:'actor',p_batch:data.batchId,p_decision:'approved',p_expected_count:1,p_note:data.note});
 });
 it('does not permit cross-site/same-site or enormous uploads',async()=>{
   expect((await POST(req({action:'validate',items:[fixture]},{'sec-fetch-site':'cross-site'}))).status).toBe(403);
   expect((await POST(req({action:'validate',items:[fixture]},{'sec-fetch-site':'same-site'}))).status).toBe(403);
   expect((await POST(req({action:'validate',items:[fixture]},{'content-length':'650001'}))).status).toBe(413);
   expect(m.rpc).not.toHaveBeenCalled();
 });
 it('validates and stages only complete passage groups through dedicated RPCs',async()=>{
   const passage={text:'Synthetic paragraph placeholder only for coherence testing. '.repeat(3).trim(),source:'Synthetic fixture source',rights:'original',rightsEvidence:'Authored for disposable local tests'};
   const items=Array.from({length:10},(_,i)=>({...fixture,subject:'english',stem:'According to the passage, synthetic item '+i+'?'}));
   expect((await POST(req({action:'validate',items:items.slice(0,9),passage}))).status).toBe(422);
   expect(m.rpc).not.toHaveBeenCalled();
   expect((await POST(req({action:'validate',items,passage}))).status).toBe(200);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_admin_validate_passage',{p_items:items,p_passage:passage,p_exclude_batch:null});
   expect((await POST(req({action:'stage',label:'Synthetic group',items,passage,rightsConfirmed:true}))).status).toBe(201);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_admin_stage_passage',{p_actor:'actor',p_label:'Synthetic group',p_items:items,p_passage:passage});
 });
 it('passes machine duplicate errors to admin without raw keys',async()=>{
  m.rpc.mockResolvedValue({data:{valid:false,errors:[{row:1,code:'duplicate_existing'}]},error:null});
  const r=await POST(req({action:'validate',items:[fixture]}));expect(r.status).toBe(422);
  expect(await r.json()).toEqual({valid:false,errors:[{row:1,code:'duplicate_existing'}]});
 });
});
