import {z} from 'zod';
import {createHash} from 'node:crypto';
import {authenticateMobile,inMobileContext,mobileJson} from '@/lib/supabase/mobile-context';
import {managementContext} from '@/lib/mobile/institution-management';
import {hasSchoolPermission} from '@/lib/school-erp/access';
import {generateReportCardPdf} from '@/lib/school-erp/report-card-pdf';
import {makeImportProof,verifyImportProof} from '@/lib/mobile/institution-import-proof';
import {checkDailyLimit} from '@/lib/rate-limit';
import {isEmailConfigured,sendEmail} from '@/lib/email/send';
export const runtime='nodejs';export const dynamic='force-dynamic';
const uuid=z.string().uuid();
const query=z.object({org:uuid,id:uuid,mode:z.enum(['pdf','email-preview'])}).strict();
const send=z.object({org:uuid,id:uuid,recipient:z.string().email().max(200),proof:z.string().max(200),confirmed:z.literal(true)}).strict();
const first=(x:any)=>Array.isArray(x)?x[0]:x;
async function current(org:string,id:string,email:boolean){
 const a=await managementContext('school',org,'reports');
 if(!a||a.kind!=='school'||email&&!hasSchoolPermission(a.c,'exams.manage'))return null;
 const db=a.auth as any;
 const card=await db.from('school_report_cards').select('id,student_id,published_at,summary,total_marks,obtained_marks,percentage,grade,gpa,class_position,teacher_comment,ai_comment,profiles!school_report_cards_student_id_fkey(full_name,email),school_exams!school_report_cards_exam_id_fkey(name,term)').eq('organization_id',org).eq('id',id).not('published_at','is',null).maybeSingle();
 if(card.error||!card.data)return null;
 const r=card.data,student=first(r.profiles),exam=first(r.school_exams);
 const input={organizationName:a.c.organization.name,studentName:student?.full_name||'Student',className:null,examName:exam?.name||'Exam',term:exam?.term||null,totalMarks:Number(r.total_marks||0),obtainedMarks:Number(r.obtained_marks||0),percentage:Number(r.percentage||0),grade:r.grade,gpa:r.gpa,classPosition:r.class_position,teacherComment:r.teacher_comment,aiComment:r.ai_comment,subjects:Array.isArray(r.summary?.subjects)?r.summary.subjects:[]};
 let recipient='';
 if(email){
  const links=await db.from('school_guardians').select('guardian_id,profiles!school_guardians_guardian_id_fkey(email)').eq('organization_id',org).eq('student_id',r.student_id).order('guardian_id',{ascending:true});
  if(links.error)return null;
  for(const link of links.data||[]){
   const member=await db.from('school_memberships').select('id').eq('organization_id',org).eq('profile_id',link.guardian_id).eq('member_role','parent').eq('status','active').limit(1);
   const address=first(link.profiles)?.email;
   if(!member.error&&member.data?.length&&typeof address==='string'&&z.string().email().safeParse(address).success){recipient=address;break;}
  }
  // Do not silently redirect a child's school report to an unrelated or inactive parent.
  if(!recipient)return null;
 }
 const subject='Report card — '+input.studentName,text='Please find the attached report card.',attachment='report-card-'+id+'.pdf';
 const hash=createHash('sha256').update(JSON.stringify({purpose:'school-report-card-email-v1',org,id,recipient,subject,text,attachment,input,publishedAt:r.published_at})).digest('hex');
 return {a,input,recipient,subject,text,attachment,hash};
}
async function get(req:Request){
 const u=new URL(req.url),p=query.safeParse(Object.fromEntries(u.searchParams));
 if(!p.success||u.searchParams.size!==3)return mobileJson({error:'Invalid report-card request.'},400);
 const {org,id,mode}=p.data,v=await current(org,id,mode==='email-preview');
 if(!v)return mobileJson({error:'Published report card unavailable for this institution.'},404);
 if(mode==='email-preview'){
  if(!isEmailConfigured())return mobileJson({error:'Email delivery unavailable.'},503);
  return mobileJson({recipient:v.recipient,subject:v.subject,text:v.text,attachment:v.attachment,proof:makeImportProof(v.a.user.id,v.hash)});
 }
 const pdf=await generateReportCardPdf(v.input);
 if(!await managementContext('school',org,'reports'))return mobileJson({error:'Institution access changed.'},403);
 return new Response(new Uint8Array(pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+v.attachment+'"','Cache-Control':'private, no-store'}});
}
async function post(req:Request){
 const p=send.safeParse(await req.json().catch(()=>null));
 if(!p.success)return mobileJson({error:'Review the recipient and confirm before sending.'},400);
 const {org,id,recipient,proof}=p.data,v=await current(org,id,true);
 if(!v||v.recipient!==recipient||!verifyImportProof(proof,v.a.user.id,v.hash))return mobileJson({error:'Report or recipient changed. Review again before sending.'},409);
 if(!isEmailConfigured())return mobileJson({error:'Email delivery unavailable.'},503);
 if(!(await checkDailyLimit(v.a.user.id,'erp_mutation:mobile-report-card-email',20)).success)return mobileJson({error:'Daily report email limit reached.'},429);
 const pdf=await generateReportCardPdf(v.input);
 // Revalidate exact recipient and content after rendering.
 const latest=await current(org,id,true);
 if(!latest||latest.hash!==v.hash)return mobileJson({error:'Report or recipient changed. Review again.'},409);
 await sendEmail({to:v.recipient,subject:v.subject,text:v.text,html:'<p>Please find the attached report card.</p>',attachments:[{filename:v.attachment,content:pdf,contentType:'application/pdf'}]});
 return mobileJson({ok:true,recipient:v.recipient});
}
export async function GET(req:Request){const m=await authenticateMobile(req);if(!m||m.user.is_anonymous)return mobileJson({error:'Login required.'},401);try{return await inMobileContext(m,()=>get(req));}catch{return mobileJson({error:'Report card unavailable.'},503);}}
export async function POST(req:Request){const m=await authenticateMobile(req);if(!m||m.user.is_anonymous)return mobileJson({error:'Login required.'},401);try{return await inMobileContext(m,()=>post(req));}catch{return mobileJson({error:'Email delivery could not be confirmed; check before retrying.'},503);}}
