'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpenCheck,
  CalendarCheck2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  GraduationCap,
  Home,
  IdCard,
  Inbox,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  ReceiptText,
  Rocket,
  Settings2,
  Sparkles,
  TrendingUp,
  Upload,
  UserCircle,
  UserPlus,
  Users,
  Users2,
  Video,
  Wallet,
  WalletCards,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { useAuth } from '@/hooks/auth/useAuth';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { DashboardFooter } from '@/components/layout/DashboardFooter';
import type { AdminIconKey, AdminNavGroup, AdminOrganizationOption } from './types';

const ICONS: Record<AdminIconKey, typeof LayoutDashboard> = {
  dashboard: LayoutDashboard,
  launchpad: Rocket,
  clipboard: ClipboardList,
  applications: Inbox,
  people: Users,
  idCard: IdCard,
  import: Upload,
  requests: UserPlus,
  academics: BookOpenCheck,
  attendance: CalendarCheck2,
  exams: GraduationCap,
  tests: Sparkles,
  ptm: Users2,
  fees: ReceiptText,
  collect: Wallet,
  defaulters: AlertTriangle,
  families: Users2,
  ledger: Landmark,
  payroll: WalletCards,
  communication: MessageSquareText,
  reports: BarChart3,
  growth: TrendingUp,
  settings: Settings2,
  students: Users,
  lectures: Video,
  resources: FileText,
};

const ACCENTS = {
  school: {
    solid: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-950/30',
    bar: 'bg-emerald-400',
    text: 'text-emerald-300',
    active: 'bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-transparent text-sidebar-accent-foreground',
  },
  college: {
    solid: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-sm shadow-indigo-950/30',
    bar: 'bg-indigo-400',
    text: 'text-indigo-300',
    active: 'bg-gradient-to-r from-indigo-500/20 via-indigo-500/10 to-transparent text-sidebar-accent-foreground',
  },
} as const;

const SEGMENT_LABELS: Record<string, string> = {
  'report-cards': 'Report cards',
  tabulation: 'Tabulation',
  collect: 'Collect payment',
  defaulters: 'Defaulters',
  families: 'Family accounts',
  ledger: 'Ledger',
  import: 'Bulk import',
  'id-cards': 'ID cards',
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function prettySegment(segment: string) {
  if (UUID_PATTERN.test(segment)) return 'Details';
  if (SEGMENT_LABELS[segment]) return SEGMENT_LABELS[segment];
  return segment
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export type AdminShellProps = {
  institution: 'school' | 'college';
  organizationName: string;
  organizationLogoUrl?: string | null;
  roleLabel: string;
  campusName?: string | null;
  navGroups: AdminNavGroup[];
  organizations?: AdminOrganizationOption[];
  organizationId?: string;
  switchAction?: (formData: FormData) => void | Promise<void>;
  memberPortalHref: string;
  children: ReactNode;
};

export function AdminShell({
  institution,
  organizationName,
  organizationLogoUrl,
  roleLabel,
  campusName,
  navGroups,
  organizations = [],
  organizationId,
  switchAction,
  memberPortalHref,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsedGroups,setCollapsedGroups]=useState<Record<string,boolean>>(()=>Object.fromEntries(navGroups.map(g=>[g.key,g.key!=='overview'])));
  const [menuSearch,setMenuSearch]=useState('');
  const accent = ACCENTS[institution];

  const flatItems = useMemo(
    () =>
      navGroups.flatMap((group) =>
        group.items.map((item) => ({ ...item, groupKey: group.key, groupLabel: group.label }))
      ),
    [navGroups]
  );

  const active = useMemo(() => {
    const matches = flatItems.filter((item) =>
      item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
    );
    return matches.sort((a, b) => b.href.length - a.href.length)[0];
  }, [flatItems, pathname]);

  const extraSegments =
    active && pathname.startsWith(`${active.href}/`)
      ? pathname.slice(active.href.length + 1).split('/').filter(Boolean)
      : [];

  const homeHref = institution === 'school' ? '/school-admin' : '/college-admin';
  const showSwitcher = organizations.length > 1 && Boolean(switchAction);

  useEffect(() => {
    setDrawerOpen(false);setMenuSearch('');
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (!active?.groupKey) return;
    setCollapsedGroups((current) => (current[active.groupKey] ? { ...current, [active.groupKey]: false } : current));
  }, [active?.groupKey]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((current) => ({ ...current, [key]: !current[key] }));
  };

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-sidebar-border border-b p-4">
        <Link href={homeHref} className="flex items-center gap-2.5" onClick={() => setDrawerOpen(false)}>
          {organizationLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- institution-supplied logo, arbitrary remote host
            <img src={organizationLogoUrl} alt={organizationName} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
          ) : (
            <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', accent.solid)}>
              <Home className="h-4 w-4" />
            </span>
          )}
          <span className="min-w-0">
            <span className="text-sidebar-foreground block truncate text-sm font-bold">{organizationName}</span>
            <span className="text-sidebar-foreground/50 block truncate text-[11px] capitalize">
              {roleLabel}
              {campusName ? ` · ${campusName}` : ''}
            </span>
          </span>
        </Link>
        {showSwitcher && (
          <form action={switchAction} className="mt-3">
            <input type="hidden" name="return_to" value={homeHref} />
            <label htmlFor={`${institution}-organization`} className="sr-only">
              Active organization
            </label>
            <select
              id={`${institution}-organization`}
              name="organization_id"
              defaultValue={organizationId}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}
              className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground h-9 w-full rounded-lg border px-2 text-xs"
            >
              {organizations.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.role})
                </option>
              ))}
            </select>
          </form>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Administration">
        <label className="sr-only" htmlFor="institution-menu-search">Find a page</label><input id="institution-menu-search" className="border-sidebar-border bg-sidebar-accent text-sidebar-foreground mb-4 w-full rounded-lg border px-3 py-2 text-sm" placeholder="Find a page…" value={menuSearch} onChange={e=>setMenuSearch(e.target.value)}/>
        <div className="space-y-3">
          {navGroups.map((group) => {
            const q=menuSearch.trim().toLowerCase();
            const items=q?group.items.filter(item=>(group.label+' '+item.label).toLowerCase().includes(q)):group.items;
            if(!items.length)return null;
            const collapsed = !q&&Boolean(collapsedGroups[group.key]);
            return (
              <div key={group.key}>
                <button
                  type="button"
                  onClick={() => toggleGroup(group.key)}
                  aria-expanded={!collapsed}
                  className="text-sidebar-foreground/40 hover:text-sidebar-foreground/70 flex w-full items-center justify-between rounded-md px-2 py-1 text-[10px] font-semibold tracking-[0.12em] uppercase transition-colors"
                >
                  {group.label}
                  <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', collapsed && '-rotate-90')} />
                </button>
                {!collapsed && (
                  <div className="mt-1 space-y-0.5">
                    {items.map((item) => {
                      const Icon = ICONS[item.icon];
                      const isActive = active?.href === item.href;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          aria-current={isActive ? 'page' : undefined}
                          className={cn(
                            'group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-sidebar-ring/70 focus-visible:outline-none',
                            isActive
                              ? accent.active
                              : 'text-sidebar-foreground/65 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                          )}
                        >
                          {isActive && <span className={cn('absolute inset-y-1.5 left-0 w-0.5 rounded-full', accent.bar)} />}
                          <Icon className={cn('h-4 w-4 shrink-0', isActive ? accent.text : 'opacity-80')} />
                          <span className="min-w-0 truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      <div className="border-sidebar-border space-y-0.5 border-t p-3">
        <Link
          href={memberPortalHref}
          className="text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs"
        >
          <ExternalLink className="h-4 w-4" />
          Open member portal
        </Link>
        <Link
          href="/settings"
          className="text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs"
        >
          <UserCircle className="h-4 w-4" />
          My account
        </Link>
        <div className="flex items-center justify-between gap-2 px-1 pt-1">
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground flex items-center gap-2 rounded-lg px-1.5 py-2 text-xs"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
          <ThemeToggle />
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="bg-background min-h-screen"
      style={
        {
          '--admin-accent': institution === 'school' ? 'hsl(160 84% 39%)' : 'hsl(243 75% 59%)',
        } as CSSProperties
      }
    >
      <aside className="bg-sidebar border-sidebar-border fixed inset-y-0 left-0 z-40 hidden w-64 border-r lg:block">
        {sidebar}
      </aside>

      <div className="lg:pl-64">
        <header className="bg-background/85 border-border sticky top-0 z-30 flex h-14 items-center gap-3 border-b px-4 backdrop-blur lg:h-16 lg:px-8">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 opacity-70"
            style={{ background: 'linear-gradient(90deg, var(--admin-accent), transparent 55%)' }}
          />
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className={cn('flex h-9 w-9 items-center justify-center rounded-lg lg:hidden', accent.solid)}
            aria-label="Open administration menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm sm:flex">
            <Link
              href={homeHref}
              aria-label="Administration home"
              className="text-muted-foreground hover:text-foreground rounded p-1 transition-colors"
            >
              <Home className="h-4 w-4" />
            </Link>
            {active && (
              <>
                <ChevronRight className="text-muted-foreground/50 h-3.5 w-3.5 shrink-0" />
                <span className="text-muted-foreground hidden max-w-40 truncate md:inline">{active.groupLabel}</span>
                <ChevronRight className="text-muted-foreground/50 hidden h-3.5 w-3.5 shrink-0 md:inline" />
                <span className="text-foreground max-w-52 truncate font-medium">{active.label}</span>
              </>
            )}
            {extraSegments.map((segment) => (
              <span key={segment} className="flex min-w-0 items-center gap-1.5">
                <ChevronRight className="text-muted-foreground/50 h-3.5 w-3.5 shrink-0" />
                <span className="text-muted-foreground max-w-40 truncate">{prettySegment(segment)}</span>
              </span>
            ))}
          </nav>

          <span className="min-w-0 truncate text-sm font-semibold sm:hidden">{organizationName}</span>

          <div className="ml-auto flex items-center gap-2">
            <span className="border-border text-muted-foreground hidden items-center rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize lg:inline-flex">
              {roleLabel}
            </span>
            <Link
              href={memberPortalHref}
              className="text-muted-foreground hover:text-foreground hidden items-center gap-1.5 text-xs font-medium transition-colors md:flex"
            >
              Member portal
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
        <DashboardFooter />
      </div>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/60"
            onClick={() => setDrawerOpen(false)}
            aria-label="Close administration menu"
          />
          <aside className="bg-sidebar border-sidebar-border absolute inset-y-0 left-0 w-72 max-w-[88vw] border-r shadow-2xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="text-sidebar-foreground/70 hover:bg-sidebar-accent absolute top-3 right-3 z-10 rounded-lg p-2"
              aria-label="Close administration menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}
    </div>
  );
}
