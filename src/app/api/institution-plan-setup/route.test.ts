// @vitest-environment node
import {beforeEach,describe,it,expect,vi} from 'vitest';
const org='00000000-0000-4000-8000-000000000001',uid='00000000-0000-4000-8000-000000000002';
const s=vi.hoisted(()=>({membership:true,scope:'management',done:true,updates:[] as any[],inquiries:[] as any[],sync:vi.fn(async()=>{}),actor:'user'}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:async()=>({success:true})}));
vi.mock('@/lib/school-erp/subscription-cascade',()=>({syncOrganizationSchoolGrants:s.sync}));
vi.mock('@/lib/college-erp/subscription-cascade',()=>({syncOrganizationCollegeGrants:s.sync}));
vi.mock('@/lib/platform-settings/server',async()=>({getPlatformSettings:async()=>(await import('@/lib/platform-settings/shared')).DEFAULT_PLATFORM_SETTINGS}));
vi.mock('@/lib/supabase/server',()=>({
 createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:uid,email:'u@example.invalid'}},error:null})},from:()=>{const q:any={select:()=>q,eq:()=>q,in:()=>q,limit:async()=>({data:s.membership?[{member_role:'owner'}]:[],error:null})};return q;}}),
 createAdminClient:async()=>({from:(table:string)=>{
  let action='select',payload:any;
  const q:any={select:()=>q,eq:()=>q,in:()=>q,limit:async()=>({data:[],error:null}),update:(p:any)=>{action='update';payload=p;s.updates.push({table,p});return q;},insert:async(p:any)=>{s.inquiries.push({table,p});return {error:null};},
   maybeSingle:async()=>{if(action==='update')return {data:{organization_id:org},error:null};if(table.endsWith('_organizations'))return {data:{id:org,name:'Test school',status:'active'},error:null};return {data:{billing_scope:s.scope,student_plan_code:'PRO',student_free_allowance:30,custom_student_price_usd:null,plan_setup_complete:s.done,monthly_price_usd:10,max_students:200,billing_status:'active',updated_at:'2027-01-01T00:00:00Z'},error:null};},
   then:(r:any)=>r(table==='institution_ai_plan_config'?{data:[{plan_code:'PRO',student_price_usd:0,free_student_allowance:30},{plan_code:'ELITE',student_price_usd:0,free_student_allowance:30}],error:null}:table.endsWith('_enrollments')?{count:25,error:null}:{data:[],error:null})};
   return q;
 }})
}));
import {GET,POST} from './route';
const req=(body:any)=>new Request('https://study.invalid/api/institution-plan-setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({institutionType:'school',organizationId:org,...body})});
beforeEach(()=>{s.membership=true;s.scope='management';s.done=true;s.updates=[];s.inquiries=[];s.sync.mockClear();});
describe('institution-plan selection',()=>{
 it('owner management only does not change staff grant tier or student price data',async()=>{
  const r=await POST(req({scope:'management'}));expect(r.status).toBe(200);expect(await r.json()).toMatchObject({studentAi:'not_included'});
  expect(s.updates[0].p).toMatchObject({billing_scope:'management',plan_setup_complete:true});
  expect(s.updates[0].p).not.toHaveProperty('grant_tier');expect(s.updates[0].p).not.toHaveProperty('student_plan_code');
  expect(s.sync).toHaveBeenCalledWith(org,true,true);
 });
 it('paid student AI request cannot self-activate from management',async()=>{
  const r=await POST(req({scope:'institution_wide',planCode:'ELITE'}));expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({scope:'management',requestedScope:'institution_wide',status:'pending_review'});
  expect(s.updates).toEqual([]);expect(s.sync).not.toHaveBeenCalled();expect(s.inquiries[0].p.message).toContain('[STUDENT_PLAN:ELITE]');
 });
 it('owner explicitly confirms removing provided student AI and cannot send hidden paid tier with management',async()=>{
  s.scope='institution_wide';expect((await POST(req({scope:'management'}))).status).toBe(409);
  expect(s.updates).toEqual([]);expect((await POST(req({scope:'management',confirmManagement:true}))).status).toBe(200);
  expect((await POST(req({scope:'management',planCode:'ELITE'}))).status).toBe(400);
 });
 it('foreign/inactive membership denies before admin write; count zero config is not described as free',async()=>{
  s.membership=false;expect((await POST(req({scope:'management'}))).status).toBe(403);expect(s.updates).toEqual([]);
  s.membership=true;const r=await GET(new Request('https://study.invalid/api/institution-plan-setup?institutionType=school&organizationId='+org));
  expect(await r.json()).toMatchObject({managementMonthlyUsd:10,options:[{code:'PRO',configuredStudentUsd:null},{code:'ELITE',configuredStudentUsd:null}]});
 });
});
