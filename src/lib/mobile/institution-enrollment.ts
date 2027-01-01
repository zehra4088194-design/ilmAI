import {z} from 'zod';
import type {NextRequest} from 'next/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {requireSchoolContext} from '@/lib/school-erp/access';
import {requireCollegeContext} from '@/lib/college-erp/access';
import {enrollStudent} from '@/lib/school-erp/actions';
import {enrollCollegeStudent} from '@/lib/college-erp/actions';
const uuid=z.string().uuid();
const query=z.object({kind:z.enum(['school','college']),org:uuid}).strict();
const input=z.object({student_name:z.string().trim().min(1).max(160),student_email:z.string().trim().email().max(254),section_id:uuid,academic_year_id:uuid,number:z.string().trim().max(80),roll_number:z.string().trim().max(80).optional(),inviteConfirmed:z.literal(true)}).strict();
export async function mobileInstitutionEnrollment(req:NextRequest){
 const p=query.safeParse(Object.fromEntries(req.nextUrl.searchParams));if(!p.success||req.nextUrl.searchParams.size!==2)return mobileJson({error:'Invalid institution.'},400);
 const {kind,org}=p.data;
 const result=kind==='school'?await requireSchoolContext('admissions.manage','people'):await requireCollegeContext('admissions.manage','people');
 if(!result.context||result.context.organization.id!==org||!['owner','admin'].includes(result.context.membership.member_role)||!result.user)return mobileJson({error:'Institution enrollment access required.'},403);
 const db=result.supabase as any;
 const parent=kind==='school'?'school_classes':'college_semesters',fk=kind==='school'?'class_id':'semester_id';
 const fields='id,name,'+fk;
 const [{data:years,error:yErr},{data:sections,error:sErr},{data:classes,error:cErr}]=await Promise.all([
  db.from(kind+'_academic_years').select('id,name,is_current').eq('organization_id',org).order('starts_on',{ascending:false}).limit(101),
  db.from(kind+'_sections').select(fields).eq('organization_id',org).eq('is_active',true).order('name').limit(501),
  db.from(parent).select('id,name,academic_year_id').eq('organization_id',org).order('name').limit(501)
 ]);
 if(yErr||sErr||cErr||!years||!sections||!classes||years.length>100||sections.length>500||classes.length>500)return mobileJson({error:'Class setup unavailable. Refresh or narrow records in your institution.'},503);
 const parentMap=new Map<string,any>(classes.map((x:any)=>[x.id,x]));
 const selectable=sections.flatMap((r:any)=>{const c=parentMap.get(r[fk]);return c&&years.some((y:any)=>y.id===c.academic_year_id)?[{id:r.id,label:c.name+' — '+r.name,yearId:c.academic_year_id}]:[]});
 if(req.method==='GET')return mobileJson({years,sections:selectable});
 const b=input.safeParse(await req.json().catch(()=>null));if(!b.success||kind==='college'&&!b.data.number)return mobileJson({error:'Provide the student, section and required registration information.'},400);
 const data=b.data;
 if(!selectable.some((s:any)=>s.id===data.section_id&&s.yearId===data.academic_year_id))return mobileJson({error:'Selected section or year does not belong to this institution.'},403);
 const form=new FormData();
 for(const k of ['student_name','student_email','section_id','academic_year_id','roll_number'] as const)if(data[k]!==undefined)form.set(k,String(data[k]));
 form.set(kind==='school'?'admission_number':'registration_number',data.number);
 const saved=await(kind==='school'?enrollStudent:enrollCollegeStudent)({success:false,message:''},form);
 return mobileJson(saved,saved.success?200:400);
}
