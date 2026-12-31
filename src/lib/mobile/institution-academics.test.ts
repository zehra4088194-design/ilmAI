import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
const f=vi.hoisted(()=>({ context:vi.fn(), write:vi.fn(), scope:vi.fn() }));
vi.mock('@/lib/school-erp/access',()=>({requireSchoolContext:f.context}));
vi.mock('@/lib/college-erp/access',()=>({requireCollegeContext:f.context}));
vi.mock('@/lib/school-erp/actions',()=>({createAcademicYear:f.write,createSchoolClass:f.write,createSection:f.write,createSubjectOffering:f.write,createTimetableEntry:f.write,createExam:f.write,createExamSchedule:f.write}));
vi.mock('@/lib/college-erp/actions',()=>({createCollegeAcademicYear:f.write,createCollegeDepartment:f.write,createCollegeSemester:f.write,createCollegeSection:f.write,createCourseOffering:f.write,createCollegeTimetableSlot:f.write,createCollegeExam:f.write,createCollegeExamSchedule:f.write}));
vi.mock('@/lib/supabase/mobile-context',()=>({mobileJson:(d:unknown,s=200)=>Response.json(d,{status:s})}));
import {mobileInstitutionAcademics, selectAcademicSpec} from './institution-academics';
const org='aa000000-0000-4000-8000-000000000001',foreign='bb000000-0000-4000-8000-000000000002',id='cc000000-0000-4000-8000-000000000003';
function req(op:string,body:unknown,tenant=org,kind='school'){
  return new NextRequest('https://ilmai.study/api/mobile/action/institution-academics?kind='+kind+'&org='+tenant+'&operation='+op,{method:'POST',body:JSON.stringify(body)});
}
function context(role='owner',tenant=org){
  const q={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),maybeSingle:f.scope};
  f.context.mockResolvedValue({context:{organization:{id:tenant},membership:{member_role:role}},supabase:{from:()=>q}});
  return q;
}
beforeEach(()=>{vi.resetAllMocks();context();f.scope.mockResolvedValue({data:{id},error:null});f.write.mockResolvedValue({success:true,message:'Saved'});});
describe('native academic adapter',()=>{
  it('rejects unknown operations and prototype names',()=>{expect(selectAcademicSpec('school','constructor')).toBeNull();expect(selectAcademicSpec('school','departments')).toBeNull();});
  it('denies students and teachers before write',async()=>{for(const role of ['student','teacher','parent']){context(role);expect((await mobileInstitutionAcademics(req('years',{name:'2027',starts_on:'2027-01-01',ends_on:'2027-12-31'}))).status).toBe(403);}expect(f.write).not.toHaveBeenCalled();});
  it('denies a different institution',async()=>{expect((await mobileInstitutionAcademics(req('years',{},foreign))).status).toBe(403);expect(f.write).not.toHaveBeenCalled();});
  it('rejects supplied activation flag to preserve current year',async()=>{expect((await mobileInstitutionAcademics(req('years',{name:'2027',starts_on:'2027-01-01',ends_on:'2027-12-31',is_current:'on'}))).status).toBe(400);expect(f.write).not.toHaveBeenCalled();});
  it('creates only planning year, no active switch',async()=>{expect((await mobileInstitutionAcademics(req('years',{name:'2027',starts_on:'2027-01-01',ends_on:'2027-12-31'}))).status).toBe(200);expect(f.write.mock.calls[0][1].get('is_current')).toBeNull();});
  it('checks linked class in same institution',async()=>{const q=context();f.scope.mockResolvedValue({data:null,error:null});expect((await mobileInstitutionAcademics(req('sections',{name:'A',capacity:40,class_id:id}))).status).toBe(403);expect(q.eq).toHaveBeenCalledWith('organization_id',org);expect(f.write).not.toHaveBeenCalled();});
  it('validates date and time and mark bounds',async()=>{for(const body of [{name:'2027',starts_on:'2027-02-30',ends_on:'2027-12-31'},{name:'2027',starts_on:'2027-12-31',ends_on:'2027-01-01'}])expect((await mobileInstitutionAcademics(req('years',body))).status).toBe(400);
    expect((await mobileInstitutionAcademics(req('dateSheet',{exam_id:id,section_id:id,subject_name:'Math',exam_date:'2027-02-01',starts_at:'09:00',ends_at:'10:00',max_marks:20,passing_marks:30}))).status).toBe(400);expect(f.write).not.toHaveBeenCalled();});
});
