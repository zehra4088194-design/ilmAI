// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({getUser:vi.fn(),access:vi.fn(),from:vi.fn(),eq:vi.fn(),result:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:m.getUser}})}));
vi.mock('@/lib/entry-test/access.server',()=>({entryPortalAccess:m.access}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:m.from})}));
import {GET} from './route';
const row={exam:'mdcat',body:'UHS',year:2026,version:'A',source_group:'uhs-2026',question_count:180,expected_count:180,distinct_group_count:180,pages:18,paper_url:'https://www.uhs.edu.pk/images/A.pdf',key_url:'https://www.uhs.edu.pk/images/mdcat2026akey-code-A.jpg',key_status:'verified',source_type:'official',syllabus:'current',verification_note:'Official'};
const req=(query='?exam=mdcat')=>new NextRequest('https://study.invalid/api/entry-test/past-papers'+query);
beforeEach(()=>{
 vi.clearAllMocks();m.getUser.mockResolvedValue({data:{user:{id:'student'}},error:null});
 m.access.mockResolvedValue('eligible');m.result.mockResolvedValue({data:[row],error:null});
 const chain={select:()=>chain,eq:(key:string,value:string)=>{m.eq(key,value);return chain;},order:()=>chain,limit:m.result};
 m.from.mockReturnValue(chain);
});
describe('read-only past-paper route',()=>{
 it('requires authenticated eligible student and checks identity before service lookup',async()=>{
  m.getUser.mockResolvedValueOnce({data:{user:null},error:null});expect((await GET(req())).status).toBe(401);
  m.access.mockResolvedValueOnce('denied');expect((await GET(req())).status).toBe(403);
  m.access.mockResolvedValueOnce('unavailable');expect((await GET(req())).status).toBe(503);
  expect(m.from).not.toHaveBeenCalled();
 });
 it('returns only metadata for selected exam, without caching or user-selected identity',async()=>{
  const r=await GET(req('?exam=mdcat&userId=other'));expect(r.status).toBe(200);
  expect(r.headers.get('cache-control')).toBe('private, no-store');expect(await r.json()).toEqual({papers:[row]});
  expect(m.access).toHaveBeenCalledWith('student');expect(m.from).toHaveBeenCalledWith('entry_past_papers');expect(m.eq).toHaveBeenCalledWith('exam','mdcat');
 });
 it('rejects unknown exam and fails closed for malformed rows, query failure and wrong exam',async()=>{
  expect((await GET(req('?exam=x'))).status).toBe(400);
  for(const result of [{data:null,error:{message:'private'}},{data:[{...row,paper_url:'https://evil.test'}],error:null},{data:[{...row,exam:'ecat'}],error:null}]){
   m.result.mockResolvedValueOnce(result);const r=await GET(req());expect(r.status).toBe(503);expect(JSON.stringify(await r.json())).not.toContain('private');
  }
 });
});
