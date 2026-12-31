import { z } from 'zod';
import type { NextRequest } from 'next/server';
import { mobileJson } from '@/lib/supabase/mobile-context';
import { requireSchoolContext } from '@/lib/school-erp/access';
import { requireCollegeContext } from '@/lib/college-erp/access';
import * as school from '@/lib/school-erp/actions';
import * as college from '@/lib/college-erp/actions';

const uuid=z.string().uuid();
const admissionStatus=z.enum(['under_review','waitlisted','approved','rejected']);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;});
export async function mobileInstitutionRequests(req:NextRequest){
  const query=z.object({kind:z.enum(['school','college']),org:uuid,view:z.enum(['admissions','leave','my-leave'])}).safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if(!query.success)return mobileJson({error:'Invalid request'},400);
  const {kind,org,view}=query.data;
  const permission=view==='admissions'?'admissions.manage':view==='leave'?'attendance.manage':'attendance.read';
  const result=kind==='school'?await requireSchoolContext(permission,view==='admissions'?'admissions':'attendance'):await requireCollegeContext(permission,view==='admissions'?'admissions':'attendance');
  const role=result.context?.membership.member_role;
  if(!result.context||result.context.organization.id!==org||!result.user||!role)return mobileJson({error:'Institution access required'},403);
  if(view==='my-leave'?!['student','teacher','staff'].includes(role):!['owner','admin'].includes(role))return mobileJson({error:'This role cannot access these records'},403);
  const db=result.supabase as any, table=kind+(view==='admissions'?'_admissions':'_leave_requests');
  if(req.method==='GET'){
    // Minimal fields only. Identity documents, phone, address, and guardian contact are not returned.
    const fields=view==='admissions'?'id,application_number,applicant_name,status,'+(kind==='school'?'applying_for_class':'applying_for_program'):'id,requester_type,starts_on,ends_on,reason,status'+(view==='leave'?',requester:profiles!'+kind+'_leave_requests_requester_id_fkey(full_name)':'');
    let q=db.from(table).select(fields).eq('organization_id',org);if(view==='my-leave')q=q.eq('requester_id',result.user.id);
    const {data,error}=await q.order('id').limit(250);
    return error?mobileJson({error:'Could not load institution requests'},503):mobileJson({records:data||[]});
  }
  const raw=await req.json(), form=new FormData();
  if(view==='my-leave'){
    const p=z.object({starts_on:date,ends_on:date,reason:z.string().trim().min(1).max(1000)}).strict().refine(x=>x.starts_on<=x.ends_on).safeParse(raw);
    if(!p.success)return mobileJson({error:'Invalid leave dates or reason'},400);
    for(const [k,v] of Object.entries(p.data))form.set(k,v);
    const saved=await (kind==='school'?school.createLeaveRequest:college.createCollegeLeaveRequest)({success:false,message:''},form);
    return mobileJson(saved,saved.success?200:400);
  }
  const p=z.object({id:uuid,status:view==='admissions'?admissionStatus:z.enum(['approved','rejected'])}).strict().safeParse(raw);
  if(!p.success)return mobileJson({error:'Invalid decision'},400);
  const existing=await db.from(table).select('id,status').eq('organization_id',org).eq('id',p.data.id).maybeSingle();
  if(existing.error||!existing.data)return mobileJson({error:'Request not found in this institution'},403);
  if(view==='admissions'?!['inquiry','visit_scheduled','entry_test_scheduled','submitted','under_review','waitlisted'].includes(existing.data.status):existing.data.status!=='pending')return mobileJson({error:'Request is no longer awaiting a decision'},409);
  form.set('id',p.data.id);form.set('status',p.data.status);
  const action=view==='admissions'?(kind==='school'?school.updateAdmissionStatus:college.updateCollegeAdmissionStatus):(kind==='school'?school.reviewLeaveRequest:college.reviewCollegeLeaveRequest);
  const saved=await action({success:false,message:''},form);
  return mobileJson(saved,saved.success?200:400);
}
