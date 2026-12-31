// @vitest-environment node
import {NextRequest} from 'next/server';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const org='00000000-0000-4000-8000-000000000001';
const state=vi.hoisted(()=>({role:'owner',allowed:true,orgMatch:true,last:[] as any[],revoke:false,checks:0}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(x:unknown,status=200)=>Response.json(x,{status})}));
vi.mock('@/lib/school-erp/access',()=>({getSchoolContext:async(_db:unknown,_id:string,org:string)=>{state.checks++;return {organization:{id:state.orgMatch?org:'other',currency:'PKR'},membership:{member_role:state.role}}},hasSchoolModule:()=>state.allowed&&!(state.revoke&&state.checks>1),hasSchoolPermission:()=>state.allowed}));
vi.mock('@/lib/college-erp/access',()=>({getCollegeContext:async(_db:unknown,_id:string,org:string)=>({organization:{id:state.orgMatch?org:'other',currency:'PKR'},membership:{member_role:state.role}}),hasCollegeModule:()=>state.allowed,hasCollegePermission:()=>state.allowed}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:'owner',is_anonymous:false}},error:null})},from:(table:string)=>{const log={table,fields:'',filters:[] as any[],limit:0};state.last.push(log);const q:any={select:(f:string)=>{log.fields=f;return q},eq:(k:string,v:string)=>{log.filters.push([k,v]);return q},order:()=>q,limit:(n:number)=>{log.limit=n;return q},then:(res:any)=>res({data:[],error:null})};return q;}})}));
import {mobileInstitutionFinanceRead} from './mobile-institution-finance-read';
const req=(kind='school',view='ledger')=>new NextRequest('https://study.invalid/api/mobile/action/institution-finance-read?org='+org+'&kind='+kind+'&view='+view);
beforeEach(()=>{state.role='owner';state.allowed=true;state.orgMatch=true;state.last=[];state.revoke=false;state.checks=0;});
describe('Read-only institution finance',()=>{
 it('only bounded own-tenant receipt/expense records; no references, phone or bank fields',async()=>{expect((await mobileInstitutionFinanceRead(req())).status).toBe(200);expect(state.last.length).toBe(2);for(const q of state.last){expect(q.filters).toContainEqual(['organization_id',org]);expect(q.fields).not.toMatch(/phone|bank|provider_reference|payment_reference/);expect(q.limit).toBe(100);}});
 it('forbids teachers, disabled modules, bad tenant and college payroll',async()=>{state.role='teacher';expect((await mobileInstitutionFinanceRead(req())).status).toBe(403);state.role='owner';state.allowed=false;expect((await mobileInstitutionFinanceRead(req())).status).toBe(403);state.allowed=true;state.orgMatch=false;expect((await mobileInstitutionFinanceRead(req())).status).toBe(403);expect((await mobileInstitutionFinanceRead(req('college','payroll'))).status).toBe(400);expect(state.last).toEqual([]);});
 it('payroll bounded and revoked permission denies data',async()=>{state.revoke=true;expect((await mobileInstitutionFinanceRead(req('school','payroll'))).status).toBe(403);expect(state.last[0].table).toBe('school_payroll_runs');expect(state.last[0].limit).toBe(24);});
});
