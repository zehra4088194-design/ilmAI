// @vitest-environment node
import { beforeEach,describe,expect,it,vi } from 'vitest';
import { NextRequest } from 'next/server';
const m=vi.hoisted(()=>({userId:'00000000-0000-4000-8000-000000000001' as string|null,profile:{role:'student',grade_level:'GRADE_11',education_level:'college',is_profile_complete:true},
 access:vi.fn(),rpc:vi.fn(), from:vi.fn(),eq:vi.fn(),profileEq:vi.fn(),bank:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.userId?{id:m.userId}:null},error:null})},
 from:()=>({select:()=>({eq:(key:string,id:string)=>{m.profileEq(key,id);return {maybeSingle:async()=>({data:m.profile,error:null})}}})})})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({rpc:m.rpc,from:m.from})}));
vi.mock('@/lib/entry-test/bank.server',()=>({entryBank:m.bank}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
import {GET,POST} from './route';
const attemptId='00000000-0000-4000-8000-000000000002';
const question={id:'private-id',subject:'math',grade:11,chapter:'Chapter',topicId:'topic-id',stem:'2 + 2?',options:['1','4','3','2'],correctIndex:1,explanation:'Private solution',source:'Private source'};
const attempt={id:attemptId,mode:'practice',subject:'math',combination:null,topic:null,version:'uet-ecat-2026',status:'in_progress',revision:1,started_at:'2026-01-01',deadline_at:null,completed_at:null,questions:[question],answers:{'0':1},score:null,correct_count:null,incorrect_count:null,skipped_count:null};
const get=(query='')=>new NextRequest('https://study.invalid/api/entry-test'+query);
const post=(body:unknown,headers={})=>new NextRequest('https://study.invalid/api/entry-test',{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json',...headers}});
beforeEach(()=>{
 vi.clearAllMocks();m.userId='00000000-0000-4000-8000-000000000001';m.profile={role:'student',grade_level:'GRADE_11',education_level:'college',is_profile_complete:true};
 m.access.mockResolvedValue('eligible');
 m.rpc.mockResolvedValue({data:attempt,error:null});
 m.bank.mockResolvedValue({pool:Array.from({length:5},(_,i)=>({...question,id:'q'+i,stem:'Question '+i})),textbookBankEnabled:true,passageGroups:[]});
 m.from.mockImplementation(()=>{const chain:any={select:()=>chain,eq:(k:string,v:string)=>{m.eq(k,v);return chain;},maybeSingle:async()=>({data:null,error:null}),order:()=>chain,limit:async()=>({data:[],error:null})};return chain;});
});
describe('dedicated entry-test API ownership and disclosure',()=>{
 it('denies anonymous, nonstudent and incomplete profiles before entry data access',async()=>{
   m.userId=null;expect((await GET(get())).status).toBe(401);
   m.userId='student';
   for(const role of ['teacher','parent','principal','admin']){m.profile.role=role;expect((await GET(get())).status).toBe(403);}
   m.profile.role='student';m.profile.is_profile_complete=false;expect((await GET(get())).status).toBe(403);
   expect(m.access).not.toHaveBeenCalled();expect(m.rpc).not.toHaveBeenCalled();
 });
 it('allows every complete student grade and university without changing profile',async()=>{
   m.rpc.mockResolvedValue({data:{completed:0},error:null});
   for(const profile of [{grade_level:'GRADE_9',education_level:'school'},{grade_level:'GRADE_10',education_level:'school'},{grade_level:'',education_level:'university'},{grade_level:'GRADE_1',education_level:'school'}]){
    m.profile={...m.profile,...profile};expect((await GET(get())).status).toBe(200);
   }
   expect(m.access).toHaveBeenCalledWith(m.userId);
 });
 it('fails closed for staff membership or unavailable authoritative check',async()=>{
   m.access.mockResolvedValue('denied');
   expect((await GET(get())).status).toBe(403);
   expect((await POST(post({action:'practice',subject:'math',topic:null,count:5}))).status).toBe(403);
   m.access.mockResolvedValue('unavailable');expect((await GET(get())).status).toBe(503);
   expect(m.rpc).not.toHaveBeenCalled();expect(m.from).not.toHaveBeenCalled();
 });
 it('never takes owner identity from client',async()=>{
   const r=await POST(post({action:'answer',id:attemptId,revision:0,index:0,option:1,ownerId:'victim'}));
   expect(r.status).toBe(400);expect(m.rpc).not.toHaveBeenCalled();
 });
 it('rejects cross-site state changes',async()=>{
   expect((await POST(post({action:'submit',id:attemptId,revision:0},{'sec-fetch-site':'cross-site'}))).status).toBe(403);
   expect(m.rpc).not.toHaveBeenCalled();
 });
 it('projects only public fields for resumed attempt and uses signed-in owner',async()=>{
   const r=await GET(get('?action=attempt&id='+attemptId));expect(r.status).toBe(200);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_mutate',expect.objectContaining({p_owner:m.userId,p_attempt:attemptId,p_action:'resume'}));
   const data=await r.json();expect(data.attempt.questions[0]).toEqual({subject:'math',grade:11,chapter:'Chapter',stem:'2 + 2?',options:['1','4','3','2']});
   expect(JSON.stringify(data)).not.toContain('Private solution');expect(JSON.stringify(data)).not.toContain('private-id');
   expect(r.headers.get('Cache-Control')).toContain('no-store');
 });
 it('scopes every history and active query by owner, and calls only entry-specific progress',async()=>{
   m.rpc.mockResolvedValue({data:{completed:0},error:null});
   const r=await GET(get());expect(r.status).toBe(200);
   expect(m.from.mock.calls.every(([table])=>table==='entry_test_attempts')).toBe(true);
   expect(m.eq.mock.calls.filter(([k,v])=>k==='owner_id'&&v===m.userId)).toHaveLength(2);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_progress',{p_owner:m.userId});
   expect(JSON.stringify(await r.json())).not.toContain('correctIndex');
 });
 it('submits answers using only service owner, exact revision; conflict explicit',async()=>{
   m.rpc.mockResolvedValue({data:null,error:{message:'entry_test_conflict'}});
   const r=await POST(post({action:'answer',id:attemptId,revision:7,index:3,option:0}));
   expect(r.status).toBe(409);expect(m.rpc).toHaveBeenCalledWith('entry_test_mutate',{p_owner:m.userId,p_attempt:attemptId,p_action:'answer',p_revision:7,p_index:3,p_option:0});
 });
 it('starts only server-selected pool and does not transmit correct keys',async()=>{
   const r=await POST(post({action:'practice',subject:'math',topic:null,count:5}));expect(r.status).toBe(200);
   expect(m.rpc).toHaveBeenCalledWith('entry_test_start',expect.objectContaining({p_owner:m.userId,p_questions:expect.arrayContaining([expect.objectContaining({correctIndex:1})])}));
   expect(JSON.stringify(await r.json())).not.toContain('correctIndex');
 });
 it('does not start a mock from standalone English drills',async()=>{
   const r=await POST(post({action:'mock',combination:'math-physics-chemistry'}));expect(r.status).toBe(409);
   expect((await r.json()).error).toContain('comprehension passage');expect(m.rpc).not.toHaveBeenCalled();
 });
 it('reveals answers after completed result only',async()=>{
   m.rpc.mockResolvedValue({data:{...attempt,status:'completed',score:1,correct_count:1,incorrect_count:0,skipped_count:0},error:null});
   const r=await POST(post({action:'submit',id:attemptId,revision:1}));expect(r.status).toBe(200);
   expect((await r.json()).attempt.questions[0]).toMatchObject({correctIndex:1,explanation:'Private solution'});
 });
});

describe('server-authoritative mock duration',()=>{
 const combination='math-physics-chemistry';
 beforeEach(()=>{
 const pool=['math','physics','chemistry'].flatMap(subject=>Array.from({length:30},(_,i)=>({...question,subject,id:subject+i,stem:subject+' unique stem '+i,topicId:subject+'-topic'})));
 const passage=Array.from({length:10},(_,i)=>({...question,subject:'english',id:'english'+i,stem:'English unique '+i,passageId:'p',passagePosition:i+1,passageText:'A synthetic passage used only for disposable API verification. '.repeat(2),passageSource:'Fixture'}));
 m.bank.mockResolvedValue({pool,textbookBankEnabled:true,passageGroups:[passage]});
 });
 it.each([undefined,100])('retains original RPC for official timing %s',async(durationMinutes)=>{
 expect((await POST(post({action:'mock',combination,durationMinutes}))).status).toBe(200);
 expect(m.rpc).toHaveBeenCalledWith('entry_test_start',expect.objectContaining({p_owner:m.userId,p_mode:'mock',p_questions:expect.any(Array)}));
 expect(m.rpc.mock.calls[0][1].p_questions).toHaveLength(100);
 });
 it.each([45,180,null])('delegates explicit duration %s to persisted timing RPC',async(durationMinutes)=>{
 expect((await POST(post({action:'mock',combination,durationMinutes}))).status).toBe(200);
 expect(m.rpc).toHaveBeenCalledWith('entry_test_start_with_timing',expect.objectContaining({p_owner:m.userId,p_mode:'mock',p_duration_minutes:durationMinutes}));
 });
 it.each([0,1441,-1,1.5,'45'])('rejects invalid duration %s',async(durationMinutes)=>{
 expect((await POST(post({action:'mock',combination,durationMinutes}))).status).toBe(400);
 expect(m.rpc).not.toHaveBeenCalled();
 });
 it('resumes an existing official attempt without changing timing',async()=>{
 const deadline='2026-01-01T01:40:00Z';
 m.rpc.mockResolvedValue({data:{...attempt,mode:'mock',deadline_at:deadline},error:null});
 m.from.mockImplementation(()=>{const chain:any={select:()=>chain,eq:()=>chain,maybeSingle:async()=>({data:{id:attemptId},error:null})};return chain;});
 const result=await POST(post({action:'mock',combination,durationMinutes:null}));
 expect(result.status).toBe(200);expect((await result.json()).attempt.deadline_at).toBe(deadline);
 expect(m.rpc).toHaveBeenCalledTimes(1);expect(m.rpc.mock.calls[0][0]).toBe('entry_test_mutate');
 });
});
