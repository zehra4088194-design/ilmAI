import { describe,it,expect,vi,beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
const f=vi.hoisted(()=>({ctx:vi.fn(),write:vi.fn(),scope:vi.fn()}));
vi.mock('@/lib/school-erp/access',()=>({requireSchoolContext:f.ctx}));
vi.mock('@/lib/college-erp/access',()=>({requireCollegeContext:f.ctx}));
vi.mock('@/lib/school-erp/actions',()=>({createLeaveRequest:f.write,reviewLeaveRequest:f.write,updateAdmissionStatus:f.write}));
vi.mock('@/lib/college-erp/actions',()=>({createCollegeLeaveRequest:f.write,reviewCollegeLeaveRequest:f.write,updateCollegeAdmissionStatus:f.write}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(d:unknown,s=200)=>Response.json(d,{status:s})}));
import { mobileInstitutionRequests } from './institution-requests';
const org='aa000000-0000-4000-8000-000000000001',id='bb000000-0000-4000-8000-000000000002';
function req(view:string,body:unknown){return new NextRequest('https://ilmai.study/api/mobile/action/institution-requests?kind=school&org='+org+'&view='+view,{method:'POST',body:JSON.stringify(body)});}
function role(r:string){const q={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),maybeSingle:f.scope};f.ctx.mockResolvedValue({user:{id},context:{organization:{id:org},membership:{member_role:r}},supabase:{from:()=>q}});return q;}
beforeEach(()=>{vi.resetAllMocks();role('owner');f.scope.mockResolvedValue({data:{id,status:'pending'},error:null});f.write.mockResolvedValue({success:true,message:'Saved'});});
describe('native requests',()=>{
 it('cannot review other request as student or teacher',async()=>{for(const r of ['student','teacher','parent']){role(r);expect((await mobileInstitutionRequests(req('leave',{id,status:'approved'}))).status).toBe(403);}expect(f.write).not.toHaveBeenCalled();});
 it('cannot enroll an admission or set arbitrary fields',async()=>{expect((await mobileInstitutionRequests(req('admissions',{id,status:'enrolled'}))).status).toBe(400);expect(f.write).not.toHaveBeenCalled();});
 it('checks existing record tenant before approving',async()=>{const q=role('admin');f.scope.mockResolvedValue({data:null,error:null});expect((await mobileInstitutionRequests(req('leave',{id,status:'approved'}))).status).toBe(403);expect(q.eq).toHaveBeenCalledWith('organization_id',org);});
 it('does not review a nonpending leave',async()=>{f.scope.mockResolvedValue({data:{id,status:'rejected'},error:null});expect((await mobileInstitutionRequests(req('leave',{id,status:'approved'}))).status).toBe(409);expect(f.write).not.toHaveBeenCalled();});
 it('student can submit only own leave and dates must be ordered',async()=>{role('student');const body={starts_on:'2027-01-02',ends_on:'2027-01-03',reason:'Sick'};expect((await mobileInstitutionRequests(req('my-leave',{...body,student_id:id}))).status).toBe(400);expect((await mobileInstitutionRequests(req('my-leave',{...body,ends_on:'2027-01-01'}))).status).toBe(400);expect((await mobileInstitutionRequests(req('my-leave',body))).status).toBe(200);expect(f.write.mock.calls[0][1].get('student_id')).toBeNull();});
});
