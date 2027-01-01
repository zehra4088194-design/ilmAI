// @vitest-environment node
import {beforeEach,describe,it,expect,vi} from 'vitest';
const org='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000009',uid='00000000-0000-4000-8000-000000000002';
const s=vi.hoisted(()=>({role:'owner',actualOrg:'00000000-0000-4000-8000-000000000001',person:vi.fn(async()=>({memberships:[{id:'membership',profile_id:'person',member_role:'student',status:'active',profiles:{full_name:'A Student',email:'a@example.invalid',phone:null,secret:'hidden'}}],activeStudentCount:1})),rpc:vi.fn(async()=>({error:null})),audit:vi.fn(async()=>({error:null}))}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:uid}},error:null})},rpc:s.rpc,from:()=>({insert:s.audit})}),createAdminClient:async()=>({})}));
vi.mock('@/lib/school-erp/access',()=>({getSchoolContext:async()=>({organization:{id:s.actualOrg,currency:'PKR'},membership:{member_role:s.role}}),hasSchoolPermission:()=>true,hasSchoolModule:()=>true}));
vi.mock('@/lib/college-erp/access',()=>({getCollegeContext:async()=>null,hasCollegePermission:()=>false,hasCollegeModule:()=>false}));
vi.mock('@/lib/school-erp/queries',()=>({getSchoolPeople:s.person}));
vi.mock('@/lib/college-erp/queries',()=>({}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:async()=>({success:true})}));
import {readInstitutionManagement,writeInstitutionManagement} from './institution-management';
const read=(id=org)=>readInstitutionManagement(new Request('https://study.invalid/api/mobile/institution-management?kind=school&org='+id+'&view=people'));
const body={kind:'school',org,confirmed:true,action:'profile',name:'Test School',timezone:'Asia/Karachi',currency:'PKR',email:'',phone:'',address:''};
const write=(v:any)=>writeInstitutionManagement(new Request('https://study.invalid/api/mobile/institution-management',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(v)}));
beforeEach(()=>{s.role='owner';s.actualOrg=org;s.person.mockClear();s.rpc.mockClear();s.audit.mockClear();});
describe('native ERP exact scope and confirmed settings',()=>{
 it('teacher or cross-tenant contexts cannot read administrator directory',async()=>{s.role='teacher';expect((await read()).status).toBe(403);s.role='owner';expect((await read(other)).status).toBe(403);expect(s.person).not.toHaveBeenCalled();});
 it('authorized own roster exposes only allowlisted fields and no private metadata',async()=>{const j=await (await read()).json();expect(j.rows[0]).toMatchObject({name:'A Student',phone:null,role:'student',status:'active'});expect(j.rows[0]).not.toHaveProperty('secret');});
 it('confirmed exact organization profile calls existing scoped RPC, no direct override',async()=>{expect((await write({...body,confirmed:false})).status).toBe(400);expect((await write({...body,org:other})).status).toBe(403);expect(s.rpc).not.toHaveBeenCalled();expect((await write(body)).status).toBe(200);expect(s.rpc).toHaveBeenCalledWith('school_update_organization_profile',expect.objectContaining({p_organization_id:org,p_name:'Test School'}));});
});
