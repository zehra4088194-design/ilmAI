import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { mobileJson } from '@/lib/supabase/mobile-context';
import { legacyQuestionAccessAllowed } from '@/lib/syllabus/legacy-access';
import { currentPunjabChapterIds } from '@/lib/curriculum/current-edition-server';
import { visiblePracticeChapters } from '@/lib/curriculum/chapter-edition';

export async function mobileFullTestCatalog() {
  const client=await createClient();
  const {data:{user}}=await client.auth.getUser();
  if(!user)return mobileJson({error:'Login required'},401);
  if(!(await legacyQuestionAccessAllowed()))return mobileJson({error:'Full syllabus is currently disabled.'},409);
  const {data:profile,error:profileError}=await client.from('profiles').select('board,grade_level,role').eq('id',user.id).maybeSingle();
  if(profileError)return mobileJson({error:'Could not verify your class.'},503);
  if(!profile||profile.role!=='student'||!/^GRADE_(9|10|11|12)$/.test(profile.grade_level||'')||!profile.board)
    return mobileJson({error:'Choose a supported student class and board first.'},400);
  const {data:subjects,error:subjectError}=await client.from('subjects').select('id,name,boards,grade_levels,is_active').eq('is_active',true)
    .contains('boards',[profile.board]).contains('grade_levels',[profile.grade_level!]).order('name');
  if(subjectError)return mobileJson({error:'Subjects unavailable.'},503);
  const ids=(subjects||[]).map(s=>s.id);
  if(!ids.length)return mobileJson({subjects:[]});
  const {data:chapters,error:chapterError}=await client.from('chapters').select('id,name,subject_id,slug,boards,grade_levels,is_active')
    .eq('is_active',true).in('subject_id',ids).order('order_index').order('id');
  if(chapterError)return mobileJson({error:'Chapters unavailable.'},503);
  const edition=await currentPunjabChapterIds(profile.board,profile.grade_level!);
  const available=visiblePracticeChapters(chapters||[],subjects||[],profile.board,profile.grade_level!,edition);
  return mobileJson({board:profile.board,gradeLevel:profile.grade_level,subjects:(subjects||[]).map(s=>({id:s.id,name:s.name,
    chapters:available.filter(c=>c.subject_id===s.id).map(c=>({id:c.id,name:c.name}))
  })).filter(s=>s.chapters.length)});
}
