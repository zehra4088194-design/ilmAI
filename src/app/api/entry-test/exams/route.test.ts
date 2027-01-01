// @vitest-environment node
import {beforeEach,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({user:'student' as string|null,access:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.user?{id:m.user}:null},error:null})}})}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
import {GET} from './route';
beforeEach(()=>{m.user='student';m.access.mockResolvedValue('eligible');});
it('authenticated registry advertises only tested, known versioned adapters and exact quotas',async()=>{
 const r=await GET();expect(r.status).toBe(200);expect(r.headers.get('Cache-Control')).toContain('no-store');
 const {exams}=await r.json();expect(exams.map((x:any)=>x.examCode)).toEqual(['ecat','mdcat','nat','net']);
 const net=exams[3];expect(net.action).toBe('entry-net');expect(net.questions).toBe(200);expect(net.durationSeconds).toBe(10800);expect(net.combinations).toHaveLength(5);
 for(const c of net.combinations)expect(c.requirements.reduce((sum:number,x:{quota:number})=>sum+x.quota,0)).toBe(200);
});
it('registry requires verified student',async()=>{m.user=null;expect((await GET()).status).toBe(401);m.user='teacher';m.access.mockResolvedValue('denied');expect((await GET()).status).toBe(403);m.access.mockResolvedValue('unavailable');expect((await GET()).status).toBe(503);});
