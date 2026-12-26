'use server';
import { buildVerifiedClassQuizTemplate } from '@/lib/teacher/class-quiz-template';

import { redirect } from 'next/navigation';
import { randomInt } from 'node:crypto';
import { checkDailyLimit } from '@/lib/rate-limit';
import { revalidatePath } from 'next/cache';
import { nanoid } from 'nanoid';
import slugify from 'slugify';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { gatewayChat } from '@/lib/ai/gateway';
import { resolveAiRoutingProvider } from '@/lib/platform-settings/server';
import { createNotificationsIfEnabled } from '@/lib/notifications/preferences';
import { getLiveClassRoomServiceClient } from '@/lib/live-classes/livekit';
import { getTeacherClassroomLimit, getTeacherStudentLimit, getTeacherUsage } from '@/lib/teacher/capacity';

function code() {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
}

async function getTeacherTier(supabase: any, userId: string) {
  const { data: profile } = await supabase.from('profiles').select('role, subscription_tier').eq('id', userId).maybeSingle();
  return ['PRO', 'ELITE'].includes(String(profile?.subscription_tier)) ? String(profile.subscription_tier) as 'PRO'|'ELITE' : 'FREE';
}

export async function createTeacherClass(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'teacher' && profile?.role !== 'admin') redirect('/dashboard');
  const tier = await getTeacherTier(supabase, user.id);
  const usage = await getTeacherUsage(user.id);
  const classroomLimit = await getTeacherClassroomLimit(tier);
  if (classroomLimit !== null && usage.classrooms >= classroomLimit) throw new Error(`${tier} plan allows ${classroomLimit} classroom(s). Upgrade or ask the admin to increase the limit.`);
  const { data, error } = await db.from('teacher_classes').insert({
    teacher_id: user.id,
    name: formData.get('name'),
    subject_id: formData.get('subject_id') || null,
    grade_level: formData.get('grade_level') || null,
    board: formData.get('board') || null,
    join_code: code(),
  }).select('id').single();
  if (error) throw new Error(error.message);
  revalidatePath('/teacher');
  redirect(`/teacher/classes/${data.id}`);
}

export async function joinTeacherClass(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'student') redirect('/join-class?error=student-only');
  const joinCode = String(formData.get('join_code') || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(joinCode)) redirect('/join-class?error=not-found');
  if (!(await checkDailyLimit(user.id, 'erp_mutation:join-teacher-class', 15)).success) redirect('/join-class?error=rate-limit');
  // Existing class RLS deliberately prevents nonmembers from enumerating teachers' classes.
  // Only this server-side, rate-limited exact code lookup can create a student-initiated enrollment.
  const service = createServiceClient() as any;
  const { data: klass, error: classError } = await service.from('teacher_classes').select('id, teacher_id').eq('join_code', joinCode).maybeSingle();
  if (classError || !klass || klass.teacher_id === user.id) redirect('/join-class?error=not-found');
  const { data: owner } = await service.from('profiles').select('role, subscription_tier, subscription_expires_at').eq('id', klass.teacher_id).maybeSingle();
  if (owner?.role !== 'teacher' && owner?.role !== 'admin') redirect('/join-class?error=not-found');
  const expiry=owner.subscription_expires_at;
  const tier: 'PRO'|'ELITE'|'FREE' = (expiry==null || Date.parse(expiry)>Date.now()) && (owner.subscription_tier==='PRO' || owner.subscription_tier==='ELITE') ? owner.subscription_tier : 'FREE';
  const limit = await getTeacherStudentLimit(tier);
  const { data: teacherClasses, error: classesError } = await service.from('teacher_classes').select('id').eq('teacher_id', klass.teacher_id);
  if (classesError) redirect('/join-class?error=unavailable');
  const classIds = (teacherClasses || []).map((row: any) => row.id);
  const { data: currentEnrollments, error: enrollmentError } = classIds.length ? await service.from('class_enrollments').select('student_id').in('class_id', classIds) : { data: [], error: null };
  if (enrollmentError) redirect('/join-class?error=unavailable');
  const uniqueStudentIds = new Set((currentEnrollments || []).map((row: any) => row.student_id));
  if (!uniqueStudentIds.has(user.id) && limit !== null && uniqueStudentIds.size >= limit) redirect('/join-class?error=class-capacity');
  const { error } = await service.from('class_enrollments').upsert({ class_id: klass.id, student_id: user.id }, { onConflict: 'class_id,student_id' });
  if (error) redirect('/join-class?error=unavailable');
  revalidatePath('/join-class');
  revalidatePath('/messages');
  redirect('/join-class?joined=1');
}

export async function createClassAssignment(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const service = createServiceClient() as any;
  const classId = String(formData.get('class_id'));
  const { data: assignment } = await db.from('class_assignments').insert({ class_id: classId, title: formData.get('title'), description: formData.get('description'), due_date: formData.get('due_date') || null, max_marks: Number(formData.get('max_marks') || 0) || null, attachment_url: formData.get('attachment_url') || null }).select('id, title').single();
  const { data: enrollments } = await db.from('class_enrollments').select('student_id').eq('class_id', classId);
  if (assignment && enrollments?.length) await createNotificationsIfEnabled(service, 'studyReminders', enrollments.map((row: { student_id: string }) => ({ user_id: row.student_id, type: 'SYSTEM', title: 'New class assignment', message: assignment.title, link: `/teacher/classes/${classId}` })));
  revalidatePath(`/teacher/classes/${classId}`);
}

export async function createClassLecture(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const classId = String(formData.get('class_id'));
  await db.from('class_lectures').insert({ class_id: classId, title: formData.get('title'), video_url: formData.get('video_url') || null, resource_url: formData.get('resource_url') || null, chapter_id: formData.get('chapter_id') || null });
  revalidatePath(`/teacher/classes/${classId}`);
}

export async function markClassAttendance(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const classId = String(formData.get('class_id'));
  const studentId = String(formData.get('student_id'));
  const status = String(formData.get('status') || 'present');
  const sessionDate = String(formData.get('session_date') || new Date().toISOString().slice(0, 10));
  const { data: { user } } = await supabase.auth.getUser();
  await db.from('class_attendance').upsert({ class_id: classId, student_id: studentId, session_date: sessionDate, status, marked_by: user?.id || null }, { onConflict: 'class_id,student_id,session_date' });
  revalidatePath(`/teacher/classes/${classId}`);
}

export async function createClassQuizTemplate(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const classId = String(formData.get('class_id'));
  const count=Number(formData.get('count')||10);
  const {data:klass}=await db.from('teacher_classes').select('subject_id,grade_level,board,teacher_id').eq('id',classId).maybeSingle();
  if(!klass||klass.teacher_id!==user.id)return {status:'error',error:'Class access denied'};
  if(!klass.subject_id||!klass.grade_level||!klass.board)return {status:'error',error:'Set the class subject, class level and board first.'};
  try{
    const paper=await buildVerifiedClassQuizTemplate(klass.subject_id,klass.grade_level,klass.board,count);
    const {error}=await supabase.from('quiz_sessions').insert({user_id:user.id,subject_id:klass.subject_id,chapter_ids:paper.chapterIds,questions:paper.questions,current_index:0,answers:{},status:'NOT_STARTED',mode:'TEST',total_marks:paper.totalMarks,class_id:classId} as any);
    if(error)return {status:'error',error:'Quiz template could not be saved.'};
  }catch(error){return {status:'error',error:error instanceof Error?error.message:'Unable to load the verified question bank.'};}
  revalidatePath(`/teacher/classes/${classId}`);
  return { status: 'success' };
}

export async function gradeSubmission(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const submissionId = String(formData.get('submission_id'));
  const classId = String(formData.get('class_id'));
  await db.from('assignment_submissions').update({ marks_awarded: Number(formData.get('marks_awarded') || 0), feedback: formData.get('feedback') || null, graded_at: new Date().toISOString() }).eq('id', submissionId);
  revalidatePath(`/teacher/classes/${classId}`);
}

export async function startLiveSession(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const service = createServiceClient() as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const classId = String(formData.get('class_id') || '');
  const title = String(formData.get('title') || '').trim() || 'Live class';
  const { data: klass } = await db.from('teacher_classes').select('id, name, teacher_id').eq('id', classId).maybeSingle();
  if (!klass || klass.teacher_id !== user.id) redirect(`/teacher/classes/${classId}`);
  const roomName = `class-${slugify(klass.name, { lower: true, strict: true }).slice(0, 40)}-${nanoid(6)}`;
  const { data: session, error } = await db.from('class_live_sessions').insert({ class_id: classId, title, livekit_room_name: roomName, created_by: user.id, status: 'live' }).select('id').single();
  if (error || !session) redirect(`/teacher/classes/${classId}?error=live-start-failed`);
  const { data: enrollments } = await db.from('class_enrollments').select('student_id').eq('class_id', classId);
  if (enrollments?.length) await createNotificationsIfEnabled(service, 'studyReminders', enrollments.map((row: { student_id: string }) => ({ user_id: row.student_id, type: 'SYSTEM', title: `🔴 ${klass.name} is live now`, message: title, link: `/live-class/${session.id}` })));
  revalidatePath(`/teacher/classes/${classId}`);
  redirect(`/live-class/${session.id}`);
}

export async function endLiveSession(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const sessionId = String(formData.get('session_id') || '');
  const classId = String(formData.get('class_id') || '');
  const { data: session } = await db.from('class_live_sessions').select('id, livekit_room_name, teacher_classes(teacher_id)').eq('id', sessionId).maybeSingle();
  const klass = Array.isArray(session?.teacher_classes) ? session.teacher_classes[0] : session?.teacher_classes;
  if (!session || klass?.teacher_id !== user.id) redirect(`/teacher/classes/${classId}`);
  await db.from('class_live_sessions').update({ status: 'ended', ended_at: new Date().toISOString() }).eq('id', sessionId);
  try { await getLiveClassRoomServiceClient().deleteRoom(session.livekit_room_name); } catch {}
  revalidatePath(`/teacher/classes/${classId}`);
  redirect(`/teacher/classes/${classId}`);
}

export async function draftAiSubmissionFeedback(formData: FormData) {
  const { withAuthenticatedWallet } = await import('@/lib/wallet/metering-context');
  return withAuthenticatedWallet('teacher_feedback', () => draftAiSubmissionFeedbackRaw(formData));
}
async function draftAiSubmissionFeedbackRaw(formData: FormData) {
  const supabase = await createClient();
  const db = supabase as any;
  const submissionId = String(formData.get('submission_id'));
  const assignmentId = String(formData.get('assignment_id'));
  const classId = String(formData.get('class_id'));
  const provider = await resolveAiRoutingProvider('studyTools');
  const result = await gatewayChat({ provider, strictProvider: true, routingPolicy: 'text', tier: 'mini', messages: [
    { role: 'system', content: 'Draft concise teacher feedback for a student assignment. The teacher will review and edit it before saving. Return plain text only.' },
    { role: 'user', content: `Assignment: ${formData.get('assignment_title')}\nSubmission:\n${formData.get('submission_text') || ''}` },
  ], maxTokens: 500, temperature: 0.35 });
  await db.from('assignment_submissions').update({ ai_feedback: result.text }).eq('id', submissionId);
  revalidatePath(`/teacher/classes/${classId}/assignments/${assignmentId}/grade`);
}
