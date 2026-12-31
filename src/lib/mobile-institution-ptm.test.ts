// @vitest-environment node
import {NextRequest} from 'next/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const org='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002',teacher='00000000-0000-4000-8000-000000000003',slot='00000000-0000-4000-8000-000000000004';
const state=vi.hoisted(()=>({entitled:true,role:'teacher',matching:true,calls:[] as any[],auditError:false}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:async()=>({success:true})}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(x:unknown,status=200)=>Response.json(x,{status})}));
vi.mock('@/lib/school-erp/access',()=>({getSchoolContext:async(_db:unknown,id:string,org:string)=>({organization:{id:state.matching?org:'wrong'},membership:{member_role:state.role}}),hasSchoolPermission:()=>state.entitled,hasSchoolModule:()=>state.entitled}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:teacher,is_anonymous:false}},error:null})},from:(table:string)=>{
 const call={table,filters:[] as any[],write:null as unknown,op:'GET'};state.calls.push(call);
 const q:any={select:()=>q,eq:(k:string,v:unknown)=>{call.filters.push([k,v]);return q;},in:()=>q,limit:()=>q,order:()=>q,insert:(body:unknown)=>{call.write=body;call.op='POST';return q;},update:(body:unknown)=>{call.write=body;call.op='PATCH';return q;},single:async()=>({data:{id:slot},error:null}),maybeSingle:async()=>({data:table==='school_memberships'?{profile_id:teacher}:{id:slot},error:null}),then:(res:any)=>res({data:table==='school_memberships'?[{profile_id:teacher}]:table==='profiles'?[{id:teacher,full_name:'Teacher'}]:[],error:table==='school_audit_logs'&&state.auditError?{}:null})};return q;
 }})}));
import {mobilePtm} from './mobile-institution-ptm';
function req(body?:unknown){return new NextRequest('https://study.invalid/api/mobile/action/institution-ptm?org='+org,body?{method:'POST',body:JSON.stringify(body),headers:{'Content-Type':'application/json'}}:undefined);}
beforeEach(()=>{state.entitled=true;state.role='teacher';state.matching=true;state.calls=[];state.auditError=false;});
describe('Tenant-scoped native PTM slot management',()=>{
 it('filters teacher choices and slots by own ID before limit, never reads phone',async()=>{expect((await mobilePtm(req())).status).toBe(200);expect(state.calls.find(c=>c.table==='school_memberships').filters).toContainEqual(['profile_id',teacher]);expect(state.calls.find(c=>c.table==='school_ptm_slots').filters).toContainEqual(['teacher_id',teacher]);});
 it('rejects disabled modules and wrong institution before any record access',async()=>{state.entitled=false;expect((await mobilePtm(req())).status).toBe(403);state.entitled=true;state.matching=false;expect((await mobilePtm(req())).status).toBe(403);expect(state.calls).toEqual([]);});
 it('rejects another teacher creating availability and scopes close mutation',async()=>{const form={action:'create',teacherId:other,startsAt:'2099-01-01T10:00:00Z',endsAt:'2099-01-01T11:00:00Z',meetingMode:'online',location:'',maxParticipants:1,notes:''};expect((await mobilePtm(req(form))).status).toBe(400);state.auditError=true;const res=await mobilePtm(req({action:'close',id:slot}));expect(res.status).toBe(200);expect(await res.json()).toMatchObject({ok:true,auditRecorded:false});const write=state.calls.find(c=>c.op==='PATCH');expect(write.filters).toContainEqual(['organization_id',org]);expect(write.filters).toContainEqual(['teacher_id',teacher]);});
});
