import 'server-only';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { mobileJson } from '@/lib/supabase/mobile-context';
import { SUBSCRIPTION_SETTINGS_KEY } from '@/lib/platform-settings/shared';
import { buildParentAnalytics, studyWindow, QUIZ_LIMIT, STUDY_LIMIT, ROUTINE_LIMIT } from './mobile-parent-analytics';

/** Native read-only detail. Match web analytics/reports' linked student's plan,
 * not a caller-supplied plan, parent profile or arbitrary child ID. The deliberately
 * new server projection of completed-quiz totals is justified by the existing family
 * feature; raw quiz records/questions/answers remain inaccessible to the parent client. */
export async function mobileParentProgress(req: NextRequest) {
  const linkId = z.string().uuid().safeParse(req.nextUrl.searchParams.get('linkId'));
  if (!linkId.success || req.nextUrl.searchParams.size !== 1) return mobileJson({error:'Choose an approved family link.'},400);
  const db = await createClient();
  const {data:{user},error:authError} = await db.auth.getUser();
  if (authError || !user || user.is_anonymous) return mobileJson({error:'Login required.'},401);
  const parent = await db.from('profiles').select('id,role').eq('id',user.id).maybeSingle();
  if (parent.error) return mobileJson({error:'Family progress unavailable.'},503);
  if (parent.data?.id !== user.id || parent.data.role !== 'parent') return mobileJson({error:'Parent account required.'},403);
  const currentLink = () => db.from('parent_student_links').select('id,parent_id,student_id,status')
    .eq('id',linkId.data).eq('parent_id',user.id).eq('status','approved').maybeSingle();
  const link = await currentLink();
  if (link.error) return mobileJson({error:'Family progress unavailable.'},503);
  const relation = link.data;
  if (!relation?.student_id || relation.id !== linkId.data || relation.parent_id !== user.id || relation.status !== 'approved')
    return mobileJson({error:'Approved family connection required.'},403);
  const student = await db.from('profiles').select('id,role,full_name,grade_level,board,subscription_tier,subscription_expires_at')
    .eq('id',relation.student_id).maybeSingle();
  if (student.error) return mobileJson({error:'Family progress unavailable.'},503);
  if (student.data?.id !== relation.student_id || student.data.role !== 'student') return mobileJson({error:'Approved student required.'},403);
  const expires=student.data.subscription_expires_at;
  const active=!expires||Date.parse(expires)>Date.now();
  const tier = active&&(student.data.subscription_tier === 'PRO' || student.data.subscription_tier === 'ELITE') ? student.data.subscription_tier : 'FREE';
  // Only the exact admin settings row and narrow quiz/study numeric projections
  // use service role. Missing/malformed settings cannot unlock any child data.
  const service = createServiceClient();
  const settings = await service.from('platform_settings').select('value').eq('key',SUBSCRIPTION_SETTINGS_KEY).maybeSingle();
  if (settings.error || !settings.data?.value) return mobileJson({error:'Plan settings unavailable.'},503);
  const root = settings.data.value as {subscriptionPlans?:Record<string,{access?:{parentDashboard?:unknown;parentReports?:unknown}}>};
  const access = root.subscriptionPlans?.[tier]?.access;
  if (typeof access?.parentDashboard !== 'boolean' || typeof access.parentReports !== 'boolean')
    return mobileJson({error:'Plan settings unavailable.'},503);
  if (!access.parentDashboard) return mobileJson({locked:true,reportsAvailable:false},200);
  const stillApproved = async () => {
    const found=await currentLink();
    if(found.error)return null;
    return found.data?.id===relation.id && found.data.parent_id===user.id &&
      found.data.status==='approved' && found.data.student_id===relation.student_id;
  };
  // Current quiz SELECT RLS allows only the learner. The explicit parent
  // permission is enforced here, immediately before a server-only, exact-child
  // completed-quiz counter projection. No quiz or study-session IDs, content, answer keys or raw rows
  // are returned. Subject catalog IDs are used internally for aggregation.
  const before=await stillApproved();
  if(before===null)return mobileJson({error:'Family progress unavailable.'},503);
  if(!before)return mobileJson({error:'Approved family connection required.'},403);
  const now = new Date();
  const window = studyWindow(now);
  const [quizzes,snapshots,studies,routines] = await Promise.all([
    service.from('quiz_sessions').select('subject_id,score,correct_count,incorrect_count,skipped_count',{count:'exact'})
      .eq('user_id',relation.student_id).eq('status','COMPLETED').order('completed_at',{ascending:false}).order('id',{ascending:false}).limit(QUIZ_LIMIT),
    db.from('student_weekly_snapshots').select('week_start,study_minutes,quizzes_completed,average_score,xp_earned')
      .eq('student_id',relation.student_id).order('week_start',{ascending:false}).limit(12),
    // The current study-session RLS is learner-only. Exact approved-child
    // bounded numeric projection uses the same service role boundary as quiz counts.
    service.from('study_sessions').select('subject_id,date,duration')
      .eq('user_id',relation.student_id).gte('date',window.start).lte('date',window.end)
      .order('date',{ascending:false}).order('id',{ascending:false}).limit(STUDY_LIMIT+1),
    // Existing approved-parent RLS applies to routine test summaries.
    db.from('routine_tests').select('status,score').eq('student_id',relation.student_id)
      .order('scheduled_at',{ascending:false}).order('id',{ascending:false}).limit(ROUTINE_LIMIT+1),
  ]);
  if (quizzes.error || quizzes.count===null || snapshots.error || studies.error || routines.error) return mobileJson({error:'Family progress unavailable.'},503);
  // Public subject labels only, obtained from IDs found in authorized records.
  // Chunk bounded IN filters so the REST URL cannot grow without limit.
  const ids = [...new Set([...(quizzes.data||[]),...(studies.data||[]).slice(0,STUDY_LIMIT)]
    .map(row=>row.subject_id).filter((id):id is string=>typeof id==='string'&&z.string().uuid().safeParse(id).success))];
  const subjectBatches = Array.from({length:Math.ceil(ids.length/50)},(_,i)=>ids.slice(i*50,(i+1)*50));
  const subjectResults = await Promise.all(subjectBatches.map(batch=>db.from('subjects').select('id,name').in('id',batch)));
  if(subjectResults.some(result=>result.error))return mobileJson({error:'Family progress unavailable.'},503);
  const subjects = subjectResults.flatMap(result=>result.data||[]);
  const analytics = buildParentAnalytics(quizzes.data||[],studies.data||[],routines.data||[],subjects,now);
  const nonnegative=(n:unknown)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0?n:0;
  const summary=(quizzes.data||[]).reduce((out,q)=>({
    recentCount:out.recentCount+1,
    correct:out.correct+nonnegative(q.correct_count),
    incorrect:out.incorrect+nonnegative(q.incorrect_count),
    skipped:out.skipped+nonnegative(q.skipped_count),
  }),{recentCount:0,correct:0,incorrect:0,skipped:0});
  // Existing reports only; never issue AI calls, create records, or include predictions.
  const reports = access.parentReports
    ? await db.from('parent_weekly_reports').select('week_start_date,summary')
      .eq('parent_id', user.id).eq('student_id',relation.student_id).order('week_start_date',{ascending:false}).limit(8)
    : {data:[],error:null};
  if (reports.error) return mobileJson({error:'Family reports unavailable.'},503);
  const after=await stillApproved();
  if(after===null)return mobileJson({error:'Family progress unavailable.'},503);
  if(!after)return mobileJson({error:'Approved family connection required.'},403);
  return mobileJson({
    locked:false,reportsAvailable:access.parentReports,
    student:{name:student.data.full_name,grade:student.data.grade_level,board:student.data.board},
    quizSummary:{...summary,totalCompleted:quizzes.count,limit:QUIZ_LIMIT},
    analytics,
    snapshots:(snapshots.data||[]).map(s=>({week_start:s.week_start,study_minutes:nonnegative(s.study_minutes),quizzes_completed:nonnegative(s.quizzes_completed),average_score:typeof s.average_score==='number'&&Number.isFinite(s.average_score)&&s.average_score>=0&&s.average_score<=100?s.average_score:null,xp_earned:nonnegative(s.xp_earned)})), reports:(reports.data||[]).map(r=>{
      const stats=r.summary&&typeof r.summary==='object'&&!Array.isArray(r.summary)?r.summary:{};
      return {week_start_date:r.week_start_date,study_minutes:nonnegative(stats.study_minutes),
        quizzes_completed:nonnegative(stats.quizzes_completed),xp_earned:nonnegative(stats.xp_earned)};
    }),
  });
}

