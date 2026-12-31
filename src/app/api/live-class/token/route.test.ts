// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const m=vi.hoisted(()=>({context:null as any,userId:'student',createToken:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:m.userId?{id:m.userId}:null}})},from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:{full_name:'Student'}})})})})})}));
vi.mock('@/lib/live-classes/access',()=>({getLiveSessionForViewer:async()=>m.context}));
vi.mock('@/lib/live-classes/livekit',()=>({isLiveClassConfigured:()=>true,getLiveClassClientUrl:()=> 'https://live.invalid',createLiveClassToken:m.createToken}));
import {POST} from './route';
const request=()=>new NextRequest('https://study.invalid/api/live-class/token',{method:'POST',body:JSON.stringify({sessionId:'session',teacherIdentity:'spoofed',role:'teacher'}),headers:{'Content-Type':'application/json'}});
beforeEach(()=>{vi.clearAllMocks();m.userId='student';m.context=null;m.createToken.mockResolvedValue('token');});
describe('native live ticket teacher identity',()=>{
 it('returns authorized teacher identity and uses verified user ID, not supplied role/identity',async()=>{
  m.context={role:'student',className:'Math',teacherIdentity:'actual-teacher',session:{status:'live',title:'Math',livekit_room_name:'room'}};
  const response=await POST(request());expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({role:'student',teacherIdentity:'actual-teacher',token:'token'});
  expect(m.createToken).toHaveBeenCalledWith(expect.objectContaining({identity:'student',role:'student'}));
 });
 it('refuses unauthorized class without minting provider token',async()=>{
  expect((await POST(request())).status).toBe(403);expect(m.createToken).not.toHaveBeenCalled();
 });
});
