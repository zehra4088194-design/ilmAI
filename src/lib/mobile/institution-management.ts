import 'server-only';
import {z} from 'zod';
import {createClient,createAdminClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolPermission,hasSchoolModule} from '@/lib/school-erp/access';
import {getCollegeContext,hasCollegePermission,hasCollegeModule} from '@/lib/college-erp/access';
import {getSchoolOverview,getSchoolAcademicSetup,getSchoolPeople,getSchoolDefaulters,getSchoolFamilyAccounts,getSchoolGrowthInsights,getSchoolReports,getTeacherPerformanceInsights,getDropoutRiskScores} from '@/lib/school-erp/queries';
import {getCollegeOverview,getCollegeAcademicSetup,getCollegePeople,getCollegeDefaulters,getCollegeFamilyAccounts,getCollegeGrowthInsights,getCollegeReports} from '@/lib/college-erp/queries';
import {getCallingSettings} from '@/lib/calling/queries';
import {uploadSchoolLogo} from '@/lib/school-erp/storage';
import {uploadCollegeLogo} from '@/lib/college-erp/storage';
import {checkDailyLimit} from '@/lib/rate-limit';
import type {SchoolPermission} from '@/lib/school-erp/types';
import type {SchoolModuleKey} from '@/lib/school-erp/modules';
import type {CollegePermission} from '@/lib/college-erp/types';
import type {CollegeModuleKey} from '@/lib/college-erp/modules';
const kind=z.enum(['school','college']),uuid=z.string().uuid(),mode=z.enum(['launchpad','people','defaulters','families','growth','reports','settings','import']);
type Kind=z.infer<typeof kind>;type View=z.infer<typeof mode>;
const permission:Record<View,{permission:string;module?:string}>={
 launchpad:{permission:'dashboard.read',module:'dashboard'},people:{permission:'people.read',module:'people'},defaulters:{permission:'fees.read',module:'fees'},families:{permission:'fees.manage',module:'fees'},growth:{permission:'reports.read',module:'reports'},reports:{permission:'reports.read',module:'reports'},settings:{permission:'organization.manage'},import:{permission:'people.manage',module:'people'}
};
const scope=z.object({kind,org:uuid,view:mode}).strict();
const first=(x:any)=>Array.isArray(x)?x[0]:x;
const finite=(x:any)=>Number.isFinite(Number(x))?Number(x):0;
const small=(x:any,n=250)=>String(x??'').slice(0,n);
export async function managementContext(k:Kind,org:string,view:View){
 const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
 if(error||!user||user.is_anonymous)return null;
 const p=permission[view];
 if(k==='school'){
  const c=await getSchoolContext(auth,user.id,org);
  if(!c||c.organization.id!==org||!['owner','admin'].includes(c.membership.member_role)||!hasSchoolPermission(c,p.permission as SchoolPermission)||p.module&&!hasSchoolModule(c,p.module as SchoolModuleKey))return null;
  return {kind:k,user,auth,c} as const;
 }
 const c=await getCollegeContext(auth,user.id,org);
 if(!c||c.organization.id!==org||!['owner','admin'].includes(c.membership.member_role)||!hasCollegePermission(c,p.permission as CollegePermission)||p.module&&!hasCollegeModule(c,p.module as CollegeModuleKey))return null;
 return {kind:k,user,auth,c} as const;
}
function feeRow(r:any){return {id:r.id,voucher:small(r.voucher_number),due:small(r.due_date),status:small(r.status),balance:Math.max(0,finite(r.total_amount)-finite(r.paid_amount)),voucher_number:small(r.voucher_number),due_date:small(r.due_date),billing_period:small(r.billing_period),total_amount:finite(r.total_amount),paid_amount:finite(r.paid_amount)};}
function reportRows(data:any){
 const attendance=Object.fromEntries(['present','absent','late','excused','leave'].map(s=>[s,data.attendance.filter((r:any)=>r.status===s).length]));
 return {
  attendance,attendanceRows:data.attendance.slice(0,1000).map((x:any)=>({date:small(x.attendance_date),status:small(x.status)})),feeRows:data.invoices.slice(0,1000).map((x:any)=>({status:small(x.status),due:small(x.due_date),total:finite(x.total_amount),paid:finite(x.paid_amount)})),admissionRows:data.admissions.slice(0,1000).map((x:any)=>({status:small(x.status),date:small(x.created_at)})),fees:{invoices:data.invoices.length,billed:data.invoices.reduce((n:number,r:any)=>n+finite(r.total_amount),0),collected:data.invoices.reduce((n:number,r:any)=>n+finite(r.paid_amount),0)},
  admissions:Object.fromEntries(['submitted','under_review','waitlisted','accepted','rejected','enrolled'].map(s=>[s,data.admissions.filter((r:any)=>r.status===s).length])),
  results:data.reportCards.slice(0,200).map((r:any)=>({id:r.id,student:small(first(r.profiles)?.full_name),percentage:r.percentage??null,grade:small(r.grade),published:small(r.published_at)})),
  audit:data.auditLogs.slice(0,100).map((r:any)=>({date:small(r.created_at),action:small(r.action),entity:small(r.entity_type),reference:small(r.entity_id,100),actor:small(r.actor_user_id,8)}))
 };
}
export async function readInstitutionManagement(req:Request){
 try{
  const url=new URL(req.url),p=scope.safeParse(Object.fromEntries(url.searchParams));
  if(!p.success||url.searchParams.size!==3)return mobileJson({error:'Invalid institution view.'},400);
  const {kind:k,org,view}=p.data,a=await managementContext(k,org,view);
  if(!a)return mobileJson({error:'Current institution administrator access required.'},403);
  const {auth,c}=a,db=auth as any;const currency=c.organization.currency;
  let result:any;
  if(view==='launchpad'){
   const ov=a.kind==='school'?await getSchoolOverview(a.auth,a.c):await getCollegeOverview(a.auth,a.c);
   const setup=a.kind==='school'?await getSchoolAcademicSetup(a.auth,a.c):await getCollegeAcademicSetup(a.auth,a.c);
   const s=setup as any;
   result={counts:ov.counts,currency,steps:[{title:'School / college profile',done:s.campuses.length>0},{title:'Academic year',done:s.years.length>0},{title:'Classes / semesters',done:(s.classes||s.semesters||[]).length>0},{title:'Sections',done:s.sections.length>0},{title:'Subject / course offerings',done:s.offerings.length>0},{title:'Connect students',done:Number(ov.counts.students)>0},{title:'Add staff',done:Number((ov.counts as any).staff||0)>0}]};
  }else if(view==='people'){
   const data=a.kind==='school'?await getSchoolPeople(a.auth,a.c):await getCollegePeople(a.auth,a.c);
   const rows=data.memberships.slice(0,500).map((m:any)=>{const profile=first(m.profiles);return {id:m.id,profileId:m.profile_id,name:small(profile?.full_name),role:small(m.member_role),status:small(m.status),designation:small(m.designation),email:small(profile?.email),phone:profile?.phone?small(profile.phone,40):null};});
   result={rows,truncated:data.memberships.length>=500,activeStudents:data.activeStudentCount};
  }else if(view==='defaulters'){
   const data=a.kind==='school'?await getSchoolDefaulters(a.auth,a.c):await getCollegeDefaulters(a.auth,a.c);
   result={currency,rows:data.slice(0,200).map((r:any)=>({...feeRow(r),student:small(first(r.profiles)?.full_name),days:finite(r.daysOverdue),guardianPhone:r.guardianPhone?small(r.guardianPhone,40):null})),truncated:data.length>=200};
  }else if(view==='families'){
   const data=a.kind==='school'?await getSchoolFamilyAccounts(a.auth,a.c):await getCollegeFamilyAccounts(a.auth,a.c);
   result={currency,rows:data.slice(0,100).map((f:any)=>({guardian:small(f.guardian?.full_name),phone:f.guardian?.phone?small(f.guardian.phone,40):null,totalPending:finite(f.totalPending),children:f.children.slice(0,30).map((child:any)=>({student:small(child.student?.full_name),pending:finite(child.pending),invoices:child.invoices.filter((r:any)=>['issued','partial','overdue'].includes(r.status)&&finite(r.total_amount)>finite(r.paid_amount)).slice(0,100).map(feeRow)}))})),truncated:data.length>=100};
  }else if(view==='growth'){
   result=a.kind==='school'?await getSchoolGrowthInsights(a.auth,a.c):await getCollegeGrowthInsights(a.auth,a.c);
  }else if(view==='reports'){
   const data=a.kind==='school'?await getSchoolReports(a.auth,a.c):await getCollegeReports(a.auth,a.c);
   result={currency,...reportRows(data)};
   if(a.kind==='school'){
    const [teachers,risks]=await Promise.all([getTeacherPerformanceInsights(a.auth,a.c),getDropoutRiskScores(a.auth,a.c)]);
    result.teacherInsights=(teachers||[]).slice(0,30).map((t:any)=>({name:small(t.fullName||t.name),attendanceDaysMarked:finite(t.attendanceDaysMarked),testsCreated:finite(t.testsCreated)}));
    result.riskInsights=(risks||[]).slice(0,30).map((s:any)=>({name:small(s.fullName||s.name),attendanceRate:finite(s.attendanceRate),overdueInvoices:finite(s.overdueInvoices),decliningQuizTrend:!!s.decliningQuizTrend}));
   }
  }else if(view==='settings'){
   const profile=c.organization;
   const [plan,calling]=await Promise.all([db.from(k+'_organization_plan_settings').select('billing_status,billing_scope,monthly_price_usd,renews_on,max_students,max_teachers').eq('organization_id',org).maybeSingle(),getCallingSettings(auth,k,org)]);
   if(plan.error)return mobileJson({error:'Organization settings unavailable.'},503);
   result={profile:{name:small(profile.name),timezone:small(profile.timezone),currency:small(profile.currency),email:small(profile.email),phone:small(profile.phone),address:small(profile.address,1000),principalName:small(profile.principal_name),hasLogo:!!profile.logo_url,hasSignature:!!profile.principal_signature_url},plan:plan.data||null,calling};
  }else{
   // Explicit IDs only; no profile/contact data in import configuration.
   const relation=k==='school'?'school_classes(name,academic_year_id)':'college_semesters(name,academic_year_id)';
   const [years,sections]=await Promise.all([db.from(k+'_academic_years').select('id,name').eq('organization_id',org).order('starts_on',{ascending:false}).limit(101),db.from(k+'_sections').select('id,name,'+relation).eq('organization_id',org).eq('is_active',true).limit(501)]);
   if(years.error||sections.error)return mobileJson({error:'Import setup unavailable.'},503);
   result={years:(years.data||[]).slice(0,100),sections:(sections.data||[]).slice(0,500).map((r:any)=>{const parent=first(r[k==='school'?'school_classes':'college_semesters']);return {id:r.id,label:[parent?.name,r.name].filter(Boolean).join(' · '),yearId:parent?.academic_year_id};}),truncated:(years.data||[]).length>100||(sections.data||[]).length>500};
  }
  if(!await managementContext(k,org,view))return mobileJson({error:'Institution access changed.'},403);
  return mobileJson(result);
 }catch{return mobileJson({error:'Institution management view unavailable.'},503);}
}
const base={kind,org:uuid,confirmed:z.literal(true)};
const change=z.discriminatedUnion('action',[
 z.object({...base,action:z.literal('profile'),name:z.string().trim().min(2).max(120),timezone:z.string().max(80),currency:z.string().regex(/^[A-Z]{3}$/),email:z.string().max(200).refine(s=>!s||z.string().email().safeParse(s).success),phone:z.string().max(50),address:z.string().max(1000)}).strict(),
 z.object({...base,action:z.literal('logo'),mime:z.enum(['image/png','image/jpeg','image/webp']),image:z.string().max(2800000)}).strict(),
 z.object({...base,action:z.literal('principal'),principalName:z.string().trim().max(120),mime:z.enum(['image/png','image/jpeg','image/webp']).optional(),image:z.string().max(2800000).optional()}).strict(),
 z.object({...base,action:z.literal('guardian'),studentId:uuid,guardianEmail:z.string().trim().email().max(200),relationship:z.string().trim().min(1).max(40)}).strict(),
 z.object({...base,action:z.literal('calling'),enabled:z.boolean(),allowStudentStudent:z.boolean(),allowStudentStaff:z.boolean(),allowParentStaff:z.boolean()}).strict(),
]);
function validatedImage(base64:string,mime:string){
 if(!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)||base64.length%4!==0)throw Error('Invalid image.');
 const b=Buffer.from(base64,'base64');
 const png=b.length>8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 const jpg=b.length>3&&b[0]===255&&b[1]===216&&b[2]===255;
 const webp=b.length>12&&b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP';
 if(b.length>2*1024*1024||!(mime==='image/png'&&png||mime==='image/jpeg'&&jpg||mime==='image/webp'&&webp))throw Error('Invalid image.');
 return new File([new Uint8Array(b)],'institution-'+(png?'logo.png':jpg?'logo.jpg':'logo.webp'),{type:mime});
}
export async function writeInstitutionManagement(req:Request){
 try{
  const size=Number(req.headers.get('content-length')||0);if(size>3000000)return mobileJson({error:'Request is too large.'},413);
  const p=change.safeParse(await req.json().catch(()=>null));if(!p.success)return mobileJson({error:'Review and confirm valid institution details.'},400);
  const v=p.data,a=await managementContext(v.kind,v.org,v.action==='guardian'?'import':'settings');if(!a)return mobileJson({error:'Current institution administrator access required.'},403);
  if(!(await checkDailyLimit(a.user.id,'erp_mutation:mobile-institution-settings',30)).success)return mobileJson({error:'Daily update limit reached.'},429);
  const db=a.auth as any,k=v.kind;
  let response:any;
  if(v.action==='guardian'){
   const enrolled=await db.from(k+'_enrollments').select('id').eq('organization_id',v.org).eq('student_id',v.studentId).eq('status','active').limit(1);
   if(enrolled.error||!enrolled.data?.length)return mobileJson({error:'Student is not actively enrolled at this institution.'},403);
   const admin=(await createAdminClient()) as any,found=await admin.from('profiles').select('id').eq('email',v.guardianEmail.toLowerCase()).maybeSingle();
   if(found.error||!found.data?.id||found.data.id===v.studentId)return mobileJson({error:'Guardian must have an existing separate ilmAI account.'},409);
   if(!await managementContext(k,v.org,'import'))return mobileJson({error:'Institution access changed.'},403);
   const member=await db.from(k+'_memberships').upsert({organization_id:v.org,profile_id:found.data.id,member_role:'parent',status:'active',updated_at:new Date().toISOString()},{onConflict:'organization_id,profile_id,member_role'});
   if(member.error)return mobileJson({error:'Guardian membership could not be confirmed.'},409);
   response=await db.from(k+'_guardians').upsert({organization_id:v.org,student_id:v.studentId,guardian_id:found.data.id,relationship:v.relationship},{onConflict:'organization_id,student_id,guardian_id'});
  }else if(v.action==='profile'){
   try{Intl.DateTimeFormat('en',{timeZone:v.timezone});}catch{return mobileJson({error:'Enter valid IANA timezone.'},400);}
   if(v.currency!==a.c.organization.currency){
    const existing=await db.from(k+'_fee_invoices').select('id',{head:true,count:'exact'}).eq('organization_id',v.org);
    if(existing.error||existing.count!==0)return mobileJson({error:'Existing fee records require a reviewed currency change.'},409);
   }
   response=await db.rpc(k+'_update_organization_profile',{p_organization_id:v.org,p_name:v.name,p_timezone:v.timezone,p_currency:v.currency,p_email:v.email,p_phone:v.phone,p_address:v.address});
  }else if(v.action==='logo'||v.action==='principal'){
   let imageUrl=v.action==='principal'?a.c.organization.principal_signature_url||'':'';
   if(v.image){
    if(!v.mime)return mobileJson({error:'Choose an image format.'},400);
    const image=validatedImage(v.image,v.mime);imageUrl=k==='school'?await uploadSchoolLogo(a.auth,v.org,image):await uploadCollegeLogo(a.auth,v.org,image);
   }
   if(!await managementContext(k,v.org,'settings'))return mobileJson({error:'Institution access changed.'},403);
   response=v.action==='logo'?await db.rpc(k+'_update_organization_logo',{p_organization_id:v.org,p_logo_url:imageUrl}):await db.rpc(k+'_update_principal_signature',{p_organization_id:v.org,p_principal_name:v.principalName,p_signature_url:imageUrl});
  }else{
   // Existing retired web-call preference only; this never grants raw contact access.
   response=await db.from(k+'_calling_settings').upsert({organization_id:v.org,enabled:v.enabled,allow_student_student:v.allowStudentStudent,allow_student_staff:v.allowStudentStaff,allow_parent_staff:v.allowParentStaff,updated_by:a.user.id,updated_at:new Date().toISOString()},{onConflict:'organization_id'});
  }
  if(response.error)return mobileJson({error:'Organization change could not be confirmed.'},409);
  const audit=await db.from(k+'_audit_logs').insert({organization_id:v.org,actor_user_id:a.user.id,action:'update',entity_type:'organization_'+v.action,entity_id:v.org});
  return mobileJson({ok:true,auditRecorded:!audit.error});
 }catch{return mobileJson({error:'Organization settings could not be confirmed.'},503);}
}
