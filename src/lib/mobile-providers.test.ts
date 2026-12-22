// @vitest-environment node
import {afterEach,it,expect,vi} from 'vitest';
import {checkProviders,sendSupport} from './mobile-providers';
const {send,limit}=vi.hoisted(()=>({send:vi.fn(),limit:vi.fn()}));
vi.mock('@/lib/storage/r2',()=>({checkStorageAccess:async()=>({library:'Bucket reachable'})}));
vi.mock('@/lib/email/send',()=>({sendEmail:send,isEmailConfigured:()=>true}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:limit}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(data:unknown,status=200)=>Response.json(data,{status})}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{
  id:'one',email:'owner@example.test',email_confirmed_at:'today'
}}})}})}));
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks();});
it('checks providers without leaking keys, domains or product IDs',async()=>{
  vi.stubEnv('EMAIL_FROM','Study <mail@example.test>');
  vi.stubEnv('RESEND_API_KEY','secret-test');
  vi.stubEnv('PADDLE_API_KEY','secret-test');
  vi.stubEnv('PADDLE_PRODUCT_ID_STUDENT_PRO','pro-test');
  vi.stubGlobal('fetch',async(url:string)=>Response.json({data:url.includes('resend')?
    [{name:'example.test',status:'verified'}]:[{id:'pro-test',status:'active'}]}));
  const result=await checkProviders();
  expect(result.resend).toBe('Sender domain verified');
  expect(result.paddle).toContain('1/');
  expect(JSON.stringify(result)).not.toMatch(/secret-test|example.test|pro-test/);
  expect(send).not.toHaveBeenCalled();
});
it('restricts recipient, escapes content and enforces quota',async()=>{
  const message='<b>Help with my study account</b>';
  const post=(body:object)=>sendSupport(new Request('https://example.test',{method:'POST',body:JSON.stringify(body)}));
  expect((await post({message,to:'other@example.test'})).status).toBe(400);
  limit.mockResolvedValueOnce({success:false}).mockResolvedValueOnce({success:true});
  expect((await post({message})).status).toBe(429);
  expect((await post({message})).status).toBe(200);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(expect.objectContaining({replyTo:'owner@example.test',html:expect.stringContaining('&lt;b&gt;')}));
});
