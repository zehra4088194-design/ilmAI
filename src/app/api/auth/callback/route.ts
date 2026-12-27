import { confirmedEmail } from '@/lib/confirmed-email';
import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';
import type { Database } from '@/lib/supabase/database.types';
import { needsProfileCompletion, studentCompletionPath, validEarlyLearningClass, validStudyGrade, validStudyText, hasStudyText } from '@/lib/utils/checkProfileComplete';
import { BOARDS, GRADE_LEVELS } from '@/lib/constants';
import { nanoid } from 'nanoid';
import { LOCALE_COOKIE_NAME } from '@/lib/i18n/config';
import { getRequestSiteUrl } from '@/lib/utils/siteUrl';
import { createInstitutionalJoinRequestFromSignup } from '@/lib/school-erp/join-request-signup';
import { resolveMembershipRedirect } from '@/lib/auth/resolveMembershipRedirect';
import { decodeSessionIdFromJwt, enforceSessionLimit } from '@/lib/auth/enforceSessionLimit';
import { isYoungLearnerByAge } from '@/lib/kids/eligibility';

type BoardType = Database['public']['Enums']['board_type'];
type GradeLevel = Database['public']['Enums']['grade_level'];
type EducationLevel = 'school' | 'college' | 'university';

function resolveBoard(value: unknown): BoardType | null {
  return typeof value === 'string' && BOARDS.some((board) => board.value === value) ? (value as BoardType) : null;
}

function resolveGradeLevel(value: unknown): GradeLevel | null {
  return typeof value === 'string' && GRADE_LEVELS.some((grade) => grade.value === value)
    ? (value as GradeLevel)
    : null;
}

// 'admin' is deliberately absent: user_metadata is client-writable (supabase.auth.updateUser),
// so honouring it here would let any signed-in user escalate themselves to admin on their next
// login. /api/auth/ensure-profile already omits it for the same reason — admins are provisioned
// directly on the profiles row, never declared at signup.
function resolveRole(value: unknown): Database['public']['Enums']['user_role'] | null {
  return value === 'parent' || value === 'teacher' || value === 'student' ? value : null;
}

function resolveEducationLevel(value: unknown): EducationLevel | null {
  return value === 'school' || value === 'college' || value === 'university' ? value : null;
}

function resolveGender(value: unknown): 'girl' | 'boy' | null {
  return value === 'girl' || value === 'boy' ? value : null;
}

function resolveDateOfBirth(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function resolvePhone(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const phone = value.trim().replace(/\s+/g, ' ');
  const digits = phone.replace(/\D/g, '');
  return phone.length >= 7 &&
    phone.length <= 24 &&
    digits.length >= 7 &&
    digits.length <= 15 &&
    /^[+()0-9\s-]+$/.test(phone)
    ? phone
    : null;
}

function isMissingAcademicInstitutionColumn(error: { code?: string; message?: string } | null) {
  return (
    error?.code === '42703' || error?.code === 'PGRST204' || Boolean(error?.message?.includes('academic_institution_'))
  );
}

async function ensureParentInvite(parentId: string) {
  try {
    const admin = await createAdminClient();
    const { data: existing } = await (admin.from('parent_student_links') as any)
      .select('id')
      .eq('parent_id', parentId)
      .eq('status', 'pending')
      .is('student_id', null)
      .gt('invite_expires_at', new Date().toISOString())
      .maybeSingle();
    if (existing) return;

    await (admin.from('parent_student_links') as any).insert({
      id: crypto.randomUUID(),
      parent_id: parentId,
      student_id: null,
      status: 'pending',
      invite_code: `SV-${nanoid(6).toUpperCase()}`,
      invite_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
  } catch (error) {
    console.error('[auth/callback] Parent invite auto-create failed:', error);
  }
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const { searchParams } = requestUrl;
  const origin = getRequestSiteUrl(request);
  const code = searchParams.get('code');
  const requestedRedirect = searchParams.get('redirect') || '/dashboard';
  // Resolving through the URL parser rather than string prefixes catches the forms a
  // startsWith('/') check misses: "/\evil.com" and its %5C spelling parse as protocol-relative,
  // so Location would send the user off-site right after a successful login.
  const resolvedRedirect = new URL(requestedRedirect, origin);
  const redirectTo =
    resolvedRedirect.origin === origin
      ? `${resolvedRedirect.pathname}${resolvedRedirect.search}${resolvedRedirect.hash}`
      : '/dashboard';
  const isParentLinkRedirect = redirectTo.startsWith('/parent-link');
  const redirectRole = resolveRole(searchParams.get('role'));
  const redirectEducationLevel = resolveEducationLevel(searchParams.get('education_level'));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const currentSessionId = data.session?.access_token ? decodeSessionIdFromJwt(data.session.access_token) : null;
      await enforceSessionLimit(data.user.id, currentSessionId);

      const userMetadata = data.user.user_metadata;
      // Fetched early so metadataRole (below) can tell "brand-new OAuth sign-up" apart from
      // "existing account signing in again" — see that computation for why this ordering matters.
      const profileReader = await createAdminClient();
      const { data: existingProfile, error: lookupError } = await (profileReader
        .from('profiles')
        .select(
          'id, email, is_email_verified, role, username, gender, board, grade_level, early_learning_class, education_level, university_program, university_semester, onboarding_completed, is_profile_complete, preferred_language, date_of_birth, phone'
        )
        .eq('id', data.user.id)
        .maybeSingle() as any);
      // The authenticated exchange supplied the exact user ID. Failure is not proof that
      // a profile is absent; do not create/overwrite a returning user's profile on error.
      if (lookupError) return NextResponse.redirect(`${origin}/login?error=profile_setup_failed`);

      // `redirectRole` is just a URL query hint (?role=teacher on the OAuth redirect link) — real
      // signup metadata (userMetadata.role) always wins when present. For an EXISTING profile,
      // that URL hint must NOT be trusted at all: an admin-invited school owner/teacher signing in
      // via Google/Facebook (their profile already has role='teacher', set at invite time, with no
      // userMetadata.role since neither OAuth provider supplies one) was having that hint silently
      // reset their role back to 'student' on every single login — a real bug, found by testing an
      // actual invited-then-Google-login account. Only a genuinely new profile falls back to the hint.
      const metadataRole = resolveRole(userMetadata?.role) ?? (existingProfile ? null : redirectRole);
      const metadataBoard = resolveBoard(userMetadata?.board);
      const metadataGradeLevel = resolveGradeLevel(userMetadata?.grade_level);
      const metadataEducationLevel =
        resolveEducationLevel(userMetadata?.education_level) ?? (existingProfile ? null : redirectEducationLevel);
      const metadataGender = resolveGender(userMetadata?.gender);
      const metadataAcademicInstitutionName =
        typeof userMetadata?.academic_institution_name === 'string'
          ? userMetadata.academic_institution_name.trim() || null
          : null;
      const metadataAcademicInstitutionType =
        resolveEducationLevel(userMetadata?.academic_institution_type) ?? metadataEducationLevel;
      const metadataUsername =
        typeof userMetadata?.username === 'string' ? userMetadata.username.trim().toLowerCase() : null;
      const metadataPreferredLanguage =
        userMetadata?.preferred_language === 'roman-ur' || userMetadata?.preferred_language === 'en'
          ? userMetadata.preferred_language
          : null;
      const metadataDateOfBirth = resolveDateOfBirth(userMetadata?.date_of_birth);
      const metadataPhone = resolvePhone(userMetadata?.phone);
      const metadataUniversityProgram =
        typeof userMetadata?.university_program === 'string' ? userMetadata.university_program.trim() || null : null;
      const metadataUniversitySemester =
        typeof userMetadata?.university_semester === 'string' ? userMetadata.university_semester.trim() || null : null;
      const signupInstitutionId =
        typeof userMetadata?.signup_institution_id === 'string' ? userMetadata.signup_institution_id : null;
      const signupRoleRequested =
        userMetadata?.signup_role_requested === 'teacher' || userMetadata?.signup_role_requested === 'student'
          ? userMetadata.signup_role_requested
          : null;

      const resolvedRole = existingProfile?.role ?? metadataRole ?? 'student';
      // A young child (RegisterForm's isYoungChild shortcut, including the dedicated "I'm a Kid"
      // identity) is never asked gender/board/grade/education, so onboarding_completed stays false
      // for them here too — consistent with how /api/auth/ensure-profile (the immediate-session
      // twin of this route) already leaves it. What matters is the POST-SIGNUP DESTINATION below:
      // without this flag, a young child whose signup required email confirmation would fall
      // through to the needsProfileCompletion()/onboarding_completed redirect chain and land on
      // /onboarding/complete-profile or /onboarding/class instead of /kids. date_of_birth falls
      // back to the existing profile row so a returning young child (e.g. re-clicking an old
      // confirmation link) still resolves correctly.
      const isYoungChild =
        resolvedRole === 'student' &&
        isYoungLearnerByAge(metadataDateOfBirth ?? existingProfile?.date_of_birth ?? null);
      const metadataEarlyClass = validEarlyLearningClass(userMetadata?.early_learning_class, metadataDateOfBirth ?? existingProfile?.date_of_birth)
        ? userMetadata.early_learning_class : null;
      const metadataOnboardingCompleted = !needsProfileCompletion({
        role: resolvedRole, gender: metadataGender, grade_level: metadataGradeLevel,
        early_learning_class: metadataEarlyClass, education_level: metadataEducationLevel || 'school',
        university_program: metadataUniversityProgram, university_semester: metadataUniversitySemester,
        date_of_birth: metadataDateOfBirth,
      });
      let profileForRedirect: {
        role: Database['public']['Enums']['user_role'];
        username: string | null;
        gender: 'girl' | 'boy' | null;
        board: Database['public']['Enums']['board_type'] | null;
        grade_level: Database['public']['Enums']['grade_level'] | null;
        early_learning_class: string | null;
        date_of_birth: string | null;
        education_level: 'school' | 'college' | 'university';
        university_program: string | null;
        university_semester: string | null;
        onboarding_completed: boolean;
      };

      if (!existingProfile) {
        const insertPayload: Database['public']['Tables']['profiles']['Insert'] = {
          id: data.user.id,
          email: data.user.email!,
          full_name: data.user.user_metadata?.full_name || data.user.email!.split('@')[0],
          phone: metadataPhone,
          username: metadataUsername,
          gender: metadataGender,
          gender_changed_at: metadataGender ? new Date().toISOString() : null,
          date_of_birth: metadataDateOfBirth,
          avatar_url: data.user.user_metadata?.avatar_url || null,
          board: metadataBoard,
          grade_level: metadataGradeLevel,
          early_learning_class: metadataGradeLevel ? null : metadataEarlyClass,
          education_level: metadataEducationLevel || 'school',
          university_program: metadataUniversityProgram,
          university_semester: metadataUniversitySemester,
          academic_institution_name: metadataAcademicInstitutionName,
          academic_institution_type: metadataAcademicInstitutionType,
          role: resolvedRole,
          onboarding_completed: metadataOnboardingCompleted,
          subscription_tier: 'FREE',
          xp: 0,
          level: 1,
          streak: 0,
          total_study_time: 0,
          is_email_verified: Boolean(confirmedEmail(data.user)),
          is_profile_complete: metadataOnboardingCompleted,
          onboarding_step: 0,
        };
        (insertPayload as any).preferred_language = metadataPreferredLanguage || 'en';
        // Signup fallback includes server-managed role/tier/counter columns. Migration 015
        // denies these to session clients; the OAuth code above has already authenticated this user.
        const profileWriter = await createAdminClient();
        let { error: insertError } = await profileWriter.from('profiles').insert(insertPayload);
        if (isMissingAcademicInstitutionColumn(insertError)) {
          delete insertPayload.academic_institution_name;
          delete insertPayload.academic_institution_type;
          const fallback = await profileWriter.from('profiles').insert(insertPayload);
          insertError = fallback.error;
        }
        if (insertError) {
          console.error('[auth/callback] Profile creation failed:', insertError);
          return NextResponse.redirect(`${origin}/login?error=profile_setup_failed`);
        }
        profileForRedirect = {
          role: resolvedRole,
          username: metadataUsername,
          gender: metadataGender,
          board: metadataBoard,
          grade_level: metadataGradeLevel,
          early_learning_class: metadataGradeLevel ? null : metadataEarlyClass,
          date_of_birth: metadataDateOfBirth,
          education_level: metadataEducationLevel || 'school',
          university_program: metadataUniversityProgram,
          university_semester: metadataUniversitySemester,
          onboarding_completed: metadataOnboardingCompleted,
        };
      } else {
        const updates: Database['public']['Tables']['profiles']['Update'] = {};

        const email = confirmedEmail(data.user);
        const verified = !!email && email === existingProfile.email?.trim().toLowerCase();
        if (Boolean(existingProfile.is_email_verified) !== verified) {
          // Keep the privileged write separate from onboarding and role changes.
          const admin = await createAdminClient();
          const { error: syncError } = await admin.from('profiles')
            .update({ is_email_verified: verified }).eq('id', data.user.id).eq('email', existingProfile.email);
          if (syncError) return NextResponse.redirect(`${origin}/login?error=profile_setup_failed`);
        }
        if (metadataPreferredLanguage) (updates as any).preferred_language = metadataPreferredLanguage;

        if (existingProfile.role !== resolvedRole) {
          updates.role = resolvedRole;
        }

        if (metadataBoard && !existingProfile.board) {
          updates.board = metadataBoard;
        }

        const hasClass = validStudyGrade(existingProfile.grade_level) || validEarlyLearningClass(existingProfile.early_learning_class, existingProfile.date_of_birth);
        if (!hasClass && existingProfile.education_level !== 'university') {
          if (metadataGradeLevel) {
            updates.grade_level = metadataGradeLevel;
            if (metadataEducationLevel) updates.education_level = metadataEducationLevel;
          } else if (metadataEarlyClass) updates.early_learning_class = metadataEarlyClass;
          else if (metadataEducationLevel === 'university') updates.education_level = 'university';
        }

        if (metadataUsername) {
          updates.username = metadataUsername;
        }

        if (metadataGender && !existingProfile.gender) {
          updates.gender = metadataGender;
          updates.gender_changed_at = new Date().toISOString();
        }

        if (metadataDateOfBirth && !existingProfile.date_of_birth) {
          (updates as any).date_of_birth = metadataDateOfBirth;
        }
        if ((existingProfile.education_level === 'university' || updates.education_level === 'university') && metadataUniversityProgram && !hasStudyText(existingProfile.university_program)) {
          updates.university_program = metadataUniversityProgram;
        }
        if ((existingProfile.education_level === 'university' || updates.education_level === 'university') && metadataUniversitySemester && !hasStudyText(existingProfile.university_semester)) {
          updates.university_semester = metadataUniversitySemester;
        }
        if (metadataPhone && !existingProfile.phone) {
          (updates as any).phone = metadataPhone;
        }

        if (!needsProfileCompletion({ ...existingProfile, ...updates, role: resolvedRole }) && existingProfile.onboarding_completed === false) {
          updates.onboarding_completed = true;
          updates.is_profile_complete = true;
        }

        if (Object.keys(updates).length > 0) {
          // Role is resolved from the non-admin allowlist above; only this authenticated user's
          // row can be updated. Other profile fields keep their existing onboarding behavior.
          const profileWriter = updates.role ? await createAdminClient() : supabase;
          const { error: profileError } = await profileWriter.from('profiles').update(updates).eq('id', data.user.id);
          if (profileError) {
            console.error('[auth/callback] Profile update failed:', profileError);
            return NextResponse.redirect(`${origin}/login?error=profile_setup_failed`);
          }
        }

        if (metadataAcademicInstitutionName) {
          const { error: institutionError } = await supabase
            .from('profiles')
            .update({
              academic_institution_name: metadataAcademicInstitutionName,
              academic_institution_type: metadataAcademicInstitutionType,
            })
            .eq('id', data.user.id);
          if (institutionError && !isMissingAcademicInstitutionColumn(institutionError)) {
            console.error('[auth/callback] Academic institution update failed:', institutionError);
          }
        }

        profileForRedirect = {
          role: resolvedRole,
          username: updates.username ?? existingProfile.username,
          gender: (updates.gender as 'girl' | 'boy' | undefined) ?? (existingProfile.gender as 'girl' | 'boy' | null),
          board: updates.board ?? existingProfile.board,
          grade_level: updates.grade_level ?? existingProfile.grade_level,
          early_learning_class: updates.early_learning_class ?? existingProfile.early_learning_class,
          date_of_birth: updates.date_of_birth ?? existingProfile.date_of_birth,
          education_level:
            (updates.education_level as EducationLevel | undefined) ??
            (existingProfile.education_level as EducationLevel | null) ??
            'school',
          university_program: updates.university_program ?? existingProfile.university_program,
          university_semester: updates.university_semester ?? existingProfile.university_semester,
          onboarding_completed: updates.onboarding_completed ?? existingProfile.onboarding_completed,
        };
      }

      if (resolvedRole === 'parent') {
        await ensureParentInvite(data.user.id);
      }

      if (signupInstitutionId && signupRoleRequested) {
        // Uses the service-role client, not `supabase` — notifying the
        // org's owner/admin means reading OTHER users' school_memberships
        // rows, which this not-yet-a-member user can't do under RLS.
        const admin = (await createAdminClient()) as any;
        await createInstitutionalJoinRequestFromSignup(
          admin,
          data.user.id,
          signupInstitutionId,
          signupRoleRequested,
          data.user.user_metadata?.full_name || data.user.email?.split('@')[0] || 'A new user'
        );
      }

      // A school/college member (principal, teacher, staff, ...) signing in via Google/magic-link
      // must land on their institution portal — and skip the generic student onboarding entirely
      // (gender/board/grade/username-selection is a K-12-consumer-app concept an institution member
      // never needs). This used to only override the FINAL "nothing else applies" fallback, so a
      // member whose profile had no gender/board/grade set (the normal state for anyone who arrived
      // via an admin invite rather than the student signup wizard) got stuck on
      // /onboarding/complete-profile forever, since that branch ran before this check ever did.
      // Checked first (right after the parent-link deep-link case) so it wins over every onboarding
      // branch below, matching resolveMembershipRedirect's own stated priority order.
      const membershipRedirect = await resolveMembershipRedirect(supabase, data.user.id, redirectTo);
      const ordinaryDestination = isParentLinkRedirect
        ? redirectTo
        : membershipRedirect?.institutionType
          ? membershipRedirect.destination
          : isYoungChild
            ? '/kids'
            : resolvedRole === 'parent'
              ? '/parent'
              : membershipRedirect?.destination === '/teacher' ? '/teacher' : redirectTo;
      const normalDestination = !membershipRedirect?.institutionType && resolvedRole === 'student' && needsProfileCompletion(profileForRedirect)
        ? studentCompletionPath(ordinaryDestination)
        : ordinaryDestination;

      // The "Enable 2-step verification after signup" checkbox on RegisterForm can't enroll MFA
      // directly — that needs an authenticated session, which doesn't exist during the wizard
      // whenever email confirmation is required. The checkbox instead stamps enable_2fa=true into
      // signUp's user_metadata, which survives to here once the confirmation link is clicked and a
      // real session exists. Only honored for a brand-new profile (a returning user's signup
      // metadata is irrelevant to their login) and never overrides the parent-link deep link or an
      // institution member's portal landing.
      // Kids accounts skip the MFA enrollment offer entirely — a young child isn't the one
      // setting up their own authenticator app; a parent/guardian can enable it later from
      // Settings if they want to. Mirrors RegisterForm's `wantsMfa && !isYoungChild` guard on the
      // immediate-session path.
      const wantsMfaFromSignup = !existingProfile && userMetadata?.enable_2fa === true;
      const destination =
        wantsMfaFromSignup && !isParentLinkRedirect && !membershipRedirect?.institutionType && !isYoungChild
          ? `/settings?tab=security&mfa=start&next=${encodeURIComponent(normalDestination)}`
          : normalDestination;

      const response = NextResponse.redirect(`${origin}${destination}`);
      response.cookies.set(
        LOCALE_COOKIE_NAME,
        metadataPreferredLanguage || existingProfile?.preferred_language || 'en',
        { path: '/', maxAge: 365 * 24 * 60 * 60, sameSite: 'lax' }
      );
      return response;
    }
  }
  return NextResponse.redirect(`${origin}/login?error=auth_failed`);
}
