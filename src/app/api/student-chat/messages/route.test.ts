// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const m=vi.hoisted(()=>({auth:vi.fn(),adminFrom:vi.fn(),chatFrom:vi.fn(),plan:vi.fn(),upload:vi.fn(),notify:vi.fn(),archive:vi.fn()}));
vi.mock('@/lib/wallet/metering-context',()=>({meteredRoute:(_key:string,handler:any)=>handler}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:m.auth}}),createAdminClient:async()=>({from:m.adminFrom})}));
vi.mock('@/lib/supabase/service',()=>({createServiceClient:()=>({from:m.chatFrom})}));
vi.mock('@/lib/platform-settings/server',()=>({getPlatformSettings:async()=>({})}));
vi.mock('@/lib/platform-settings/shared',()=>({getPlanFromSettings:m.plan,getAdminAiProvider:vi.fn()}));
vi.mock('@/lib/ai/gateway',()=>({gatewayChat:vi.fn()}));
vi.mock('@/lib/notifications/preferences',()=>({createNotificationIfEnabled:m.notify,createNotificationsIfEnabled:m.notify}));
vi.mock('@/lib/storage/chat-archive',()=>({loadArchivedChatMessages:m.archive,mergeChatMessages:vi.fn()}));
vi.mock('@/lib/storage/chat-attachments',()=>({uploadChatAttachment:m.upload,resolveAttachmentSignedUrl:vi.fn()}));
import { GET,POST,PATCH } from './route';
const id='60000000-0000-4000-8000-000000000001',a='10000000-0000-4000-8000-000000000001',b='20000000-0000-4000-8000-000000000001';
let peerRole='student',blocked:string|null,expiry:string|null;
function chain(data:any) {const q:any={select:vi.fn(()=>q),eq:vi.fn(()=>q),in:vi.fn(async()=>({data:[{id:a,role:'student'},{id:b,role:peerRole}],error:null})),maybeSingle:vi.fn(async()=>({data,error:null}))};return q;}
beforeEach(()=>{vi.resetAllMocks(); peerRole='student';blocked=new Date(Date.now()+60000).toISOString();expiry=null;m.auth.mockResolvedValue({data:{user:{id:a}}});m.adminFrom.mockImplementation(()=>chain({subscription_tier:'PRO',subscription_expires_at:expiry}));m.chatFrom.mockImplementation(()=>chain({id,requester_id:a,recipient_id:b,status:'approved',moderation_blocked_until:blocked}));m.plan.mockReturnValue({access:{studentChat:true}});});
const get=()=>new NextRequest('https://ilmai.study/api/student-chat/messages?requestId='+id);
const write=(method='POST')=>new NextRequest('https://ilmai.study/api/student-chat/messages',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify({requestId:id,content:'fixture only'})});
describe('Study Buddies does not bypass moderation or role changes',()=>{
 it('blocks read, send and read receipt of a moderated blocked approved peer before message or attachment work',async()=>{
  expect((await GET(get())).status).toBe(423);expect((await POST(write())).status).toBe(423);expect((await PATCH(write('PATCH'))).status).toBe(423);
  expect(m.chatFrom.mock.calls.every(([table])=>table==='student_chat_requests')).toBe(true);expect(m.upload).not.toHaveBeenCalled();expect(m.notify).not.toHaveBeenCalled();expect(m.archive).not.toHaveBeenCalled();
 });
 it('denies formerly approved peer after either profile leaves the student role',async()=>{peerRole='teacher';blocked=null;expect((await GET(get())).status).toBe(403);expect((await POST(write())).status).toBe(403);expect(m.chatFrom.mock.calls.every(([table])=>table==='student_chat_requests')).toBe(true);});
 it('expired paid entitlement uses the configured Free access policy',async()=>{expiry=new Date(Date.now()-1000).toISOString();m.plan.mockReturnValue({access:{studentChat:false}});expect((await POST(write())).status).toBe(403);expect(m.plan).toHaveBeenCalledWith({},'FREE');expect(m.chatFrom).not.toHaveBeenCalled();});
});
