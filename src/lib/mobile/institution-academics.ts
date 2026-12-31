import { z } from 'zod';
import { NextRequest } from 'next/server';
import { mobileJson } from '@/lib/supabase/mobile-context';
import { requireSchoolContext } from '@/lib/school-erp/access';
import { requireCollegeContext } from '@/lib/college-erp/access';
import * as school from '@/lib/school-erp/actions';
import * as college from '@/lib/college-erp/actions';

const uuid=z.string().uuid();
const name=z.string().trim().min(1).max(120);
const short=z.string().trim().max(120).optional();
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{
  const d=new Date(v+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;
});
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const number=z.coerce.number().int().min(1).max(1000);
const year=z.object({name,starts_on:date,ends_on:date}).strict().refine(x=>x.starts_on<=x.ends_on);
const exam=z.object({name,academic_year_id:uuid,starts_on:date,ends_on:date,term:short}).strict().refine(x=>x.starts_on<=x.ends_on);
const section=z.object({name,room:short,capacity:number,class_id:uuid}).strict();
const collegeSection=z.object({name,room:short,capacity:number,semester_id:uuid}).strict();
const timetable=(subject:'subject_name'|'course_name')=>z.object({section_id:uuid,[subject]:name,day_of_week:z.coerce.number().int().min(1).max(7),starts_at:time,ends_at:time,room:short}).strict().refine(x=>String(x.starts_at)<String(x.ends_at));
const schedule=(subject:'subject_name'|'course_name')=>z.object({exam_id:uuid,section_id:uuid,[subject]:name,exam_date:date,starts_at:time,ends_at:time,room:short,max_marks:number,passing_marks:z.coerce.number().int().min(0).max(1000)}).strict().refine(x=>String(x.starts_at)<String(x.ends_at)&&Number(x.passing_marks)<=Number(x.max_marks));
type Action = (s:{success:boolean;message:string},f:FormData)=>Promise<{success:boolean;message:string}>;
type Spec = { table:string; schema:z.ZodType; action:Action; refs:Record<string,string>; columns:string };
const make=(table:string,schema:z.ZodType,action:Action,refs:Record<string,string>,columns:string):Spec=>({table,schema,action,refs,columns});
const schoolSpecs={
  years:make('school_academic_years',year,school.createAcademicYear,{},'id,name,starts_on,ends_on,status,is_current'),
  classes:make('school_classes',z.object({name,campus_id:uuid,academic_year_id:uuid,grade_level:short,display_order:number}).strict(),school.createSchoolClass,{campus_id:'school_campuses',academic_year_id:'school_academic_years'},'id,name,campus_id,academic_year_id,grade_level'),
  sections:make('school_sections',section,school.createSection,{class_id:'school_classes'},'id,name,class_id,room,capacity'),
  offerings:make('school_subject_offerings',z.object({section_id:uuid,subject_name:name,weekly_periods:number}).strict(),school.createSubjectOffering,{section_id:'school_sections'},'id,subject_name,section_id,weekly_periods'),
  timetable:make('school_timetable_entries',timetable('subject_name'),school.createTimetableEntry,{section_id:'school_sections'},'id,subject_name,section_id,day_of_week,starts_at,ends_at,room'),
  exams:make('school_exams',exam,school.createExam,{academic_year_id:'school_academic_years'},'id,name,academic_year_id,starts_on,ends_on,status'),
  dateSheet:make('school_exam_schedules',schedule('subject_name'),school.createExamSchedule,{exam_id:'school_exams',section_id:'school_sections'},'id,subject_name,exam_id,section_id,exam_date,starts_at,ends_at,max_marks,passing_marks,room'),
};
const collegeSpecs={
  years:make('college_academic_years',year,college.createCollegeAcademicYear,{},'id,name,starts_on,ends_on,status,is_current'),
  departments:make('college_academic_departments',z.object({name,code:z.string().trim().min(1).max(20)}).strict(),college.createCollegeDepartment,{},'id,name,code'),
  classes:make('college_semesters',z.object({name,campus_id:uuid,department_id:uuid,academic_year_id:uuid,semester_number:number,display_order:number}).strict(),college.createCollegeSemester,{campus_id:'college_campuses',department_id:'college_academic_departments',academic_year_id:'college_academic_years'},'id,name,campus_id,department_id,academic_year_id,semester_number'),
  sections:make('college_sections',collegeSection,college.createCollegeSection,{semester_id:'college_semesters'},'id,name,semester_id,room,capacity'),
  offerings:make('college_course_offerings',z.object({section_id:uuid,course_name:name,course_code:short,credit_hours:z.coerce.number().min(.5).max(100)}).strict(),college.createCourseOffering,{section_id:'college_sections'},'id,course_name,section_id,course_code,credit_hours'),
  timetable:make('college_timetable_slots',timetable('course_name'),college.createCollegeTimetableSlot,{section_id:'college_sections'},'id,course_name,section_id,day_of_week,starts_at,ends_at,room'),
  exams:make('college_exams',exam,college.createCollegeExam,{academic_year_id:'college_academic_years'},'id,name,academic_year_id,starts_on,ends_on,status'),
  dateSheet:make('college_exam_schedules',schedule('course_name'),college.createCollegeExamSchedule,{exam_id:'college_exams',section_id:'college_sections'},'id,course_name,exam_id,section_id,exam_date,starts_at,ends_at,max_marks,passing_marks,room'),
};
export function selectAcademicSpec(kind:string,operation:string){
  const specs:Record<string,Spec>=kind==='school'?schoolSpecs:kind==='college'?collegeSpecs:{};
  return Object.hasOwn(specs,operation)?specs[operation]:null;
}
export async function mobileInstitutionAcademics(req:NextRequest){
  const params=z.object({kind:z.enum(['school','college']),org:uuid,operation:z.enum(['years','departments','classes','sections','offerings','timetable','exams','dateSheet'])}).safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if(!params.success)return mobileJson({error:'Invalid academic request'},400);
  const {kind,org,operation}=params.data,spec=selectAcademicSpec(kind,operation);
  if(!spec)return mobileJson({error:'Unsupported academic operation'},404);
  const examModule=operation==='exams'||operation==='dateSheet';
  const permission=examModule?'exams.manage':operation==='offerings'||operation==='timetable'?'academics.manage':'organization.manage';
  const result=kind==='school'?await requireSchoolContext(permission,examModule?'exams':operation==='timetable'?'academics':undefined):await requireCollegeContext(permission,examModule?'exams':operation==='timetable'?'academics':undefined);
  // Existing actions resolve the active context again. Never pass an arbitrary tenant, even if caller belongs to multiple.
  if(!result.context||result.context.organization.id!==org||!['owner','admin'].includes(result.context.membership.member_role))return mobileJson({error:'Active institution administrator access required'},403);
  const db=result.supabase as any;
  if(req.method==='GET'){
    const {data,error}=await db.from(spec.table).select(spec.columns).eq('organization_id',org).order('id').limit(250);
    return error?mobileJson({error:'Could not load academic records'},503):mobileJson({records:data||[]});
  }
  const parsed=spec.schema.safeParse(await req.json());
  if(!parsed.success)return mobileJson({error:'Invalid or incomplete academic details'},400);
  const input=parsed.data as Record<string,string|number>;
  // All parent references must belong to the active tenant, before calling the web action.
  for(const [field,table] of Object.entries(spec.refs)){
    const ref=await db.from(table).select('id').eq('organization_id',org).eq('id',input[field]).maybeSingle();
    if(ref.error||!ref.data)return mobileJson({error:'Selected record is not available in this institution'},403);
  }
  if(operation==='dateSheet'){
    const ex=await db.from(kind+'_exams').select('starts_on,ends_on').eq('organization_id',org).eq('id',input.exam_id).maybeSingle();
    if(ex.error||!ex.data||input.exam_date<ex.data.starts_on||input.exam_date>ex.data.ends_on)return mobileJson({error:'Exam date must be within the selected exam period'},400);
  }
  const form=new FormData();
  for(const [key,value] of Object.entries(input))if(value!==undefined)form.set(key,String(value));
  // New years are planning only. Activating a year requires an atomic server migration.
  const saved=await spec.action({success:false,message:''},form);
  return mobileJson(saved,saved.success?200:400);
}
