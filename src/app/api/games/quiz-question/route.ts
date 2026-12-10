import { readAll,syllabusDb } from '@/lib/syllabus/server';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { getPlatformSettings } from '@/lib/platform-settings/server';
import { getPlanFromSettings } from '@/lib/platform-settings/shared';
import type { SubscriptionTier } from '@/types';

export const runtime = 'nodejs';

function matchesScienceGroup(
  subject: { id: string; name: string; slug: string; stream: string | null; is_optional: boolean },
  scienceGroup: string | null,
  optionalSubjectIds: string[],
) {
  if (!subject.is_optional) return true;
  if (optionalSubjectIds.includes(subject.id)) return true;
  if (!scienceGroup) return false;
  const identity = `${subject.name} ${subject.slug} ${subject.stream || ''}`.toLowerCase();
  return scienceGroup === 'biology'
    ? identity.includes('biology') || identity.includes('pre-medical')
    : identity.includes('computer');
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase
    .from('profiles')
    .select('subscription_tier, board, grade_level, optional_subject_ids, science_group')
    .eq('id', user.id)
    .maybeSingle();
  const tier = (profile?.subscription_tier || 'FREE') as SubscriptionTier;
  const settings = await getPlatformSettings();
  if (!getPlanFromSettings(settings, tier).access.games) {
    return NextResponse.json({ error: 'Live games are available on Pro and Elite.' }, { status: 402 });
  }
  if (!profile?.board || !profile.grade_level) {
    return NextResponse.json({ error: 'Complete your class and board profile before playing.' }, { status: 400 });
  }

  const db = createServiceClient() as any;
  const { data: subjects, error: subjectError } = await db
    .from('subjects')
    .select('id, name, slug, stream, is_optional')
    .eq('is_active', true)
    .contains('boards', [profile.board])
    .contains('grade_levels', [profile.grade_level]);
  if (subjectError) return NextResponse.json({ error: 'Subjects could not be loaded.' }, { status: 500 });

  const optionalSubjectIds = profile.optional_subject_ids || [];
  const subjectIds = (subjects || [])
    .filter((subject: any) => matchesScienceGroup(subject, profile.science_group, optionalSubjectIds))
    .map((subject: any) => subject.id);
  if (!subjectIds.length) {
    return NextResponse.json({ error: 'No subjects are configured for your class yet.' }, { status: 404 });
  }

  const excludedIds = (req.nextUrl.searchParams.get('exclude') || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
    .slice(0, 20);
  try {
    const books=await readAll<{id:string;subject_id:string}>(()=>syllabusDb().from('smart_syllabus_books').select('id,subject_id').in('subject_id',subjectIds).eq('board',profile.board).eq('grade_level',profile.grade_level).order('id'));
    if(!books.length)return NextResponse.json({error:'No approved syllabus book exists for your class and board.'},{status:404});
    const bookById=new Map(books.map(b=>[b.id,b]));
    const excluded=new Set(excludedIds);
    const rows=await readAll<{id:string;node_id:string;book_id:string;question_text:string;options:string[];correct_index:number|null}>(()=>syllabusDb().from('smart_syllabus_active_questions').select('id,node_id,book_id,question_text,options,correct_index').in('book_id',books.map(b=>b.id)).eq('question_type','mcq').order('id'));
    const pool=rows.filter(q=>!excluded.has(q.id)&&Array.isArray(q.options)&&q.options.length>=2&&q.correct_index!==null&&q.correct_index>=0&&q.correct_index<q.options.length);
    if(!pool.length)return NextResponse.json({error:'No more approved MCQs for your class.'},{status:404});
    const q=pool[Math.floor(Math.random()*pool.length)]!;
    const {data:node}=await syllabusDb().from('smart_syllabus_tree').select('title').eq('id',q.node_id).maybeSingle();
    const subject=(subjects||[]).find((s:any)=>s.id===bookById.get(q.book_id)?.subject_id);
    return NextResponse.json({question:{id:q.id,text:q.question_text,options:q.options,correctIndex:q.correct_index,subjectName:subject?.name||'Subject',chapterName:node?.title||'Approved topic'}});
  } catch{return NextResponse.json({error:'Approved questions could not be loaded.'},{status:503});}
}
