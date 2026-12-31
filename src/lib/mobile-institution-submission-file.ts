import 'server-only';
import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolModule,hasSchoolPermission} from '@/lib/school-erp/access';
import {getCollegeContext,hasCollegeModule,hasCollegePermission} from '@/lib/college-erp/access';

const schema=z.object({kind:z.enum(['school','college']),org:z.string().uuid(),section:z.string().uuid(),assignment:z.string().uuid(),submission:z.string().uuid()}).strict();
type RequestScope=z.infer<typeof schema>;
type Role='student'|'teacher'|'owner'|'admin';
type Permission=()=>Promise<Role|null>;
type AuthorizedFile={student:string;path:string};
const MAX_BYTES=10*1024*1024;
const BUCKET='institution-assignment-submissions';
const objectName=/^[0-9a-f-]{36}\/([0-9a-f-]{36})\.(pdf|jpg|jpeg|png|webp)$/i;
function pathFor(student:string,path:unknown):path is string {
  return typeof path==='string'&&objectName.test(path)&&path.split('/')[0]===student&&z.string().uuid().safeParse(path.split('/')[1].split('.')[0]).success;
}
export function approvedAttachmentMime(bytes:Uint8Array,path:string):string|null {
  if(bytes.length<12||bytes.length>MAX_BYTES)return null;
  const starts=(pattern:number[],offset=0)=>pattern.every((b,i)=>bytes[offset+i]===b);
  const ext=path.split('.').pop()?.toLowerCase();
  if(ext==='pdf'&&starts([37,80,68,70,45]))return 'application/pdf';
  if((ext==='jpg'||ext==='jpeg')&&starts([255,216,255]))return 'image/jpeg';
  if(ext==='png'&&starts([137,80,78,71,13,10,26,10]))return 'image/png';
  if(ext==='webp'&&starts([82,73,70,70])&&starts([87,69,66,80],8))return 'image/webp';
  return null;
}
// All metadata queries use the caller's RLS client. The service key is NOT used
// to find submissions. Teacher authorization is exact-section scoped, NOT tenant-wide.
export async function resolveSubmissionFile(db:any,owner:string,p:RequestScope,role:Permission):Promise<AuthorizedFile|null>{
  const cap=await role();
  if(!cap)return null;
  const section=await db.from(p.kind+'_sections').select('id').eq('id',p.section).eq('organization_id',p.org).eq('is_active',true).maybeSingle();
  if(section.error||section.data?.id!==p.section)return null;
  const assignmentTable=p.kind==='school'?'school_homework':'college_assignments';
  const submissionTable=p.kind==='school'?'school_homework_submissions':'college_assignment_submissions';
  const fk=p.kind==='school'?'homework_id':'assignment_id';
  const assignment=await db.from(assignmentTable).select('id').eq('organization_id',p.org).eq('section_id',p.section).eq('id',p.assignment).maybeSingle();
  if(assignment.error||assignment.data?.id!==p.assignment)return null;
  if(cap!=='student'){
    const scoped=await db.rpc(p.kind+'_teacher_can_manage_section',{p_organization_id:p.org,p_section_id:p.section});
    if(scoped.error||scoped.data!==true)return null;
  }
  let query=db.from(submissionTable).select('id,student_id,submission_url').eq('organization_id',p.org).eq(fk,p.assignment).eq('id',p.submission);
  if(cap==='student')query=query.eq('student_id',owner);
  const found=await query.maybeSingle();
  if(found.error||found.data?.id!==p.submission)return null;
  const student=found.data.student_id,path=found.data.submission_url;
  if(!z.string().uuid().safeParse(student).success||(cap==='student'&&student!==owner)||!pathFor(student,path))return null;
  const [membership,enrollment]=await Promise.all([
    db.from(p.kind+'_memberships').select('id').eq('organization_id',p.org).eq('profile_id',student).eq('member_role','student').eq('status','active').limit(1).maybeSingle(),
    db.from(p.kind+'_enrollments').select('section_id').eq('organization_id',p.org).eq('section_id',p.section).eq('student_id',student).eq('status','active').limit(1).maybeSingle(),
  ]);
  if(membership.error||enrollment.error||!membership.data||enrollment.data?.section_id!==p.section)return null;
  if(await role()!==cap)return null;
  return {student,path};
}
export async function mobileInstitutionSubmissionFile(req:NextRequest){
  try{
    const auth=await createClient(),{data:{user},error}=await auth.auth.getUser();
    if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
    const parsed=schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
    if(!parsed.success||req.nextUrl.searchParams.size!==5)return mobileJson({error:'Invalid assignment file request.'},400);
    const p=parsed.data;
    const role:Permission=async()=>{
      if(p.kind==='school'){
        const c=await getSchoolContext(auth,user.id,p.org);
        if(!c||c.organization.id!==p.org||!hasSchoolModule(c,'academics'))return null;
        const r=c.membership.member_role;
        if(r==='student')return r;
        if((r==='owner'||r==='admin'||r==='teacher')&&hasSchoolPermission(c,'academics.read'))return r;
      }else{
        const c=await getCollegeContext(auth,user.id,p.org);
        if(!c||c.organization.id!==p.org||!hasCollegeModule(c,'academics'))return null;
        const r=c.membership.member_role;
        if(r==='student')return r;
        if((r==='owner'||r==='admin'||r==='teacher')&&hasCollegePermission(c,'academics.read'))return r;
      }
      return null;
    };
    const file=await resolveSubmissionFile(auth,user.id,p,role);
    if(!file)return mobileJson({error:'Submission file unavailable or access denied.'},404);
    // Only this exact immutable validated object may be fetched; never a raw URL,
    // arbitrary bucket, signed URL, teacher-supplied path, or service-role DB read.
    const {data,error:downloadError}=await createServiceClient().storage.from(BUCKET).download(file.path);
    if(downloadError||!data||data.size>MAX_BYTES||data.size<12)return mobileJson({error:'Submission file unavailable.'},404);
    const bytes=await data.arrayBuffer(),mime=approvedAttachmentMime(new Uint8Array(bytes),file.path);
    if(!mime)return mobileJson({error:'Unsupported submission file.'},415);
    const after=await resolveSubmissionFile(auth,user.id,p,role);
    if(!after||after.path!==file.path||after.student!==file.student)return mobileJson({error:'Submission file unavailable or access denied.'},404);
    return new Response(bytes,{headers:{'Content-Type':mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Disposition':'attachment'}});
  }catch{return mobileJson({error:'Submission file unavailable.'},503);}
}
