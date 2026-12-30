import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ pathname: '/diagnostic', tier: 'FREE' as string | null }));
vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname }));
vi.mock('@/store/auth.store', () => ({ useAuthStore: (select: (state: unknown) => unknown) =>
  select({ user: mocks.tier ? { subscriptionTier: mocks.tier } : null }) }));
vi.mock('./HouseAdBanner', () => ({ HouseAdBanner: ({ slot, autoRotate, className }: { slot: string; autoRotate?: boolean; className: string }) =>
  <a href="https://ilmai.store" data-slot={slot} data-rotate={String(autoRotate)} className={className}>Promoted store product</a> }));
vi.mock('@/components/layout/DashboardNavbar', () => ({ DashboardNavbar: () => null }));
vi.mock('@/components/layout/DashboardSidebar', () => ({ DashboardSidebar: () => null }));
vi.mock('@/components/layout/DashboardFooter', () => ({ DashboardFooter: () => <footer>App footer</footer> }));
vi.mock('@/components/features/ai-selector/SideChatWidget', () => ({ SideChatWidget: () => null }));
vi.mock('@/components/features/onboarding/FeatureTour', () => ({ FeatureTour: () => null }));
vi.mock('@/components/features/onboarding/PracticeStartNudge', () => ({ PracticeStartNudge: () => null }));

import { DashboardShell } from '@/components/layout/DashboardShell';
import { SmartAdCard } from './SmartAdCard';

const shell = (child: React.ReactNode) => <DashboardShell>{child}</DashboardShell>;

afterEach(() => { cleanup(); mocks.pathname = '/diagnostic'; mocks.tier = 'FREE'; });

describe('authenticated dashboard store ad integration', () => {
  it('renders the first-party product below Diagnostic Test and above the footer, without a rotating test distraction', () => {
    mocks.pathname = '/diagnostic';
    render(shell(<section><h1>Diagnostic Test</h1><button>Next question</button></section>));
    const test = screen.getByRole('button', { name: 'Next question' });
    const ad = screen.getByRole('link', { name: 'Promoted store product' });
    expect(test.compareDocumentPosition(ad) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ad.compareDocumentPosition(screen.getByRole('contentinfo')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ad).toHaveAttribute('data-slot', 'store_products');
    expect(ad).toHaveAttribute('data-rotate', 'false');
    expect(ad).toHaveClass('print:hidden');
  });

  it('adds an ad when navigating to uncovered screens but leaves existing dashboard and library placements alone', () => {
    mocks.pathname = '/dashboard';
    const view = render(shell(<><h1>Dashboard</h1><SmartAdCard slot="store_products" /></>));
    expect(screen.getAllByRole('link', { name: 'Promoted store product' })).toHaveLength(1);
    mocks.pathname = '/library/biology';
    view.rerender(shell(<><h1>Library</h1><SmartAdCard slot="store_products" /></>));
    expect(screen.getAllByRole('link', { name: 'Promoted store product' })).toHaveLength(1);
    mocks.pathname = '/practice';
    view.rerender(shell(<h1>Practice</h1>));
    expect(screen.getAllByRole('link', { name: 'Promoted store product' })).toHaveLength(1);
  });

  it('gives only AI Tutor a full-height chat without its footer or store ad', () => {
    mocks.pathname = '/ai-tutor';
    const view = render(shell(<h1>AI Tutor</h1>));
    expect(screen.queryByRole('link', { name: 'Promoted store product' })).toBeNull();
    expect(screen.queryByRole('contentinfo')).toBeNull();
    expect(screen.getByRole('main')).toHaveClass('min-h-0', 'overflow-hidden');
    mocks.pathname = '/diagnostic';
    view.rerender(shell(<h1>Diagnostic Test</h1>));
    expect(screen.getByRole('link', { name: 'Promoted store product' })).toBeVisible();
    expect(screen.getByRole('contentinfo')).toBeVisible();
  });

  it.each(['PRO', 'ELITE', null])('never renders a dashboard ad for the %s account', (tier) => {
    mocks.tier = tier;
    render(shell(<h1>Diagnostic Test</h1>));
    expect(screen.queryByRole('link', { name: 'Promoted store product' })).toBeNull();
  });
});
