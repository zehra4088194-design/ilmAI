import { confirmedEmail } from '@/lib/confirmed-email';
import { NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import { BOARDS, GRADE_LEVELS } from '@/lib/constants';
import { EDUCATION_LEVELS } from '@/lib/constants/university';
import { createInstitutionalJoinRequestFromSignup } from '@/lib/school-erp/join-request-signup';
import { notifyUser } from '@/lib/notifications';
import { needsProfileCompletion, validEarlyLearningClass, validStudyGrade, validStudentGender, validStudyText, hasStudyText } from '@/lib/utils/checkProfileComplete';

// Best-effort welcome notification — fired once, right after a brand-new profile row is
// inserted below (never on the repeat calls this route also gets on every OAuth/normal login).
// Never awaited by the caller and every failure is swallowed inside notifyUser() itself, so a
// slow/misconfigured Brevo or WhatsApp worker can never delay or break sign-up.
function sendWelcomeNotification(fullName: string, email: string | null, userId: string) {
  const name = fullName || 'there';
  void notifyUser({
    userId,
    email: email
      ? {
          subject: `Welcome to ilm AI, ${name}! 🎉`,
          html: `
            <!DOCTYPE html>
            <html>
              <head>
                <style>
                  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #333; }
                  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 8px 8px 0 0; text-align: center; }
                  .content { background: #f9fafb; padding: 30px; border-radius: 0 0 8px 8px; }
                  .footer { color: #666; font-size: 12px; margin-top: 20px; text-align: center; }
                </style>
              </head>
              <body>
                <div class="container">
                  <div class="header"><h1>Welcome to ilm AI 🎉</h1></div>
                  <div class="content">
                    <p>Hi ${name},</p>
                    <p>Your account is ready. ilm AI has AI-powered lectures, practice tests, flashcards, and past papers tailored to your class and board — jump back in any time at ilmai.study.</p>
                    <p style="margin-top: 30px; color: #666;">Best regards,<br>The ilm AI Team</p>
                  </div>
                  <div class="footer"><p>This is an automated email. Please do not reply to this address.</p></div>
                </div>
              </body>
            </html>
          `,
          text: `Welcome to ilm AI, ${name}!\n\nYour account is ready. Jump back in any time at ilmai.study.\n\nBest regards,\nThe ilm AI Team`,
        }
      : undefined,
    whatsapp: {
      message: `Welcome to ilm AI, ${name}! 🎉 Your account is ready — head to ilmai.study to start studying. Reply STOP if you'd rather not get WhatsApp updates from us.`,
    },
  }).catch((error) => console.error('[ensure-profile] Welcome notification failed:', error));
}

function isMissingAcademicInstitutionColumn(error: { code?: string; message?: string } | null) {
  return (
    error?.code === '42703' || error?.code === 'PGRST204' || Boolean(error?.message?.includes('academic_institution_'))
  );
}

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Authentication is required' }, { status: 401 });

  const metadata = user.user_metadata || {};
  let role =
    metadata.role === 'parent'
      ? 'parent'
      : metadata.role === 'teacher'
        ? 'teacher'
        : 'student';
  const signupInstitutionId =
    typeof metadata.signup_institution_id === 'string' ? metadata.signup_institution_id : null;
  const signupRoleRequested =
    metadata.signup_role_requested === 'teacher' || metadata.signup_role_requested === 'student'
      ? metadata.signup_role_requested
      : null;
  const username = typeof metadata.username === 'string' ? metadata.username.trim().toLowerCase() : null;
  const gender = validStudentGender(metadata.gender) ? metadata.gender : null;
  const preferredLanguage = metadata.preferred_language === 'roman-ur' ? 'roman-ur' : 'en';
  const phone = typeof metadata.phone === 'string' ? metadata.phone.trim().replace(/\s+/g, ' ') : null;
  const educationLevel = EDUCATION_LEVELS.some((level) => level.value === metadata.education_level)
    ? metadata.education_level
    : 'school';
  const gradeLevel = GRADE_LEVELS.some((grade) => grade.value === metadata.grade_level) ? metadata.grade_level : null;
  const universityProgram =
    validStudyText(metadata.university_program) ? metadata.university_program.trim() : null;
  const universitySemester =
    validStudyText(metadata.university_semester) ? metadata.university_semester.trim() : null;
  const board = BOARDS.some((item) => item.value === metadata.board) ? metadata.board : null;
  const academicInstitutionName =
    typeof metadata.academic_institution_name === 'string' ? metadata.academic_institution_name.trim() || null : null;
  const academicInstitutionType = EDUCATION_LEVELS.some((level) => level.value === metadata.academic_institution_type)
    ? metadata.academic_institution_type
    : educationLevel;
  const dateOfBirth =
    typeof metadata.date_of_birth === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(metadata.date_of_birth)
      ? metadata.date_of_birth
      : null;
  const earlyLearningClass = validEarlyLearningClass(metadata.early_learning_class, dateOfBirth) ? metadata.early_learning_class : null;
  const onboardingCompleted = !needsProfileCompletion({ role, gender, grade_level: gradeLevel, early_learning_class: earlyLearningClass, education_level: educationLevel, university_program: universityProgram, university_semester: universitySemester, date_of_birth: dateOfBirth });
  const admin = (await createAdminClient()) as any;
  const { data: existing } = await admin
    .from('profiles')
    .select('id, email, role, username, gender, grade_level, early_learning_class, education_level, university_program, university_semester, board, date_of_birth, phone')
    .eq('id', user.id)
    .maybeSingle();

  if (existing) {
    role = existing.role;
  }

  if (!existing) {
    const insertPayload: Record<string, unknown> = {
      id: user.id,
      email: user.email || '',
      full_name: metadata.full_name || user.email?.split('@')[0] || 'Student',
      phone,
      username,
      gender,
      gender_changed_at: gender ? new Date().toISOString() : null,
      date_of_birth: dateOfBirth,
      role,
      education_level: educationLevel,
      grade_level: gradeLevel,
      early_learning_class: gradeLevel ? null : earlyLearningClass,
      board,
      university_program: universityProgram,
      university_semester: universitySemester,
      academic_institution_name: academicInstitutionName,
      academic_institution_type: academicInstitutionType,
      subscription_tier: 'FREE',
      xp: 0,
      level: 1,
      streak: 0,
      total_study_time: 0,
      is_email_verified: Boolean(confirmedEmail(user)),
      is_profile_complete: onboardingCompleted,
      onboarding_completed: onboardingCompleted,
      onboarding_step: 0,
      preferred_language: preferredLanguage,
    };
    let { error } = await admin.from('profiles').insert(insertPayload);
    if (isMissingAcademicInstitutionColumn(error)) {
      delete insertPayload.academic_institution_name;
      delete insertPayload.academic_institution_type;
      const fallback = await admin.from('profiles').insert(insertPayload);
      error = fallback.error;
    }
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // Fires only on the true "new profile" branch — never on the repeat ensure-profile calls a
    // returning user's login also makes.
    sendWelcomeNotification(String(insertPayload.full_name || ''), user.email || null, user.id);
  } else {
    const updates: Record<string, unknown> = {};
    const email = confirmedEmail(user);
    updates.is_email_verified = !!email && email === existing.email?.trim().toLowerCase();
    updates.preferred_language = preferredLanguage;
    if (phone && !existing.phone) updates.phone = phone;
    if (username && !existing.username) updates.username = username;
    if (gender && !existing.gender) {
      updates.gender = gender;
      updates.gender_changed_at = new Date().toISOString();
    }
    const hasClass = validStudyGrade(existing.grade_level) || validEarlyLearningClass(existing.early_learning_class, existing.date_of_birth);
    if (!hasClass && existing.education_level !== 'university') {
      if (gradeLevel) updates.grade_level = gradeLevel;
      else if (validEarlyLearningClass(metadata.early_learning_class, existing.date_of_birth ?? dateOfBirth)) updates.early_learning_class = metadata.early_learning_class;
      if (metadata.education_level === 'university' && !gradeLevel && !updates.early_learning_class) updates.education_level = 'university';
      else if (gradeLevel) updates.education_level = educationLevel;
    }
    if (board && !existing.board) updates.board = board;
    if (dateOfBirth && !existing.date_of_birth) updates.date_of_birth = dateOfBirth;
    if ((existing.education_level === 'university' || updates.education_level === 'university') && universityProgram && !hasStudyText(existing.university_program)) updates.university_program = universityProgram;
    if ((existing.education_level === 'university' || updates.education_level === 'university') && universitySemester && !hasStudyText(existing.university_semester)) updates.university_semester = universitySemester;
    if (!needsProfileCompletion({ ...existing, ...updates, role })) {
      updates.onboarding_completed = true;
      updates.is_profile_complete = true;
    }
    if (Object.keys(updates).length > 0) {
      const { error } = await admin.from('profiles').update(updates).eq('id', user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (academicInstitutionName) {
      const { error } = await admin
        .from('profiles')
        .update({
          academic_institution_name: academicInstitutionName,
          academic_institution_type: academicInstitutionType,
        })
        .eq('id', user.id);
      if (error && !isMissingAcademicInstitutionColumn(error)) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }
  }

  if (signupInstitutionId && signupRoleRequested) {
    await createInstitutionalJoinRequestFromSignup(
      admin,
      user.id,
      signupInstitutionId,
      signupRoleRequested,
      metadata.full_name || user.email?.split('@')[0] || 'A new user'
    );
  }

  return NextResponse.json({ success: true });
}
