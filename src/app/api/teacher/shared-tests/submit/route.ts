import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { paperQuestions,scoreSharedMcqs } from '@/lib/teacher/shared-paper';
import { accessibleTeacherPaper } from '@/lib/syllabus/server';
import { smartSyllabusEnabled,syllabusRequiredMessage } from '@/lib/syllabus/policy';

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Login required.' }, { status: 401 });

  const body = await req.json();
  const shareId = String(body.shareId || '');
  const answers = body.answers && typeof body.answers === 'object' && !Array.isArray(body.answers) ? body.answers : {};
  if (!shareId) return NextResponse.json({ error: 'Share id is required.' }, { status: 400 });

  const service = createServiceClient() as any;
  const { data: share } = await service
    .from('teacher_test_shares')
    .select('id, student_id, quiz_session_id, status, due_at, teacher_generated_tests(title, paper_snapshot)')
    .eq('id', shareId)
    .maybeSingle();
  if (!share || share.student_id !== user.id) return NextResponse.json({ error: 'Test access denied.' }, { status: 403 });
  if (share.status === 'completed') return NextResponse.json({ error: 'This test has already been submitted.' }, { status: 409 });
  if (share.due_at && new Date(share.due_at).getTime() < Date.now()) return NextResponse.json({ error: 'This test is past its deadline.' }, { status: 410 });

  const test = Array.isArray(share.teacher_generated_tests) ? share.teacher_generated_tests[0] : share.teacher_generated_tests;
  const snapshot=test?.paper_snapshot;
  if(smartSyllabusEnabled()&&!await accessibleTeacherPaper(snapshot))return NextResponse.json({error:syllabusRequiredMessage},{status:409});
  const questions=paperQuestions(snapshot);
  if(!questions.length)return NextResponse.json({error:'This test has no questions.'},{status:409});
  const {mcqScore,mcqTotal,correctCount,incorrectCount,skippedCount,writtenPending}=scoreSharedMcqs(questions,answers);

  if (share.quiz_session_id) {
    await service.from('quiz_sessions').update({
      answers,
      status: 'COMPLETED',
      completed_at: new Date().toISOString(),
      score: mcqScore,
      correct_count: correctCount,
      incorrect_count: incorrectCount,
      skipped_count: skippedCount,
    }).eq('id', share.quiz_session_id).eq('user_id', user.id);
  }
  const { error: shareError } = await service.from('teacher_test_shares').update({
    status: 'completed',
    score: mcqTotal ? mcqScore : 0,
    completed_at: new Date().toISOString(),
  }).eq('id', shareId).eq('student_id', user.id);
  if (shareError) return NextResponse.json({ error: shareError.message }, { status: 500 });

  return NextResponse.json({ submitted: true, mcqScore, mcqTotal, writtenPending });
}
