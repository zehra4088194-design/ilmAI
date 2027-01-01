import {beforeEach,describe,expect,it,vi} from 'vitest';
const m=vi.hoisted(()=>({getUser:vi.fn(),rpc:vi.fn(),phone:vi.fn(),adminClient:vi.fn(),school:vi.fn(),college:vi.fn(),quota:vi.fn()}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:m.getUser},rpc:m.phone}),createAdminClient:m.adminClient}));
vi.mock('@/lib/school-erp/access',()=>({getSchoolContext:m.school,hasSchoolModule:()=>true,hasSchoolPermission:()=>true}));
vi.mock('@/lib/college-erp/access',()=>({getCollegeContext:m.college,hasCollegeModule:()=>true,hasCollegePermission:()=>true}));
vi.mock('@/lib/school-erp/queries',()=>({getSchoolIdCardRoster:vi.fn()}));
vi.mock('@/lib/college-erp/queries',()=>({getCollegeIdCardRoster:vi.fn()}));
vi.mock('@/lib/rate-limit',()=>({checkDailyLimit:m.quota}));
import {issueStudentCards,resolveStudentCard} from './server';
const org='00000000-0000-4000-8000-000000000001',actor='00000000-0000-4000-8000-000000000002',enrollment='00000000-0000-4000-8000-000000000003',token='abcdef12-3456-4321-8abc-1234567890ab';
const obj={studentId:'private-student',organizationId:org,fullName:'Fixture',organizationName:'Institution',idNumber:'A7',classLabel:'A',record:{city:'Town'}};
const issue=(body:unknown)=>issueStudentCards(new Request('https://ilmai.study/api/student-card',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
describe('Student card server authorization',()=>{
 beforeEach(()=>{
  vi.resetAllMocks();m.getUser.mockResolvedValue({data:{user:{id:actor,is_anonymous:false}},error:null});
  m.adminClient.mockResolvedValue({rpc:m.rpc});
  m.school.mockResolvedValue({organization:{id:org},membership:{member_role:'owner'}});
  m.college.mockResolvedValue({organization:{id:org},membership:{member_role:'admin'}});
  m.quota.mockResolvedValue({success:true});m.phone.mockResolvedValue({error:null,data:[{id:'private-student',phone:'fixture-phone'}]});
 });
 it('does not query service role before login or for malformed token',async()=>{
  m.getUser.mockResolvedValueOnce({data:{user:null},error:null});
  expect(await resolveStudentCard('school',token)).toEqual({status:401});
  expect(await resolveStudentCard('school','student-id')).toEqual({status:404});expect(m.adminClient).not.toHaveBeenCalled();
 });
 it('does not reveal unauthorized locator existence or call phone oracle',async()=>{
  m.rpc.mockResolvedValue({data:null,error:null});expect(await resolveStudentCard('school',token)).toEqual({status:404});expect(m.phone).not.toHaveBeenCalled();
 });
 it('calls SQL with actual verified actor and strips internal IDs',async()=>{
  m.rpc.mockResolvedValue({data:obj,error:null});
  const result=await resolveStudentCard('college',token);
  expect(result.status).toBe(200);expect(m.rpc).toHaveBeenCalledTimes(2);for(const n of [1,2])expect(m.rpc).toHaveBeenNthCalledWith(n,'college_card_resolve',{p_actor:actor,p_token:token});
  expect(m.phone).toHaveBeenCalledExactlyOnceWith('get_institution_personal_phones',{p_context:'college',p_organization_id:org,p_targets:['private-student']});
  expect(JSON.stringify(result)).not.toContain('private-student');expect(JSON.stringify(result)).not.toContain(org);
 });
 it('denies revocation or reassignment during profile read',async()=>{
  m.rpc.mockResolvedValueOnce({data:obj,error:null}).mockResolvedValueOnce({data:null,error:null});
  expect(await resolveStudentCard('school',token)).toEqual({status:404});
 });
 it('does not permit nonadmin issuance even with people module',async()=>{
  m.school.mockResolvedValueOnce({organization:{id:org},membership:{member_role:'teacher'}});
  expect((await issue({kind:'school',org,action:'issue',enrollmentIds:[enrollment]})).status).toBe(403);
  expect(m.rpc).not.toHaveBeenCalled();
 });
 it('rejects duplicate ids, arbitrary actor fields and cross-organization context',async()=>{
  expect((await issue({kind:'school',org,action:'issue',enrollmentIds:[enrollment,enrollment]})).status).toBe(400);
  expect((await issue({kind:'school',org,action:'issue',enrollmentIds:[enrollment],actor:'attacker'})).status).toBe(400);
  m.school.mockResolvedValueOnce({organization:{id:'other'},membership:{member_role:'owner'}});
  expect((await issue({kind:'school',org,action:'issue',enrollmentIds:[enrollment]})).status).toBe(403);
  expect(m.rpc).not.toHaveBeenCalled();
 });
 it('returns only an opaque QR URL and retains a revoked card as revoked',async()=>{
  m.rpc.mockResolvedValueOnce({data:[{enrollmentId:enrollment,token,active:true}],error:null})
  .mockResolvedValueOnce({data:[{enrollmentId:enrollment,token:null,active:false}],error:null});
  const body={kind:'school',org,action:'issue',enrollmentIds:[enrollment]};
  expect(await (await issue(body)).json()).toEqual({cards:[{enrollmentId:enrollment,active:true,qrUrl:'https://ilmai.study/student-card/school/'+token}]});
  expect(await (await issue(body)).json()).toEqual({cards:[{enrollmentId:enrollment,active:false,qrUrl:null}]});
  expect(m.rpc).toHaveBeenCalledTimes(2);for(const n of [1,2])expect(m.rpc).toHaveBeenNthCalledWith(n,'school_card_issue',{p_actor:actor,p_org:org,p_enrollments:[enrollment],p_action:'issue'});
 });
});
