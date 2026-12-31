// @vitest-environment node
import {beforeEach,describe,expect,it,vi} from 'vitest';
import {NextRequest} from 'next/server';
const f=vi.hoisted(()=>({auth:vi.fn(),from:vi.fn(),rpc:vi.fn(),school:vi.fn(),college:vi.fn(),module:vi.fn(),permission:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>({auth:{getUser:f.auth},from:f.from,rpc:f.rpc})}));
vi.mock('@/lib/school-erp/access',()=>({getSchoolContext:f.school,hasSchoolModule:f.module,hasSchoolPermission:f.permission}));
vi.mock('@/lib/college-erp/access',()=>({getCollegeContext:f.college,hasCollegeModule:f.module,hasCollegePermission:f.permission}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(d:unknown,s=200)=>Response.json(d,{status:s})}));
import {mobileInstitutionAssignmentReview} from './mobile-institution-assignment-review';

const org='10000000-0000-4000-8000-000000000001',section='20000000-0000-4000-8000-000000000002',assignment='30000000-0000-4000-8000-000000000003',userId='40000000-0000-4000-8000-000000000004';
function req(kind='school',extra=''){return new NextRequest('https://study.invalid/api/mobile/action/institution-assignment-review?kind='+kind+'&org='+org+'&section='+section+'&assignment='+assignment+extra);}
let tables:Record<string,any>,reads:Array<{table:string,filters:Record<string,unknown>}>;
function query(table:string){
  const filters:Record<string,unknown>={};
  const resolve=()=>{reads.push({table,filters:{...filters}});return tables[table]||{data:null,error:null};};
  const q={select:()=>q,eq:(k:string,v:unknown)=>{filters[k]=v;return q;},in:(k:string,v:unknown)=>{filters[k]=v;return q;},order:()=>q,limit:()=>q,maybeSingle:async()=>resolve(),then:(yes:(v:unknown)=>unknown)=>Promise.resolve(resolve()).then(yes)};
  return q;
}
function context(role='teacher',organization=org){return {membership:{member_role:role},organization:{id:organization}};}
beforeEach(()=>{
  vi.clearAllMocks();reads=[];f.auth.mockResolvedValue({data:{user:{id:userId,is_anonymous:false}},error:null});
  f.school.mockResolvedValue(context());f.college.mockResolvedValue(context());f.module.mockReturnValue(true);f.permission.mockReturnValue(true);f.rpc.mockResolvedValue({data:true,error:null});f.from.mockImplementation(query);
  const active={data:{id:section},error:null},job={data:{id:assignment,title:'Homework'},error:null},roster={data:[{student_id:'student-a',roll_number:'11'}],error:null},rows={data:[
    {id:'00000000-0000-4000-8000-000000000045',student_id:'student-a',submission_text:'Answer',submission_url:'secret/path',updated_at:'2026-12-31T01:00:00Z',marks_awarded:5,feedback:'Good'},
    {student_id:'student-outside',submission_text:'Do not reveal',submission_url:'other/path'},
  ],error:null};
  tables={school_sections:active,college_sections:active,school_homework:job,college_assignments:job,school_enrollments:roster,college_enrollments:roster,school_homework_submissions:rows,college_assignment_submissions:rows};
});
describe('native assignment review',()=>{
  it('reads only active section students for both school and college and hides IDs and attachment paths',async()=>{
    for(const kind of ['school','college']){
      const r=await mobileInstitutionAssignmentReview(req(kind));expect(r.status).toBe(200);
      const body=await r.json();expect(body.submissions).toEqual([{rollNumber:'11',text:'Answer',hasAttachment:true,submissionId:'00000000-0000-4000-8000-000000000045',updatedAt:'2026-12-31T01:00:00Z',marks:5,feedback:'Good'}]);
      expect(JSON.stringify(body)).not.toContain('secret/path');expect(JSON.stringify(body)).not.toContain('student-a');
      expect(f.rpc).toHaveBeenCalledWith(kind+'_teacher_can_manage_section',{p_organization_id:org,p_section_id:section});
      const table=kind==='school'?'school_homework_submissions':'college_assignment_submissions',fk=kind==='school'?'homework_id':'assignment_id';
      expect(reads.find(x=>x.table===table)?.filters).toEqual({organization_id:org,[fk]:assignment,student_id:['student-a']});
    }
  });
  it('refuses a forged institution, student, staff, anonymous or disabled academic module',async()=>{
    expect((await mobileInstitutionAssignmentReview(req('school','&studentId=any'))).status).toBe(400);
    for(const role of ['student','staff','parent']){f.school.mockResolvedValue(context(role));expect((await mobileInstitutionAssignmentReview(req())).status).toBe(403);}
    f.school.mockResolvedValue(context('teacher',section));expect((await mobileInstitutionAssignmentReview(req())).status).toBe(403);
    f.school.mockResolvedValue(context());f.module.mockReturnValue(false);expect((await mobileInstitutionAssignmentReview(req())).status).toBe(403);
    f.auth.mockResolvedValue({data:{user:{id:userId,is_anonymous:true}}});expect((await mobileInstitutionAssignmentReview(req())).status).toBe(401);
    expect(reads).toEqual([]);
  });
  it('does not return submissions for an unrelated section or assignment',async()=>{
    f.rpc.mockResolvedValue({data:false,error:null});expect((await mobileInstitutionAssignmentReview(req())).status).toBe(403);expect(reads).toEqual([]);
    f.rpc.mockResolvedValue({data:true,error:null});tables.school_homework={data:null,error:null};expect((await mobileInstitutionAssignmentReview(req())).status).toBe(404);
    expect(reads.some(x=>x.table==='school_homework_submissions')).toBe(false);
  });
  it('withholds data when permission disappears after read, and fails closed on oversized roster',async()=>{
    f.rpc.mockResolvedValueOnce({data:true,error:null}).mockResolvedValueOnce({data:false,error:null});
    const revoked=await mobileInstitutionAssignmentReview(req());expect(revoked.status).toBe(403);expect(await revoked.json()).not.toHaveProperty('submissions');
    tables.school_enrollments={data:Array.from({length:201},(_,i)=>({student_id:'student-'+i})),error:null};
    expect((await mobileInstitutionAssignmentReview(req())).status).toBe(409);
  });
});
