import { paperBankPool } from '@/lib/teacher/paper-bank';
import { draftBankIds,extendBankSource,draftReferencesAvailable } from '@/lib/teacher/paper-bank-policy';
import { NextRequest,NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { isTeacherAuthorized } from '@/lib/teacher/authorization';
import { approvedPaper } from '@/lib/syllabus/server';
import { smartSyllabusEnabled,syllabusRequiredMessage } from '@/lib/syllabus/policy';
import { DraftInput,makeSavedDraft } from '@/lib/teacher/paper-draft-schema';
import { resolveTestBranding } from '@/lib/teacher/test-branding';
import type { Paper,PlanTier } from '@/components/features/teacher/TeacherTestStudio/types';
export const runtime='nodejs';
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
/** Append-only private revision in the existing teacher paper store. No source or old test is updated. */
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){
 try{
  const {id}=await params;
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return json({error:'Invalid source paper.'},400);
  const session=await createClient();const {data:{user}}=await session.auth.getUser();
  if(!user)return json({error:'Login required.'},401);
  if(!await isTeacherAuthorized(session,user.id))return json({error:'Teacher access required.'},403);
  const {data:profile,error:profileError}=await session.from('profiles').select('subscription_tier').eq('id',user.id).maybeSingle();
  if(profileError||!profile)return json({error:'Account unavailable.'},503);
  const db=createServiceClient() as any;
  const {data:row,error}=await db.from('teacher_generated_tests').select('*').eq('id',id).eq('created_by',user.id).maybeSingle();
  if(error||!row)return json({error:'Source paper not found.'},404);
  // Each revision carries a canonical snapshot, but never trusts a revision as the source;
  // reload the original record so current syllabus disable/enable checks still apply.
  const originalId=row.paper_snapshot?.draftRevision===true?row.paper_snapshot.originalTestId:row.id;
  const {data:source,error:sourceError}=await db.from('teacher_generated_tests').select('*').eq('id',originalId).eq('created_by',user.id).maybeSingle();
  if(sourceError||!source||source.paper_snapshot?.draftRevision)return json({error:'Original generated paper unavailable.'},409);
  if(smartSyllabusEnabled()&&!await approvedPaper(source.paper_snapshot))return json({error:syllabusRequiredMessage},409);
  const raw=await req.text();
  if(Buffer.byteLength(raw,'utf8')>1000000)return json({error:'Draft is too large.'},413);
  let body:unknown;try{body=JSON.parse(raw);}catch{return json({error:'Invalid draft JSON.'},400);}
  const parsed=DraftInput.safeParse(body);
  if(!parsed.success)return json({error:'Some draft fields are invalid. Check question text, parts and marks.'},400);
  const tier=(['PRO','ELITE'].includes(String(profile.subscription_tier))?profile.subscription_tier:'FREE') as PlanTier;
  const canonical=source.paper_snapshot as Paper;
  const ids=draftBankIds(parsed.data);
  // An editor-selected question may extend the private draft, but only if the
  // server can verify it against the current original book/chapter/topic scope.
  const pool=ids.length?await paperBankPool(canonical):[];
  if(ids.length&&!draftReferencesAvailable(parsed.data,pool))return json({error:'A selected bank question is excluded, moved or no longer approved. Remove it or regenerate.'},409);
  const draft=makeSavedDraft(extendBankSource(canonical,pool.filter(q=>ids.includes(q.id))),parsed.data);
  draft.planTier=tier;
  draft.branding=resolveTestBranding(tier,canonical.branding);
  delete draft.testId;
  const snapshot={...canonical,draftRevision:true,originalTestId:originalId,editorDraft:draft};
  const {data:saved,error:insertError}=await db.from('teacher_generated_tests').insert({
   created_by:user.id,subject_id:source.subject_id,chapter_id:source.chapter_id,grade_level:source.grade_level,
   title:draft.title,institution_name:source.institution_name,theme:source.theme,difficulty:source.difficulty,
   mcq_count:draft.mcqs.length,short_count:draft.shortQuestions.length,long_count:draft.longQuestions.length,
   total_marks:draft.totalMarks,duration_minutes:draft.timeAllowed,include_answer_key:draft.includeAnswerKey,
   plan_tier:tier,custom_header:draft.branding.customHeader,custom_watermark_text:draft.branding.customWatermarkText,
   custom_watermark_image_url:draft.branding.customWatermarkImageUrl,hide_platform_branding:draft.branding.hidePlatformBranding,
   school_class:source.school_class,paper_snapshot:snapshot,
  }).select('id,created_at').single();
  if(insertError||!saved)return json({error:'Could not save draft revision.'},503);
  return json({id:saved.id,createdAt:saved.created_at,originalTestId:originalId},201);
 }catch(e){console.error('Teacher draft revision failed',e instanceof Error?e.message:'unknown');return json({error:'Could not save draft revision.'},500);}
}
