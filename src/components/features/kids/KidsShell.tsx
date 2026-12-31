'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeftRight, Flame, Rocket, Search, Star } from 'lucide-react';
import { KIDS_NAV, KIDS_NAV_GROUPS } from './kidsNav';

const KidsSearchContext = createContext<string>('');

/** The header search box lives in the shell, but the home dashboard's lesson cards need to
 * filter on it too — so the query is published here instead of duplicated per page. */
export function useKidsSearch(): string {
  return useContext(KidsSearchContext);
}

/** Loose so pages can filter their own lesson objects, not just the raw KIDS_NAV entries. */
export function matchesKidsQuery(item: { label: string; keywords: string; group: string }, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return `${item.label} ${item.keywords} ${item.group}`.toLowerCase().includes(q);
}

/**
 * Persistent chrome for every /kids/* page: header (mascot avatar, stars, streak, section
 * search), a grouped learning-section rail on desktop, and the same sections as a scrollable bar on
 * phones. Colours come from src/styles/kids.css so the zone keeps its look whatever app theme
 * the student has picked. Shares no chrome with the main DashboardShell.
 */
export function KidsShell({
  studentName,
  xp,
  streak,
  entryPortalEnabled=false,
  children,
}: {
  studentName: string;
  xp: number;
  streak: number;
  entryPortalEnabled?:boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [query, setQuery] = useState('');

  const isActive = (href: string) => (href === '/kids' ? pathname === '/kids' : pathname?.startsWith(href));
  const railItems = KIDS_NAV.filter((item) => item.key !== 'home' && matchesKidsQuery(item, query));

  return (
    <div className="kids-scope min-h-screen">
      <KidsSearchContext.Provider value={query}>
        <header className="kids-header sticky top-0 z-30">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
            <Link href="/kids" className="flex shrink-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(160deg,var(--k-purple-bright),var(--k-purple))] text-2xl shadow-md"
              >
                🦉
              </span>
              <span className="hidden text-lg font-black text-[var(--k-ink)] sm:block">ilm AI Kids</span>
            </Link>

            <form role="search" className="order-last flex w-full items-center gap-2 sm:order-none sm:w-auto sm:flex-1" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="kids-section-search" className="sr-only">
                Search lessons and games
              </label>
              <input
                id="kids-section-search"
                type="search"
                name="q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search lessons…"
                className="kids-search"
              />
              <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-[var(--k-ink-soft)]" />
            </form>

            <p className="order-last w-full text-sm font-bold text-[var(--k-ink-soft)] sm:order-none sm:w-auto">
              Hi {studentName}! 👋
            </p>

            <div className="flex shrink-0 items-center gap-2">
              <span className="kids-stat kids-stat--stars">
                <Star aria-hidden="true" className="h-4 w-4" fill="currentColor" />
                <span className="sr-only">Stars earned</span>
                {xp}
              </span>
              <span className="kids-stat kids-stat--streak">
                <Flame aria-hidden="true" className="h-4 w-4" fill="currentColor" />
                <span className="sr-only">Day streak</span>
                {streak}
              </span>
            </div>
          </div>
        </header>

        <div className="mx-auto flex max-w-7xl gap-6 px-4">
          <aside className="hidden w-56 shrink-0 lg:block">
            <nav aria-label="Kids sections" className="sticky top-24 flex max-h-[calc(100vh-7rem)] flex-col gap-4 overflow-y-auto py-6">
              {railItems.length === 0 && <p className="kids-sub px-3">Nothing here matches “{query}”.</p>}
              {KIDS_NAV_GROUPS.map((group) => {
                const items = railItems.filter((item) => item.group === group.key);
                if (items.length === 0) return null;
                return (
                  <div key={group.key}>
                    <p className="kids-label px-3 pb-1">{group.label}</p>
                    <ul className="flex flex-col gap-1">
                      {items.map((item) => (
                        <li key={item.key}>
                          <Link
                            href={item.href}
                            className="kids-navlink"
                            data-active={isActive(item.href) || undefined}
                            aria-current={isActive(item.href) ? 'page' : undefined}
                          >
                            <span aria-hidden="true" className="text-xl">
                              {item.emoji}
                            </span>
                            {item.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}

              {entryPortalEnabled&&<div><p className="kids-label px-3 pb-1">Account</p><Link href="/entry-test" className="kids-navlink"><ArrowLeftRight aria-hidden="true" className="h-4 w-4"/> Entry Test</Link></div>}
              <Link href="/dashboard" className="kids-navlink">
                <Rocket aria-hidden="true" className="h-4 w-4" /> I&apos;m not a kid — full app
              </Link>
            </nav>
          </aside>

          <main className="min-w-0 flex-1 py-6 pb-28 lg:pb-10">
            <motion.div key={pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
              {children}
            </motion.div>
          </main>
        </div>

        <nav aria-label="Kids sections" className="kids-mobilebar fixed inset-x-0 bottom-0 z-20 flex gap-1 overflow-x-auto px-2 py-2 lg:hidden">
          {KIDS_NAV.filter((item) => matchesKidsQuery(item, query)).map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className="kids-navlink kids-navlink--tile shrink-0"
              data-active={isActive(item.href) || undefined}
              aria-current={isActive(item.href) ? 'page' : undefined}
            >
              <span aria-hidden="true" className="text-lg">
                {item.emoji}
              </span>
              {item.label}
            </Link>
          ))}
          {entryPortalEnabled&&<Link href="/entry-test" className="kids-navlink kids-navlink--tile shrink-0"><ArrowLeftRight aria-hidden="true" className="h-5 w-5"/>Entry Test</Link>}
        </nav>
      </KidsSearchContext.Provider>
    </div>
  );
}
