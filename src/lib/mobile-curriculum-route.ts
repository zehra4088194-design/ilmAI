import 'server-only';
import type {NextRequest} from 'next/server';
import {createClient} from '@/lib/supabase/server';
import {createServiceClient} from '@/lib/supabase/service';
import {legacyQuestionAccessAllowed} from '@/lib/syllabus/legacy-access';
import {syllabusRequiredMessage} from '@/lib/syllabus/policy';
import {isCurriculumEnabled} from '@/lib/features/curriculum';
import {mobileJson} from '@/lib/supabase/mobile-context';
import {curriculumScope,readNativeCurriculum,readNativeObjectives} from './mobile-curriculum-reader';

/** Called by authenticated/complete native mobile dispatcher only. Recheck user here as
 * defense in depth; never delegate the unrestricted existing browser practice API. */
export async function mobileCurriculumRead(req:NextRequest,objectives:boolean) {
  const auth=await createClient();
  const {data:{user},error}=await auth.auth.getUser();
  if(error||!user||user.is_anonymous)return mobileJson({error:'Login required.'},401);
  if(!await legacyQuestionAccessAllowed())return mobileJson({error:syllabusRequiredMessage},409);
  if(!await isCurriculumEnabled())return mobileJson({error:'Curriculum is currently disabled.'},404);
  const {data:profile,error:profileError}=await auth.from('profiles').select('role,grade_level,board').eq('id',user.id).maybeSingle();
  if(profileError||!profile)return mobileJson({error:'Study profile unavailable.'},503);
  const params=req.nextUrl.searchParams;
  const scope=curriculumScope(profile,params);
  if(!scope)return mobileJson({error:'Choose a valid class and board for your account.'},403);
  const result=objectives?await readNativeObjectives(auth,user.id,scope,params):await readNativeCurriculum(createServiceClient(),user.id,scope,params);
  return mobileJson(result.body,result.status);
}
