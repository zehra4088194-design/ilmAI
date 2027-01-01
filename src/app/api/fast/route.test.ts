// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({user:'00000000-0000-4000-8000-000000000001' as string|null,access:vi.fn(),rpc:vi.fn(),from:vi.fn(),bank:vi.fn(),catalogue:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.user?{id:m.user}:null},error:null})}})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc:m.rpc,from:m.from})}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
vi.mock('@/lib/fast/bank.server',()=>({entryBank:m.bank,entryCatalogue:m.catalogue}));
import {GET,POST} from './route';import {getCombination} from '@/lib/fast/official';
const id='00000000-0000-4000-8000-000000000002';
function fixture(v:string){return getCombination(v)!.requirements.flatMap(r=>Array.from({length:r.quota},(_,i)=>({id:r.subject+'-'+r.chapter+'-'+i,subject:r.subject,chapter:r.chapter||'Fixture',topicId:'11:'+(r.chapter||'Fixture').toLowerCase(),grade:11,stem:r.subject+' '+r.chapter+' unique item '+i,options:['one','two','three','four'],correctIndex:0,explanation:'Fixture only',source:'Synthetic fixture',difficulty:'easy'})));}
const attempt={id,mode:'mock',subject:null,combination:'fast-computing-engineering',topic:null,version:'fast-nu-2027-practice',status:'in_progress',revision:0,started_at:'2026-01-01',deadline_at:null,completed_at:null,questions:fixture('fast-computing-engineering'),answers:{},score:null,correct_count:null,incorrect_count:null,skipped_count:null};
const post=(body:unknown)=>new NextRequest('https://study.invalid/api/fast',{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'}});
const get=(s='')=>new NextRequest('https://study.invalid/api/fast'+s);
beforeEach(()=>{vi.clearAllMocks();m.user='00000000-0000-4000-8000-000000000001';m.access.mockResolvedValue('eligible');m.rpc.mockResolvedValue({data:attempt,error:null});m.bank.mockImplementation(async(_owner,_mode,v)=>({pool:fixture(v||'fast-computing-engineering')}));m.catalogue.mockResolvedValue({topics:[],counts:{}});m.from.mockImplementation(()=>{const chain:any={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:null,error:null}),order:()=>chain,limit:async()=>({data:[],error:null})};return chain;});});
describe('FAST API isolated owner-scoped attempts',()=>{
 it('denies anonymous, teacher and unavailable eligibility',async()=>{m.user=null;expect((await GET(get())).status).toBe(401);m.user='student';m.access.mockResolvedValue('denied');expect((await POST(post({action:'mock',combination:'fast-computing-engineering'}))).status).toBe(403);m.access.mockResolvedValue('unavailable');expect((await GET(get())).status).toBe(503);expect(m.rpc).not.toHaveBeenCalled();});
 it.each([undefined,120,45,180,null])('persists timing %s and never exposes keys',async(durationMinutes)=>{const response=await POST(post({action:'mock',combination:'fast-computing-engineering',durationMinutes}));expect(response.status).toBe(200);expect(m.rpc).toHaveBeenCalledWith('fast_start',expect.objectContaining({p_owner:m.user,p_combination:'fast-computing-engineering',p_duration_minutes:durationMinutes??null}));expect(m.rpc.mock.calls[0][1].p_questions).toHaveLength(100);expect(JSON.stringify(await response.json())).not.toContain('correctIndex');});
 it.each(['nat-ia','mdcat','fast-unknown'])('rejects invalid combination %s',async(combination)=>{expect((await POST(post({action:'mock',combination}))).status).toBe(400);expect(m.rpc).not.toHaveBeenCalled();});
 it('supports both tracks and selectable exact editorial count',async()=>{
 const combination='fast-business';expect((await POST(post({action:'mock',combination}))).status).toBe(200);expect(m.bank).toHaveBeenCalledWith(m.user,'mock',combination,null,null,85);
 expect((await POST(post({action:'mock',combination,mockCount:34}))).status).toBe(200);expect(m.rpc).toHaveBeenLastCalledWith('fast_start',expect.objectContaining({p_questions:expect.any(Array),p_duration_minutes:null}));expect(m.rpc.mock.calls.at(-1)![1].p_questions).toHaveLength(34);
 expect((await POST(post({action:'mock',combination,mockCount:100}))).status).toBe(400);
 });
 it('never accepts invalid duration, owner injection or out of range answer',async()=>{for(const body of [{action:'mock',combination:'fast-computing-engineering',durationMinutes:0},{action:'mock',combination:'fast-computing-engineering',durationMinutes:1441},{action:'mock',combination:'fast-computing-engineering',ownerId:'victim'},{action:'answer',id,revision:0,index:100,option:0}])expect((await POST(post(body))).status).toBe(400);expect(m.rpc).not.toHaveBeenCalled();});
 it('resume and answer use only net RPC and owner',async()=>{expect((await GET(get('?action=attempt&id='+id))).status).toBe(200);expect(m.rpc).toHaveBeenCalledWith('fast_mutate',expect.objectContaining({p_owner:m.user,p_action:'resume'}));expect((await POST(post({action:'answer',id,revision:0,index:1,option:2}))).status).toBe(200);expect(m.rpc).toHaveBeenCalledWith('fast_mutate',expect.objectContaining({p_owner:m.user,p_action:'answer',p_index:1,p_option:2}));});
});
