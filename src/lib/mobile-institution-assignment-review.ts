import 'server-only';
import type {NextRequest} from 'next/server';
import {z} from 'zod';
import {createClient} from '@/lib/supabase/server';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {getSchoolContext,hasSchoolModule,hasSchoolPermission} from '@/lib/school-erp/access';
import {getCollegeContext,hasCollegeModule,hasCollegePermission} from '@/lib/college-erp/access';

const querySchema=z.object({kind:z.enum(['school','college']),org:z.string().uuid(),section:z.string().uuid(),assignment:z.string().uuid()}).strict();

/** Native teacher review is explicitly section-scoped, unlike the existing
 * institution submission RLS read policy. No write permissions added. */
export async function mobileInstitutionAssignmentReview(req:NextRequest){
  const input=querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if(!input.success||req.nextUrl.searchParams.size!==4)return mobileJson({error:'Choose the assignment in your class.'},400);
  const {kind,org,section,assignment}=input.data;
  const client=await createClient(),{data:{user},error}=await client.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  const db=client as any; // legacy school/college submission tables are not fully generated.
  const canReview=async()=>{
    if(kind==='school'){
      const c=await getSchoolContext(client,user.id,org);
      if(!c||c.organization.id!==org||!['owner','admin','teacher'].includes(c.membership.member_role)
        ||!hasSchoolModule(c,'academics')||!hasSchoolPermission(c,'academics.read'))return false;
    }else{
      const c=await getCollegeContext(client,user.id,org);
      if(!c||c.organization.id!==org||!['owner','admin','teacher'].includes(c.membership.member_role)
        ||!hasCollegeModule(c,'academics')||!hasCollegePermission(c,'academics.read'))return false;
    }
    // Existing RPC checks teacher's homeroom/advisor or exact teaching offering
    // and requested tenant; membership was independently verified above.
    const scope=await db.rpc(kind+'_teacher_can_manage_section',{p_organization_id:org,p_section_id:section});
    return !scope.error&&scope.data===true;
  };
  if(!await canReview())return mobileJson({error:'Only the assigned teacher or institution administrator can review this class.'},403);
  const active=await db.from(kind+'_sections').select('id').eq('id',section).eq('organization_id',org).eq('is_active',true).maybeSingle();
  if(active.error)return mobileJson({error:'Assignment review unavailable.'},503);
  if(active.data?.id!==section)return mobileJson({error:'Active class required.'},403);
  const table=kind==='school'?'school_homework':'college_assignments';
  const submissionTable=kind==='school'?'school_homework_submissions':'college_assignment_submissions';
  const fk=kind==='school'?'homework_id':'assignment_id';
  const found=await db.from(table).select('id,title,instructions,due_at,max_marks').eq('organization_id',org)
    .eq('section_id',section).eq('id',assignment).maybeSingle();
  if(found.error)return mobileJson({error:'Assignment review unavailable.'},503);
  if(found.data?.id!==assignment)return mobileJson({error:'Assignment not in this class.'},404);
  // Only actively enrolled students of this section, never all institution users.
  const roster=await db.from(kind+'_enrollments').select('student_id,roll_number').eq('organization_id',org)
    .eq('section_id',section).eq('status','active').order('roll_number').limit(201);
  if(roster.error)return mobileJson({error:'Assignment review unavailable.'},503);
  if((roster.data||[]).length>200)return mobileJson({error:'This class exceeds the native review limit. No partial roster was returned.'},409);
  const people=new Map<string,string>((roster.data||[]).map((s:any)=>[s.student_id,String(s.roll_number||'')]));
  const responses=people.size?await db.from(submissionTable)
    .select('id,student_id,submission_text,submission_url,submitted_at,updated_at,marks_awarded,feedback,graded_at')
    .eq('organization_id',org).eq(fk,assignment).in('student_id',[...people.keys()])
    .order('submitted_at',{ascending:false}).limit(201):{data:[],error:null};
  if(responses.error)return mobileJson({error:'Assignment review unavailable.'},503);
  if((responses.data||[]).length>200)return mobileJson({error:'This assignment exceeds the native review limit.'},409);
  if(!await canReview())return mobileJson({error:'Access to this class changed.'},403);
  return mobileJson({
    assignment:found.data,activeStudentCount:people.size,
    submissions:(responses.data||[]).filter((r:any)=>people.has(r.student_id)).map((r:any)=>({
      rollNumber:people.get(r.student_id)||'—', text:r.submission_text, hasAttachment:Boolean(r.submission_url), submissionId:r.id,
      submittedAt:r.submitted_at,updatedAt:r.updated_at,marks:r.marks_awarded,feedback:r.feedback,gradedAt:r.graded_at,
    })),
  });
}
