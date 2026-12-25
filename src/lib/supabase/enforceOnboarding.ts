import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { studentCompletionPath } from '@/lib/utils/checkProfileComplete';
import { getStudentCompletionState } from './student-profile-completion';
import { getRequestSiteUrl } from '@/lib/utils/siteUrl';
import { matchesRoutePrefix } from '@/lib/navigation/route-prefix';

/** Public/guest content stays public. Signed-in incomplete students cannot open study tools. */
const STUDY_PAGES = [
  '/achievements','/age-counter','/ai-tutor','/avatar','/bookmarks','/career','/class-library',
  '/competitions','/dashboard','/diagnostic','/doubts','/downloads','/essay-writer','/flashcards',
  '/full-test','/games','/guess-paper','/humanizer','/insights','/join-class','/leaderboard',
  '/lectures','/library','/live-class','/mcq','/motivation','/notes','/opportunities','/past-papers',
  '/planner','/portfolio','/practice','/progress','/projects','/quran','/resource-quiz',
  '/resource-test-builder','/rest','/results','/routine','/scan','/student-applications',
  '/student-chat','/study','/syllabus','/teacher/shared-tests','/university','/university-hub',
  '/school','/college','/kids','/messages','/calls','/smart-book-practice','/curriculum','/topics',
  '/university-topics','/search','/project-experiences',
];
const STUDY_APIS = [
  'ai','ai-feedback','boss-quiz','career','college','competitions','curriculum','diagnostic','doubts',
  'flashcards','games','insights','institution','kids','library','live-class','marks','messages',
  'ocr','past-papers','pdf-extract','presentation','pubchem','quiz','quran','research',
  'resources','revision','routine-tests','search','school','school-communication','student','student-applications',
  'student-chat','study-buddy','syllabus','teacher','turn-credentials','vision','voice','xp','offline',
].map((name) => '/api/' + name);

export function isStudentStudyPath(pathname: string): boolean {
  return STUDY_PAGES.some((p) => matchesRoutePrefix(pathname, p))
    || STUDY_APIS.some((p) => matchesRoutePrefix(pathname, p));
}

/** Run after the session has been verified. Auth/account/settings/public/backend callbacks remain accessible. */
export async function enforceOnboarding(request: NextRequest, supabase: SupabaseClient<Database>, userId?: string) {
  const { pathname, search } = request.nextUrl;
  if (!isStudentStudyPath(pathname)) return null;
  const verifiedUserId = userId ?? (await supabase.auth.getUser()).data.user?.id;
  if (!verifiedUserId) return null;
  const state = await getStudentCompletionState(supabase, verifiedUserId);
  if (state.status === 'complete') return null;
  if (pathname.startsWith('/api/')) {
    return NextResponse.json({
      status: state.status === 'required' ? 'profile_completion_required' : 'profile_setup_unavailable',
      error: state.status === 'required' ? 'Complete your class and gender in your Study profile first.' : 'Could not load your Study profile. Please try again.',
      destination: '/onboarding/class',
    }, { status: state.status === 'required' ? 403 : 503, headers: { 'Cache-Control': 'private, no-store' } });
  }
  return NextResponse.redirect(getRequestSiteUrl(request) + studentCompletionPath(pathname + search));
}
