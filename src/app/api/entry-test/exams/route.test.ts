// @vitest-environment node
import {beforeEach,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({user:'student' as string|null,access:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.user?{id:m.user}:null},error:null})}})}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
import {GET} from './route';
import {NextRequest} from 'next/server';
beforeEach(()=>{m.user='student';m.access.mockResolvedValue('eligible');});
it('authenticated registry advertises only tested, known versioned adapters and exact quotas',async()=>{
 const legacy=await GET();expect((await legacy.json()).exams.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net']);
 const r=await GET(new NextRequest('https://study.invalid/api/entry-test/exams?schema=2'));expect(r.status).toBe(200);expect(r.headers.get('Cache-Control')).toContain('no-store');
 const {exams}=await r.json();expect(exams.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net','fast']);
 const net=exams[3];expect(net.action).toBe('entry-net');expect(net.questions).toBe(200);expect(net.durationSeconds).toBe(10800);expect(net.combinations).toHaveLength(5);
 for(const c of net.combinations)expect(c.requirements.reduce((sum:number,x:{quota:number})=>sum+x.quota,0)).toBe(200);
 const v3=await GET(new NextRequest('https://study.invalid/api/entry-test/exams?schema=3'));const {exams:all}=await v3.json();expect(all.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net','fast','usat']);expect(all[5]).toMatchObject({questions:75,durationSeconds:6000,essayMinutes:40,essayMarks:25});for(const c of all[5].combinations)expect(c.requirements.reduce((sum:number,x:{quota:number})=>sum+x.quota,0)).toBe(75);
 const v4=await GET(new NextRequest('https://study.invalid/api/entry-test/exams?schema=4'));const {exams:withLat}=await v4.json();expect(withLat.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net','fast','usat','lat']);expect(withLat[6]).toMatchObject({questions:75,durationSeconds:6000,essayMinutes:40,essayMarks:25,essayMaxWords:200});expect(withLat[6].combinations[0].requirements.map((x:any)=>x.quota)).toEqual([20,20,10,10,5,10]);
 const v5=await GET(new NextRequest('https://study.invalid/api/entry-test/exams?schema=5'));const {exams:withGiki}=await v5.json();expect(withGiki.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net','fast','usat','lat','giki']);expect(withGiki[7]).toMatchObject({editorial:true,officialTiming:false,essaySeparate:false});expect(withGiki[7].combinations.map((x:any)=>[x.defaultCount,x.defaultDurationMinutes])).toEqual([[80,120],[60,null]]);
 const fast=exams[4];expect(fast).toMatchObject({action:'entry-fast',editorial:true,officialTiming:false,durationSeconds:0,marksIncorrect:-.25,calculatorAllowed:false,essaySeparate:true});expect(fast.combinations.map((c:any)=>c.defaultCount)).toEqual([100,85]);
});
it('registry requires verified student',async()=>{m.user=null;expect((await GET()).status).toBe(401);m.user='teacher';m.access.mockResolvedValue('denied');expect((await GET()).status).toBe(403);m.access.mockResolvedValue('unavailable');expect((await GET()).status).toBe(503);});

it('schema6 adds PIEAS official four patterns without breaking schema5',async()=>{const res=await GET(new NextRequest('https://study.invalid/api/entry-test/exams?schema=6'));const {exams}=await res.json();expect(exams.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net','fast','usat','lat','giki','pieas']);expect(exams[8]).toMatchObject({questions:100,durationSeconds:10800,marksIncorrect:0,editorial:false,officialTiming:true});expect(exams[8].combinations).toHaveLength(4);for(const c of exams[8].combinations)expect(c.requirements.reduce((sum:number,x:any)=>sum+x.quota,0)).toEqual(100);});

it('schema7 appends IBA editorial mock without changing schema6',async()=>{const res=await GET(new NextRequest('https://study.invalid/api/entry-test/exams?schema=7'));const {exams}=await res.json();expect(exams.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net','fast','usat','lat','giki','pieas','iba']);expect(exams[9]).toMatchObject({questions:100,durationSeconds:0,marksIncorrect:0,editorial:true,officialTiming:false});expect(exams[9].combinations[0]).toMatchObject({defaultCount:100,defaultDurationMinutes:null});expect(exams[9].combinations[0].requirements.map((r:any)=>r.quota)).toEqual([21,21,9,9,10,10,10,10]);});
