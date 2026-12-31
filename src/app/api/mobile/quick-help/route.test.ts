// @vitest-environment node
import {NextRequest} from 'next/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const state=vi.hoisted(()=>({owner:'a',role:'student',complete:true,profileComplete:true,sent:[] as unknown[]}));
vi.mock('@/lib/supabase/mobile-context',()=>({
 authenticateMobile:async()=>state.owner==='expired'?null:{user:{id:state.owner,is_anonymous:state.owner==='guest'},client:{from:()=>({select:()=>({eq:()=>({single:async()=>({data:{role:state.role,is_profile_complete:state.profileComplete},error:null})})})})}},
 inMobileContext:async(_ctx:unknown,run:()=>Promise<Response>)=>run(),
 mobileJson:(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}}),
}));
vi.mock('@/lib/supabase/student-profile-completion',()=>({getStudentCompletionState:async()=>({status:state.complete?'complete':'required'})}));
vi.mock('@/app/api/ai/chat/route',()=>({POST:async(req:Request)=>{state.sent.push(await req.json());return new Response('answer',{headers:{'Content-Type':'text/plain'}})}}));
import {POST} from './route';
function request(payload:unknown,extra:Record<string,string>={}){
 const body=JSON.stringify(payload);return new NextRequest('https://study.invalid/api/mobile/quick-help',{method:'POST',body,headers:{Authorization:'Bearer a','Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body)),...extra}});
}
const normal={message:'Help',history:[],pageKey:'dashboard'};
beforeEach(()=>{state.owner='a';state.role='student';state.complete=true;state.profileComplete=true;state.sent=[];});
describe('Native Quick Help metering and profile boundaries',()=>{
 it('delegates precisely fixed side_chat source, page label and sanitized conversation',async()=>{
  const res=await POST(request(normal));expect(res.status).toBe(200);expect(await res.text()).toBe('answer');expect(state.sent).toEqual([{message:'Help',history:[],source:'side_chat',pageLabel:'Dashboard'}]);expect(res.headers.get('cache-control')).toContain('no-store');
 });
 it('suppresses cookies, invalid role and incomplete student profiles before delegation',async()=>{
  expect((await POST(request(normal,{cookie:'x=1'}))).status).toBe(401);state.role='parent';expect((await POST(request(normal))).status).toBe(403);state.role='student';state.complete=false;expect((await POST(request(normal))).status).toBe(403);state.complete=true;state.owner='guest';expect((await POST(request(normal))).status).toBe(401);expect(state.sent).toEqual([]);
 });
 it('accepts exempt teacher profile and rejects client-controlled billing/source/page authority',async()=>{
  state.role='teacher';state.profileComplete=false;expect((await POST(request(normal))).status).toBe(200);expect((await POST(request({...normal,source:'ai_tutor'}))).status).toBe(400);expect((await POST(request({...normal,pageKey:'settings'}))).status).toBe(400);expect((await POST(request({...normal,userId:'victim'}))).status).toBe(400);expect(state.sent.length).toBe(1);
 });
 it('rejects oversized UTF8 request before model delegation',async()=>{
  const history=Array.from({length:6},()=>({role:'assistant',content:'ا'.repeat(12000)}));expect((await POST(request({...normal,history}))).status).toBe(413);expect(state.sent).toEqual([]);
 });
});
