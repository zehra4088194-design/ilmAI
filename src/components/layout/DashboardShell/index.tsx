'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { DashboardNavbar } from '@/components/layout/DashboardNavbar';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { DashboardFooter } from '@/components/layout/DashboardFooter';
import { DashboardStoreAd } from '@/components/features/ads/DashboardStoreAd';
import { SideChatWidget } from '@/components/features/ai-selector/SideChatWidget';
import { FeatureTour } from '@/components/features/onboarding/FeatureTour';
import { PracticeStartNudge } from '@/components/features/onboarding/PracticeStartNudge';
import type {DashboardAccountSummary} from '@/lib/entry-test/sidebar-summary';
import {isEntryPortalPath} from '@/lib/entry-test/portal-navigation';
import type { InstitutionBranding } from '@/lib/branding/resolveInstitutionBranding';

export function DashboardShell({ children, branding,entryPortalEnabled=false,accountSummary,authenticatedOwner }: { children: ReactNode; branding?: InstitutionBranding | null;entryPortalEnabled?:boolean;accountSummary?:DashboardAccountSummary;authenticatedOwner?:string }) {
  const pathname = usePathname();
  const entryPortal=isEntryPortalPath(pathname);
  const fullScreenTutor = pathname === '/ai-tutor' || pathname === '/ai-tutor/';
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [desktopSidebarHovered, setDesktopSidebarHovered] = useState(false);
  const [featureTourOpen, setFeatureTourOpen] = useState(false);

  useEffect(() => {
    if (!desktopSidebarOpen || desktopSidebarHovered || featureTourOpen) return;

    const timer = window.setTimeout(() => {
      setDesktopSidebarOpen(false);
    }, 10_000);

    return () => window.clearTimeout(timer);
  }, [desktopSidebarHovered, desktopSidebarOpen, featureTourOpen]);

  const setDesktopSidebar = (open: boolean) => {
    setDesktopSidebarOpen(open);
  };
  const toggleDesktopSidebar = () => {
    setDesktopSidebarOpen((open) => !open);
  };

  return (
    <div className={`bg-background flex min-h-dvh min-w-0 overflow-x-clip ${fullScreenTutor ? 'h-dvh overflow-y-hidden' : ''}`}>
      <DashboardSidebar
        mobileOpen={mobileMenuOpen}
        onMobileOpenChange={setMobileMenuOpen}
        desktopOpen={desktopSidebarOpen}
        onDesktopOpenChange={setDesktopSidebar}
        onDesktopHoverChange={setDesktopSidebarHovered}
        branding={branding}
        entryPortalEnabled={entryPortalEnabled} accountSummary={accountSummary} authenticatedOwner={authenticatedOwner}
      />
      <div className={`flex min-h-dvh min-w-0 flex-1 flex-col transition-[margin] duration-300 ${desktopSidebarOpen ? 'lg:ml-64' : 'lg:ml-0'}`}>
        <DashboardNavbar
          accountSummary={accountSummary} authenticatedOwner={authenticatedOwner}
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen((open) => !open)}
          desktopSidebarOpen={desktopSidebarOpen}
          onToggleDesktopSidebar={toggleDesktopSidebar}
        />
        <main className={fullScreenTutor ? "mt-16 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden" : "mt-16 min-w-0 flex-1 p-3 pb-24 sm:p-4 sm:pb-6 md:p-6 lg:p-8"}>
          {children}
          {!fullScreenTutor && <DashboardStoreAd />}
        </main>
        {!fullScreenTutor && <DashboardFooter />}
      </div>
      <SideChatWidget />
      {!entryPortal&&<FeatureTour
        mobileMenuOpen={mobileMenuOpen}
        onMobileMenuChange={setMobileMenuOpen}
        onTourOpenChange={setFeatureTourOpen}
      />}
      {!entryPortal&&<PracticeStartNudge featureTourOpen={featureTourOpen} />}
    </div>
  );
}
