// @vitest-environment node
import {beforeEach,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({user:'student' as string|null,access:vi.fn(),from:vi.fn(),eq:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.user?{id:m.user}:null},error:null})}})}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:m.from})}));
import {GET} from './route';
beforeEach(()=>{vi.clearAllMocks();m.user='student';m.access.mockResolvedValue('eligible');m.from.mockImplementation(()=>{const c={select:()=>c,eq:(...a:unknown[])=>{m.eq(...a);return c},order:()=>c,limit:async()=>({data:[{id:'LAT-ESS-001',kind:'essay',language:'en',title:'Practice',prompt:'A reviewed original practice prompt.'}],error:null})};return c;});});
it('only approved essay prompts for an eligible student without scoring or MCQ data',async()=>{const r=await GET();expect(r.status).toBe(200);const b=await r.json();expect(b).toMatchObject({weight:25,minutes:40,essayMarks:15,personalStatementMarks:10,maxWords:200,editorial:true,items:[{id:'LAT-ESS-001'}]});expect(m.from).toHaveBeenCalledWith('lat_essay_prompts');expect(m.eq).toHaveBeenCalledWith('status','approved');expect(JSON.stringify(b)).not.toContain('correctIndex');});
it('denies anonymous and nonstudent without reading essay inventory',async()=>{m.user=null;expect((await GET()).status).toBe(401);m.user='teacher';m.access.mockResolvedValue('denied');expect((await GET()).status).toBe(403);expect(m.from).not.toHaveBeenCalled();});
