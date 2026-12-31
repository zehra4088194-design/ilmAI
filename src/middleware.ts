import { NextResponse, type NextRequest } from 'next/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import { enforceOnboarding } from '@/lib/supabase/enforceOnboarding';
import { updateSession } from '@/lib/supabase/middleware';
import { matchesRoutePrefix } from '@/lib/navigation/route-prefix';
import { getProjectForDocument, PROJECT_DOCUMENT_CSP } from '@/lib/projects/catalog';
import { resolveSchoolRole, schoolAdminHomeForRole } from '@/lib/school-erp/access';
import { resolveCollegeRole, collegeAdminHomeForRole } from '@/lib/college-erp/access';
import {
  getPublicRequestUrl,
  getRequestHost,
  isPlayConsumptionOnlyHost,
  PLAY_CONSUMPTION_ONLY_HEADER,
} from '@/lib/payments/distribution';
import { getRequestSiteUrl } from '@/lib/utils/siteUrl';

const AUTH_ROUTES = ['/login', '/register', '/forgot-password'];
const PROTECTED_PREFIXES = [
  '/dashboard',
  '/projects',
  '/study',
  '/practice',
  '/ai-tutor',
  '/student-chat',
  '/progress',
  '/leaderboard',
  '/settings',
  '/mcq',
  '/flashcards',
  '/notes',
  '/scan',
  '/results',
  '/subscription',
  '/bookmarks',
  '/doubts',
  '/routine',
  '/guess-paper',
  '/full-test',
  '/entry-test',
  '/parent',
  '/essay-writer',
  '/age-counter',
  '/humanizer',
  '/university',
  '/insights',
  '/planner',
  '/achievements',
  '/avatar',
  '/portfolio',
  '/career',
  '/opportunities',
  '/teacher',
  '/join-class',
  '/college',
  '/school',
];
const ADMIN_PREFIXES = ['/admin'];
const COLLEGE_ADMIN_PREFIXES = ['/college-admin'];
const SCHOOL_ADMIN_PREFIXES = ['/school-admin'];
const PDFJS_WORKER_BOOTSTRAP_HASH = "'sha256-PQNBmepyn3corN4iAcIkbTGAzPr+5/ubjCJHc7QNtUU='";

async function resolveInstitutionPortalHome(supabase: SupabaseClient, userId: string) {
  const schoolRole = await resolveSchoolRole(supabase, userId);
  if (schoolRole) {
    if (schoolRole.role === 'student') return '/dashboard';
    return schoolAdminHomeForRole(schoolRole.role);
  }
  const collegeRole = await resolveCollegeRole(supabase, userId);
  if (collegeRole) {
    if (collegeRole.role === 'student') return '/dashboard';
    return collegeAdminHomeForRole(collegeRole.role);
  }
  return null;
}

async function institutionPlanSetupPath(supabase: SupabaseClient, userId: string) {
  const schoolRole = await resolveSchoolRole(supabase, userId);
  if (schoolRole && ['owner', 'admin'].includes(schoolRole.role)) {
    const { data } = await (supabase as any)
      .from('school_organization_plan_settings')
      .select('plan_setup_complete')
      .eq('organization_id', schoolRole.organizationId)
      .maybeSingle();
    if (data && data.plan_setup_complete === false) return '/institution-plan-setup';
  }
  const collegeRole = await resolveCollegeRole(supabase, userId);
  if (collegeRole && ['owner', 'admin'].includes(collegeRole.role)) {
    const { data } = await (supabase as any)
      .from('college_organization_plan_settings')
      .select('plan_setup_complete')
      .eq('organization_id', collegeRole.organizationId)
      .maybeSingle();
    if (data && data.plan_setup_complete === false) return '/institution-plan-setup';
  }
  return null;
}

function buildContentSecurityPolicy(nonce: string) {
  const developmentEval = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${PDFJS_WORKER_BOOTSTRAP_HASH} https: http:${developmentEval}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https: wss:",
    "frame-src 'self' https:",
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

export async function middleware(request: NextRequest) {
  const projectDocument = getProjectForDocument(request.nextUrl.pathname);
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const contentSecurityPolicy = request.nextUrl.pathname === '/games/redline-rush.html'
    ? "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'self'"
    : projectDocument ? PROJECT_DOCUMENT_CSP : buildContentSecurityPolicy(nonce);
  // Assigned once updateSession() runs; its response carries any freshly rotated session cookies.
  let sessionResponse: NextResponse | null = null;
  const secure = <T extends NextResponse>(response: T) => {
    response.headers.set('Content-Security-Policy', contentSecurityPolicy);
    if (projectDocument) {
      response.headers.set('X-Frame-Options', 'SAMEORIGIN');
      response.headers.set('Cache-Control', 'private, no-store');
    }
    // supabase-js rotates the access token partway through a session and the replacement
    // cookies exist only on the response updateSession() built. Each redirect branch below
    // constructs a new response, so without this copy the rotated token is dropped and the
    // visitor is bounced back to the login page on their next request.
    if (sessionResponse && response !== sessionResponse) {
      for (const cookie of sessionResponse.cookies.getAll()) response.cookies.set(cookie);
    }
    return response;
  };
  const { pathname } = request.nextUrl;
  const requestedPath = `${pathname}${request.nextUrl.search}`;
  const origin = getRequestSiteUrl(request);
  const requestHost = getRequestHost(request.headers);
  // Canonical host is apex ilmai.study. www served 200 alongside apex and produced
  // "Duplicate without user-selected canonical" in Search Console.
  // Normalize: x-forwarded-host can be comma-separated and/or include a port.
  const normalizedHost = (requestHost || '').split(',')[0]?.trim().split(':')[0]?.toLowerCase() || '';
  if (normalizedHost === 'www.ilmai.study') {
    const target = request.nextUrl.clone();
    target.hostname = 'ilmai.study';
    target.protocol = 'https:';
    target.port = '';
    return NextResponse.redirect(target, 308);
  }
  const playConsumptionOnly = isPlayConsumptionOnlyHost(requestHost);

  if (pathname === '/api/health' || pathname.startsWith('/api/health/')) return NextResponse.next();

  if (pathname.startsWith('/principal-') && pathname.length > '/principal-'.length) {
    const url = request.nextUrl.clone();
    url.pathname = `/principal/${pathname.slice('/principal-'.length)}`;
    return secure(NextResponse.rewrite(url));
  }

  if (playConsumptionOnly && (pathname === '/checkout' || pathname === '/pricing')) {
    return secure(NextResponse.redirect(getPublicRequestUrl(request.headers, request.url, '/subscription')));
  }
  if (
    playConsumptionOnly &&
    request.method === 'POST' &&
    (pathname === '/api/payments/create-session' || pathname === '/api/payments/online-checkout' || pathname === '/api/institution-plan-inquiry')
  ) {
    return secure(
      NextResponse.json(
        { status: 'consumption_only', error: 'External purchases are not available in the Play Store app.' },
        { status: 403 }
      )
    );
  }

  const forwardedHeaders = new Headers(request.headers);
  forwardedHeaders.set('x-invoke-path', pathname);
  forwardedHeaders.set('x-nonce', nonce);
  forwardedHeaders.set('Content-Security-Policy', contentSecurityPolicy);
  if (playConsumptionOnly) forwardedHeaders.set(PLAY_CONSUMPTION_ONLY_HEADER, '1');
  else forwardedHeaders.delete(PLAY_CONSUMPTION_ONLY_HEADER);
  const { user, response, supabase } = await updateSession(request, forwardedHeaders);
  sessionResponse = response;
  // All signed-in study pages (including deep links and student API calls) share
  // the same missing-field gate. It intentionally leaves account/auth/recovery
  // routes accessible and does not restrict anonymous public resources.
  if (user) {
    const onboardingRedirect = await enforceOnboarding(request, supabase, user.id);
    if (onboardingRedirect) return secure(onboardingRedirect);
  }

  // Reuse the Study session for the exact two static documents. JS/CSS are public build assets.
  if (projectDocument) {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(projectDocument.href)}`));
    return secure(response);
  }

  // Phone is optional during account creation and general app access.
  // Feature-specific flows can request it only when a dialable contact number is actually needed.

  if (ADMIN_PREFIXES.some((p) => matchesRoutePrefix(pathname, p))) {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    return secure(response);
  }

  if (pathname === '/institution-plan-setup') {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    return secure(response);
  }

  if (matchesRoutePrefix(pathname, '/teacher')) {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    // /teacher/shared-tests/[id] is the link a teacher assigns to a student, and the page
    // checks ownership itself (the share's student_id must be the viewer). Applying the staff
    // gate below to it would bounce that student — and every teacher who belongs to a school
    // or college, since they resolve to a portal home — off the page before it renders.
    if (!matchesRoutePrefix(pathname, '/teacher/shared-tests')) {
      const portalHome = await resolveInstitutionPortalHome(supabase, user.id);
      if (portalHome && portalHome !== pathname) return secure(NextResponse.redirect(`${origin}${portalHome}`));
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
      if (profile?.role !== 'teacher' && profile?.role !== 'admin')
        return secure(NextResponse.redirect(`${origin}/dashboard`));
    }
    return secure(response);
  }

  if (COLLEGE_ADMIN_PREFIXES.some((p) => matchesRoutePrefix(pathname, p))) {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    const collegeRole = await resolveCollegeRole(supabase, user.id);
    if (collegeRole && (collegeRole.role === 'student' || collegeRole.role === 'parent'))
      return secure(NextResponse.redirect(`${origin}${collegeAdminHomeForRole(collegeRole.role)}`));
    if (!collegeRole) {
      const schoolRole = await resolveSchoolRole(supabase, user.id);
      if (schoolRole) return secure(NextResponse.redirect(`${origin}${schoolAdminHomeForRole(schoolRole.role)}`));
    }
    return secure(response);
  }

  if (SCHOOL_ADMIN_PREFIXES.some((p) => matchesRoutePrefix(pathname, p))) {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    const schoolRole = await resolveSchoolRole(supabase, user.id);
    if (schoolRole && (schoolRole.role === 'student' || schoolRole.role === 'parent'))
      return secure(NextResponse.redirect(`${origin}${schoolAdminHomeForRole(schoolRole.role)}`));
    if (!schoolRole) {
      const collegeRole = await resolveCollegeRole(supabase, user.id);
      if (collegeRole) return secure(NextResponse.redirect(`${origin}${collegeAdminHomeForRole(collegeRole.role)}`));
    }
    if (schoolRole && ['owner', 'admin'].includes(schoolRole.role)) {
      const setupPath = await institutionPlanSetupPath(supabase, user.id);
      if (setupPath) return secure(NextResponse.redirect(`${origin}${setupPath}`));
    }
    return secure(response);
  }

  if (pathname === '/school' || pathname === '/college') {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    const schoolRole = pathname === '/school' ? await resolveSchoolRole(supabase, user.id) : null;
    const collegeRole = pathname === '/college' ? await resolveCollegeRole(supabase, user.id) : null;
    const role = schoolRole?.role || collegeRole?.role;
    if (role === 'student') return secure(NextResponse.redirect(`${origin}/dashboard`));
    return secure(response);
  }

  if (PROTECTED_PREFIXES.some((p) => matchesRoutePrefix(pathname, p))) {
    if (!user) return secure(NextResponse.redirect(`${origin}/login?redirect=${encodeURIComponent(requestedPath)}`));
    if (pathname === '/dashboard') {
      const setupPath = await institutionPlanSetupPath(supabase, user.id);
      if (setupPath) return secure(NextResponse.redirect(`${origin}${setupPath}`));
      const portalHome = await resolveInstitutionPortalHome(supabase, user.id);
      let refererPath = '';
      const referer = request.headers.get('referer');
      if (referer) {
        try {
          refererPath = new URL(referer).pathname;
        } catch {
          refererPath = '';
        }
      }
      const recoveringFromSchool = refererPath === '/school' && portalHome === '/school';
      if (portalHome && portalHome !== pathname && !recoveringFromSchool)
        return secure(NextResponse.redirect(`${origin}${portalHome}`));
    }
    return secure(response);
  }

  if (AUTH_ROUTES.includes(pathname) && user) {
    const setupPath = await institutionPlanSetupPath(supabase, user.id);
    if (setupPath) return secure(NextResponse.redirect(`${origin}${setupPath}`));
    const portalHome = await resolveInstitutionPortalHome(supabase, user.id);
    return secure(NextResponse.redirect(`${origin}${portalHome || '/dashboard'}`));
  }

  return secure(response);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)'],
};
