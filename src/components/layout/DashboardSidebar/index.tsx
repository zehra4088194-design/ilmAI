'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  Brain,
  FileText,
  TrendingUp,
  Trophy,
  Settings,
  Phone,
  Zap,
  StickyNote,
  Star,
  CreditCard,
  ChevronRight,
  X,
  Menu,
  Library,
  CalendarClock,
  HelpCircle,
  Target,
  LogOut,
  Users,
  PenLine,
  Cake,
  GraduationCap,
  Presentation,
  Mic2,
  FlaskConical,
  Quote,
  BriefcaseBusiness,
  Network,
  Video,
  Camera,
  MessageCircle,
  Sparkles,
  WandSparkles,
  Gamepad2,
  Music2,
  Pill,
  HardDriveDownload,
  School,
  FileQuestion,
  BookOpenText,
  ShoppingBag,
  Medal,
  ArrowLeftRight,
  HandHeart,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useAuth } from '@/hooks/auth/useAuth';
import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import type { InstitutionBranding } from '@/lib/branding/resolveInstitutionBranding';
import { SupportDonateWidget } from '@/components/features/support/SupportDonateWidget';
import {dashboardDisplayUser,type DashboardAccountSummary} from '@/lib/entry-test/sidebar-summary';
import {canShowEntryPortalSwitch,isEntryPortalPath,entryExamNavigationPath} from '@/lib/entry-test/portal-navigation';

const NAV_GROUPS = [
  {
    label: 'Study',
    items: [
      { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard' },
      { icon: BookOpen, label: 'Study', href: '/study' },
      { icon: Users, label: 'Join Class', href: '/join-class' },
      { icon: Target, label: 'Diagnostic Test', href: '/diagnostic', badge: 'Start' },
      { icon: Zap, label: 'Adaptive Practice', href: '/practice' },
      { icon: Brain, label: 'AI Tutor', href: '/ai-tutor', badge: 'AI' },
      { icon: Camera, label: 'Scan & Solve', href: '/scan', badge: 'AI' },
      { icon: Target, label: 'AI Insights', href: '/insights', badge: 'AI' },
      { icon: CalendarClock, label: 'Smart Planner', href: '/planner/today', badge: 'AI' },
      { icon: BriefcaseBusiness, label: 'Career', href: '/career', badge: 'AI' },
      { icon: BookOpenText, label: 'Quran Class', href: '/quran' },
      { icon: FlaskConical, label: 'Projects', href: '/projects' },
      { icon: FileQuestion, label: 'Smart Syllabus', href: '/syllabus' },
      { icon: MessageCircle, label: 'Study Buddies', href: '/student-chat', badge: 'Pro' },
      { icon: MessageCircle, label: 'Messages', href: '/messages' },
      { icon: Phone, label: 'Calls', href: '/calls' },
      { icon: Gamepad2, label: 'Games', href: '/games', badge: 'Pro' },
    ],
  },
  {
    label: 'Resources',
    items: [
      { icon: Video, label: 'Lectures', href: '/lectures' },
      { icon: FileText, label: 'Past Papers', href: '/past-papers' },
      { icon: Network, label: 'Pairing Schemes', href: '/library?type=pairing_scheme' },
      { icon: FileQuestion, label: 'Guess Papers', href: '/library?type=guess_paper' },
      { icon: Library, label: 'Library', href: '/library' },
      { icon: BookOpenText, label: 'Class Library', href: '/class-library' },
      { icon: HardDriveDownload, label: 'Downloads', href: '/downloads', badge: 'Pro' },
      { icon: Star, label: 'Flashcards', href: '/flashcards' },
      { icon: StickyNote, label: 'Notes', href: '/notes' },
    ],
  },
  {
    label: 'AI Tools',
    items: [
      { icon: Target, label: 'AI Guess Paper', href: '/guess-paper', badge: 'AI' },
      { icon: FileText, label: 'Full Test', href: '/full-test', badge: 'AI' },
      { icon: PenLine, label: 'Essay Writer', href: '/essay-writer', badge: 'AI' },
      { icon: HelpCircle, label: 'Ask a Teacher', href: '/doubts' },
      { icon: CalendarClock, label: 'Study Routine', href: '/routine' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { icon: WandSparkles, label: 'AI Humanizer', href: '/humanizer', badge: 'AI' },
      { icon: Music2, label: 'Rest Sounds', href: '/rest', badge: 'Pro' },
      { icon: Sparkles, label: 'Motivation', href: '/motivation', badge: 'AI' },
      { icon: Cake, label: 'Age Counter', href: '/age-counter' },
    ],
  },
  {
    label: 'Progress',
    items: [
      { icon: TrendingUp, label: 'Progress', href: '/progress' },
      { icon: Trophy, label: 'Leaderboard', href: '/leaderboard' },
      { icon: Medal, label: 'Competitions', href: '/competitions', badge: 'New' },
    ],
  },
  {
    label: 'Account',
    items: [
      { icon: ArrowLeftRight, label: 'Entry Test', href: '/entry-test' },
      { icon: School, label: 'School Portal', href: '/school' },
      { icon: CreditCard, label: 'Subscription', href: '/subscription' },
      { icon: ShoppingBag, label: 'Store', href: '/api/store-handoff' },
      { icon: Settings, label: 'Settings', href: '/settings' },
    ],
  },
];
// The full "University" tools group (Essay Assistant, PharmaPulse, Semester Planner, ...) — and
// the University Hub link itself — belong only to UNIVERSITY_NAV_GROUPS below, shown when
// education_level === 'university'. They used to also appear here in the generic NAV_GROUPS every
// school/college K-12 student sees, which is exactly the "leaking an irrelevant nav into a
// different persona" problem the comment on UNIVERSITY_NAV_GROUPS already warns against.

// Shown instead of NAV_GROUPS for education_level === 'university'. The board/grade-locked
// K-12 groups (Diagnostic Test, Adaptive Practice, Games, AI Guess Paper, Full Test, board
// Lectures/Past Papers/Library) don't apply to a university student and are mostly broken for
// them anyway (they key off grade_level/board, which a university profile never sets) — same
// "don't leak an irrelevant nav into a different persona" rule already applied to parents and
// teachers above. Generic, non-board-locked tools (AI Tutor, Notes, Flashcards, Career, the
// Tools/Progress/Account groups) are kept since they're still useful for a university student.
const UNIVERSITY_NAV_GROUPS = [
  {
    label: 'University',
    items: [
      { icon: GraduationCap, label: 'University Hub', href: '/university-hub', badge: 'New' },
      { icon: PenLine, label: 'Essay Assistant', href: '/university/essay-assistant', badge: 'AI' },
      { icon: FileText, label: 'Assignment Helper', href: '/university/assignment-helper', badge: 'AI' },
      { icon: Presentation, label: 'Presentation Builder', href: '/university/presentation-builder', badge: 'AI' },
      { icon: Mic2, label: 'Viva Practice', href: '/university/viva-practice', badge: 'AI' },
      { icon: FlaskConical, label: 'Research Helper', href: '/university/research-helper', badge: 'AI' },
      { icon: Library, label: 'Project Builder', href: '/university/project-builder', badge: 'AI' },
      { icon: Network, label: 'PDF Summarizer', href: '/university/pdf-summarizer', badge: 'AI' },
      { icon: Pill, label: 'PharmaPulse', href: '/university/pharmapulse', badge: 'AI' },
      { icon: Quote, label: 'Citation Generator', href: '/university/citation-generator' },
      { icon: BriefcaseBusiness, label: 'Resume Builder', href: '/university/resume-builder', badge: 'AI' },
      { icon: CalendarClock, label: 'Semester Planner', href: '/university/semester-planner' },
    ],
  },
  {
    label: 'Study',
    items: [
      { icon: Brain, label: 'AI Tutor', href: '/ai-tutor', badge: 'AI' },
      { icon: Camera, label: 'Scan & Solve', href: '/scan', badge: 'AI' },
      { icon: BriefcaseBusiness, label: 'Career', href: '/career', badge: 'AI' },
      { icon: BookOpenText, label: 'Quran Class', href: '/quran' },
      { icon: FlaskConical, label: 'Projects', href: '/projects' },
      { icon: FileQuestion, label: 'Smart Syllabus', href: '/syllabus' },
      { icon: MessageCircle, label: 'Study Buddies', href: '/student-chat', badge: 'Pro' },
      { icon: MessageCircle, label: 'Messages', href: '/messages' },
      { icon: Phone, label: 'Calls', href: '/calls' },
    ],
  },
  {
    label: 'Resources',
    items: [
      { icon: HardDriveDownload, label: 'Downloads', href: '/downloads', badge: 'Pro' },
      { icon: Star, label: 'Flashcards', href: '/flashcards' },
      { icon: StickyNote, label: 'Notes', href: '/notes' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { icon: WandSparkles, label: 'AI Humanizer', href: '/humanizer', badge: 'AI' },
      { icon: Music2, label: 'Rest Sounds', href: '/rest', badge: 'Pro' },
      { icon: Sparkles, label: 'Motivation', href: '/motivation', badge: 'AI' },
      { icon: Cake, label: 'Age Counter', href: '/age-counter' },
    ],
  },
  {
    label: 'Progress',
    items: [
      { icon: TrendingUp, label: 'Progress', href: '/progress' },
      { icon: Trophy, label: 'Leaderboard', href: '/leaderboard' },
      { icon: Medal, label: 'Competitions', href: '/competitions', badge: 'New' },
    ],
  },
  {
    label: 'Account',
    items: [
      { icon: ArrowLeftRight, label: 'Entry Test', href: '/entry-test' },
      { icon: CreditCard, label: 'Subscription', href: '/subscription' },
      { icon: ShoppingBag, label: 'Store', href: '/api/store-handoff' },
      { icon: Settings, label: 'Settings', href: '/settings' },
    ],
  },
];

// A separate entry preparation sidebar. It never includes board progress, diagnostics,
// class resources, or institution routes. Returning to Student is a simple route switch.
const ENTRY_PORTAL_NAV_GROUPS = [
  { label:'Entry Test', items:[
    {icon:GraduationCap,label:'Preparation',href:'/entry-test'},
    {icon:BookOpenText,label:'Study MCQ Notes',href:'/entry-test/study?exam=ecat'},
    {icon:TrendingUp,label:'My Entry Progress',href:'/entry-test?tab=progress'},
  ] },
  { label:'Account', items:[
    {icon:ArrowLeftRight,label:'Student',href:'/entry-test/student'},
  ] },
];

type DashboardSidebarProps = {
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
  desktopOpen?: boolean;
  onDesktopOpenChange?: (open: boolean) => void;
  onDesktopHoverChange?: (hovered: boolean) => void;
  branding?: InstitutionBranding | null;
  entryPortalEnabled?:boolean;
  accountSummary?:DashboardAccountSummary;
  authenticatedOwner?:string;
};

export function DashboardSidebar({
  mobileOpen: controlledMobileOpen,
  onMobileOpenChange,
  desktopOpen = true,
  onDesktopOpenChange,
  onDesktopHoverChange,
  branding,
  entryPortalEnabled=false,accountSummary,authenticatedOwner,
}: DashboardSidebarProps = {}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user:clientUser, signOut } = useAuth();
  const [signingOut,setSigningOut]=useState(false);
  const user=signingOut?null:dashboardDisplayUser(accountSummary,authenticatedOwner&&clientUser?.id!==authenticatedOwner?null:clientUser);
  const [uncontrolledMobileOpen, setUncontrolledMobileOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [accountExpanded, setAccountExpanded] = useState(true);
  const navRef = useRef<HTMLElement | null>(null);
  const canEnter=entryPortalEnabled&&!signingOut&&(accountSummary?true:canShowEntryPortalSwitch(user));
  const entryPortal=isEntryPortalPath(pathname)&&canEnter;
  const sidebarScrollKey = entryPortal?'ilm-ai-entry-sidebar-scroll':'ilm-ai-dashboard-sidebar-scroll';
  const mobileOpen = controlledMobileOpen ?? uncontrolledMobileOpen;
  const setMobileOpen = (next: boolean) => {
    if (onMobileOpenChange) onMobileOpenChange(next);
    else setUncontrolledMobileOpen(next);
  };

  const isActive = (href: string) => {
    const [hrefPath, hrefQuery] = href.split('?');
    if (hrefQuery) {
      const expected = new URLSearchParams(hrefQuery);
      return (
        (pathname === hrefPath || pathname.startsWith(`${hrefPath}/`)) &&
        [...expected.entries()].every(([key, value]) => searchParams.get(key) === value)
      );
    }
    if((href==='/entry-test'||href==='/entry-test/mdcat'||href==='/entry-test/nat'||href==='/entry-test/net'||href==='/entry-test/fast'||href==='/entry-test/usat'||href==='/entry-test/lat'||href==='/entry-test/giki'||href==='/entry-test/pieas'||href==='/entry-test/iba')&&entryPortal&&(searchParams.get('tab')==='progress'||pathname==='/entry-test/study'))return false;
    if (href === '/library' && ['pairing_scheme', 'guess_paper'].includes(searchParams.get('type') || '')) {
      return false;
    }
    return pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
  };

  const rememberSidebarScroll = () => {
    if (typeof window === 'undefined' || !navRef.current) return;
    window.sessionStorage.setItem(sidebarScrollKey, String(navRef.current.scrollTop));
  };

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || typeof window === 'undefined') return;

    const savedScroll = Number(window.sessionStorage.getItem(sidebarScrollKey) || 0);
    window.requestAnimationFrame(() => {
      nav.scrollTop = savedScroll;
    });

    const handleScroll = () => {
      window.sessionStorage.setItem(sidebarScrollKey, String(nav.scrollTop));
    };
    nav.addEventListener('scroll', handleScroll, { passive: true });
    return () => nav.removeEventListener('scroll', handleScroll);
  }, [pathname, mobileOpen, sidebarScrollKey]);

  const showConsumerGroups=(!authenticatedOwner||Boolean(user?.role))&&user?.role!=='parent'&&user?.role!=='teacher'&&user?.role!=='principal';
  const renderConsumerGroups=(accountOnly:boolean)=>(
showConsumerGroups && user?.role !== 'parent' &&
          user?.role !== 'teacher' &&
          user?.role !== 'principal' &&
          (entryPortal?ENTRY_PORTAL_NAV_GROUPS:user?.educationLevel === 'university' ? UNIVERSITY_NAV_GROUPS : NAV_GROUPS).filter(group=>(group.label==='Account')===accountOnly).map((group) => (
            <div key={group.label}>
              {!accountOnly && (
                <p className="text-sidebar-foreground/30 mb-1.5 px-2 text-[10px] font-bold tracking-widest uppercase">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  if (item.href === '/join-class' && user?.role !== 'student') return null;
                  if(item.href==='/entry-test'&&!canEnter)return null;
                  const destination=entryPortal?entryExamNavigationPath(item.href,pathname,searchParams.get('exam')):item.href;
                  const active = isActive(destination);
                  return (
                    <Link
                      key={item.href}
                      href={destination}
                      aria-current={active?'page':undefined}
                      data-tour-target={
                        item.href === '/progress' ? 'progress' : item.href === '/ai-tutor' ? 'tutor' : undefined
                      }
                      onClick={() => {
                        rememberSidebarScroll();
                        setMobileOpen(false);
                      }}
                      className={cn(
                        'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                        active
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                      )}
                    >
                      <item.icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          active
                            ? 'text-violet-400'
                            : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                        )}
                      />
                      <span className="flex-1">{item.label}</span>
                      {'badge' in item && typeof item.badge==='string' && item.badge && (
                        <Badge className="shrink-0 bg-violet-600 px-1.5 py-0 text-[10px] text-white">
                          {item.badge}
                        </Badge>
                      )}
                      {active && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))
  );

  const renderSidebarContent = (viewport: 'desktop' | 'mobile') => (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="border-sidebar-border flex items-center justify-between border-b p-5">
        <Link href="/" className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-80">
          {branding ? (
            <>
              {branding.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- institution-supplied logo, arbitrary remote host
                <img src={branding.logoUrl} alt={branding.name} className="h-8 w-8 shrink-0 rounded-lg object-cover" />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600">
                  <BookOpen className="h-4 w-4 text-white" />
                </div>
              )}
              <span
                className="text-sidebar-foreground min-w-0 truncate text-sm font-bold"
                title={`${branding.name} · Ilm AI`}
              >
                {branding.name}{' '}
                <span className="text-sidebar-foreground/40">
                  · ilm <span className="text-violet-400">AI</span>
                </span>
              </span>
            </>
          ) : (
            <>
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600">
                <BookOpen className="h-4 w-4 text-white" />
              </div>
              <span className="text-sidebar-foreground font-bold">
                ilm <span className="text-violet-400">AI</span>
              </span>
            </>
          )}
        </Link>
        {onDesktopOpenChange && (
          <button
            type="button"
            onClick={() => onDesktopOpenChange(false)}
            className="text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground hidden rounded-lg p-1.5 lg:inline-flex"
            aria-label="Close sidebar"
            title="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground rounded-lg p-1.5 lg:hidden"
          aria-label="Close menu"
          title="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav groups */}
      <nav ref={navRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
        {user?.role === 'parent' && (
          <div>
            <p className="text-sidebar-foreground/30 mb-1.5 px-2 text-[10px] font-bold tracking-widest uppercase">
              Parent Portal
            </p>{' '}
            <Link
              href="/messages"
              onClick={() => {
                rememberSidebarScroll();
                setMobileOpen(false);
              }}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive('/messages')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <MessageCircle className="text-sidebar-foreground/40 h-4 w-4 shrink-0" />
              <span className="flex-1">Messages</span>
            </Link>
            <Link
              href="/calls"
              onClick={() => {
                rememberSidebarScroll();
                setMobileOpen(false);
              }}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive('/calls')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <Phone className="text-sidebar-foreground/40 h-4 w-4 shrink-0" />
              <span className="flex-1">Calls</span>
            </Link>
            <div className="space-y-0.5">
              <Link
                href="/parent"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/parent') && !isActive('/parent/analytics')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <Users
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/parent') && !isActive('/parent/analytics')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">My Children</span>
                {isActive('/parent') && !isActive('/parent/analytics') && (
                  <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />
                )}
              </Link>
              <Link
                href="/parent/analytics"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/parent/analytics')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <TrendingUp
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/parent/analytics')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Performance & Reports</span>
                {isActive('/parent/analytics') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
            </div>
          </div>
        )}
        {user?.role === 'teacher' && (
          <div>
            <p className="text-sidebar-foreground/30 mb-1.5 px-2 text-[10px] font-bold tracking-widest uppercase">
              Teacher Portal
            </p>{' '}
            <Link
              href="/messages"
              onClick={() => {
                rememberSidebarScroll();
                setMobileOpen(false);
              }}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive('/messages')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <MessageCircle className="text-sidebar-foreground/40 h-4 w-4 shrink-0" />
              <span className="flex-1">Messages</span>
            </Link>
            <Link
              href="/calls"
              onClick={() => {
                rememberSidebarScroll();
                setMobileOpen(false);
              }}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive('/calls')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <Phone className="text-sidebar-foreground/40 h-4 w-4 shrink-0" />
              <span className="flex-1">Calls</span>
            </Link>
            <div className="space-y-0.5">
              <Link
                href="/teacher/tests"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/teacher/tests')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <FileQuestion
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/teacher/tests')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Test Paper Studio</span>
                {isActive('/teacher/tests') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/syllabus"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/syllabus')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <FileQuestion
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/syllabus')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Smart Syllabus</span>
                {isActive('/syllabus') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/library"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/library')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <Library
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/library')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Resource Library</span>
                {isActive('/library') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/quran"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/quran')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <BookOpenText
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/quran')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Quran Class</span>
                {isActive('/quran') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/subscription"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/subscription')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <CreditCard
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/subscription')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Subscription</span>
                {isActive('/subscription') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/settings"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/settings')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <Settings
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/settings')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Settings</span>
                {isActive('/settings') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
            </div>
          </div>
        )}
        {user?.role === 'principal' && (
          <div>
            <p className="text-sidebar-foreground/30 mb-1.5 px-2 text-[10px] font-bold tracking-widest uppercase">
              Principal Portal
            </p>{' '}
            <Link
              href="/messages"
              onClick={() => {
                rememberSidebarScroll();
                setMobileOpen(false);
              }}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive('/messages')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <MessageCircle className="text-sidebar-foreground/40 h-4 w-4 shrink-0" />
              <span className="flex-1">Messages</span>
            </Link>
            <Link
              href="/calls"
              onClick={() => {
                rememberSidebarScroll();
                setMobileOpen(false);
              }}
              className={cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                isActive('/calls')
                  ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                  : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
              )}
            >
              <Phone className="text-sidebar-foreground/40 h-4 w-4 shrink-0" />
              <span className="flex-1">Calls</span>
            </Link>
            <div className="space-y-0.5">
              <Link
                href="/school-admin"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <LayoutDashboard
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Dashboard</span>
                {isActive('/school-admin') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/school-admin/teachers"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin/teachers')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <Presentation
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin/teachers')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Teachers</span>
                {isActive('/school-admin/teachers') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/school-admin/classes"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin/classes')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <School
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin/classes')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Classes</span>
                {isActive('/school-admin/classes') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/school-admin/students"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin/students')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <Users
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin/students')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Students</span>
                {isActive('/school-admin/students') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/school-admin/invoices"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin/invoices')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <FileText
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin/invoices')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Invoices & Fees</span>
                {isActive('/school-admin/invoices') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/school-admin/payroll"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin/payroll')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <CreditCard
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin/payroll')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">Payroll</span>
                {isActive('/school-admin/payroll') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
              <Link
                href="/school-admin/settings"
                onClick={() => {
                  rememberSidebarScroll();
                  setMobileOpen(false);
                }}
                className={cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive('/school-admin/settings')
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
              >
                <Settings
                  className={cn(
                    'h-4 w-4 shrink-0',
                    isActive('/school-admin/settings')
                      ? 'text-violet-400'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
                <span className="flex-1">School Settings</span>
                {isActive('/school-admin/settings') && <ChevronRight className="h-3 w-3 shrink-0 text-violet-400" />}
              </Link>
            </div>
          </div>
        )}
        {/* role === 'admin' still falls through to the full generic nav below, unchanged —
            deliberately not touched here. That value is the SAME one requireAdminUser() checks
            for platform-admin access (src/lib/admin/auth.ts); it must never be used for
            institution-level access.
            Parents, teachers, and principals get their own trimmed nav above — the full consumer
            tool nav (AI tutor, flashcards, games, etc.) is student/consumer-facing and must not
            leak into any portal (parent, teacher, principal). This ensures strict separation of
            concerns and prevents users from accessing inappropriate features.
            See CLAUDE_CODE_MASTER_PROMPT.md Part 4.4 / point 12. */}
        {renderConsumerGroups(false)}
      </nav>

      {/* Keep Account independently reachable while allowing its links to collapse together. */}
      {showConsumerGroups && (
        <div aria-label="Account navigation" className="border-sidebar-border shrink-0 border-t px-3 py-2">
          <button
            type="button"
            aria-expanded={accountExpanded}
            aria-controls={`sidebar-account-${viewport}`}
            onClick={() => setAccountExpanded((expanded) => !expanded)}
            className="text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground focus-visible:ring-violet-400 flex min-h-8 w-full items-center justify-between rounded-md px-2 text-[10px] font-bold tracking-widest uppercase focus-visible:ring-2 focus-visible:outline-none"
          >
            Account
            <ChevronRight
              aria-hidden="true"
              className={cn('h-3 w-3 shrink-0 transition-transform', accountExpanded && 'rotate-90')}
            />
          </button>
          <div id={`sidebar-account-${viewport}`} hidden={!accountExpanded} className="max-h-[30dvh] overflow-y-auto">
            {renderConsumerGroups(true)}
          </div>
        </div>
      )}

      {/* Support us */}
      <div className="shrink-0 px-3 pt-2">
        <button
          type="button"
          onClick={() => {
            // Every other drawer action closes the drawer first. This one opened the dialog while
            // the drawer stayed mounted at z-[95] over it (the dialog is z-50), so the donation
            // screen appeared stuck behind the menu and vanished again when the menu was closed.
            setMobileOpen(false);
            setSupportOpen(true);
          }}
          className="text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors"
        >
          <HandHeart className="h-4 w-4 shrink-0 text-rose-400" />
          Support us
        </button>
      </div>

      {/* User footer */}
      {(user||authenticatedOwner)&&!signingOut && (
        <div className="border-sidebar-border shrink-0 border-t p-3">
          <div className="bg-sidebar-accent/20 hover:bg-sidebar-accent/40 flex items-center gap-3 rounded-lg p-2.5 transition-colors">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-xs font-bold text-white">
              {user?.fullName?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'S'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sidebar-foreground truncate text-xs font-semibold">{user?.fullName || 'Account'}</p>
              <p className="text-sidebar-foreground/40 truncate text-[10px]">
                {entryPortal?'Entry Test Portal':(<>{user?.subscriptionTier||'Account'}{typeof user?.xp==='number'&&<> · ⚡{user.xp} XP</>}</>)}
              </p>
            </div>
            {user?.role !== 'principal' && (
              <Link
                href="/settings?tab=switch-profile"
                className="text-sidebar-foreground/30 hover:text-sidebar-foreground transition-colors"
                title="Switch Profile"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </Link>
            )}
            <button
              onClick={()=>{setSigningOut(true);void signOut().catch(()=>setSigningOut(false));}}
              className="text-sidebar-foreground/30 hover:text-destructive transition-colors"
              title="Logout" aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop */}
      <aside
        onMouseEnter={() => onDesktopHoverChange?.(true)}
        onMouseLeave={() => onDesktopHoverChange?.(false)}
        className={`bg-sidebar border-sidebar-border fixed top-0 left-0 z-40 hidden h-dvh w-64 flex-col overflow-hidden border-r transition-transform duration-300 lg:flex ${desktopOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {renderSidebarContent('desktop')}
      </aside>

      <SupportDonateWidget open={supportOpen} onOpenChange={setSupportOpen} />

      {/* Mobile fallback toggle when Sidebar is used without DashboardShell */}
      {controlledMobileOpen === undefined && (
        <button
          className="fixed right-4 bottom-20 z-50 flex h-12 w-12 items-center justify-center rounded-full bg-violet-600 shadow-lg shadow-violet-500/30 lg:hidden"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5 text-white" /> : <Menu className="h-5 w-5 text-white" />}
        </button>
      )}

      {/* Mobile drawer */}
      {mobileOpen && (
        <>
          <div className="fixed inset-0 z-[85] bg-black/60 lg:hidden" onClick={() => setMobileOpen(false)} />
          <aside className="border-sidebar-border bg-sidebar fixed top-0 left-0 z-[95] h-dvh w-72 max-w-[86vw] overflow-hidden border-r shadow-2xl lg:hidden">
            {renderSidebarContent('mobile')}
          </aside>
        </>
      )}
    </>
  );
}
