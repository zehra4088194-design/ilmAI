import { cleanup, fireEvent, render, within } from '@testing-library/react';
import type { ComponentPropsWithoutRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DashboardAccountSummary } from '@/lib/entry-test/sidebar-summary';
import { DashboardSidebar } from './index';

vi.mock('next/navigation', () => ({
  usePathname: () => '/settings',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next/link', () => ({
  default: (props: ComponentPropsWithoutRef<'a'>) => <a {...props} />,
}));
vi.mock('@/hooks/auth/useAuth', () => ({
  useAuth: () => ({ user: null, signOut: vi.fn() }),
}));
vi.mock('@/components/features/support/SupportDonateWidget', () => ({
  SupportDonateWidget: () => null,
}));

const summary = {
  id: 'student-test',
  role: 'student',
  fullName: 'Student',
  isProfileComplete: true,
} as DashboardAccountSummary;

afterEach(cleanup);

describe('Dashboard sidebar Account navigation', () => {
  it('collapses every Account route together and restores the active route on desktop', () => {
    const { container } = render(<DashboardSidebar accountSummary={summary} entryPortalEnabled />);
    const desktop = within(container.querySelector('aside')!);
    const account = desktop.getByRole('button', { name: 'Account' });
    const links = container.querySelector('#sidebar-account-desktop') as HTMLElement;
    for (const name of ['Entry Test', 'School Portal', 'Subscription', 'Store', 'Settings']) {
      expect(within(links).getByRole('link', { name })).toBeDefined();
    }
    expect(account.getAttribute('aria-expanded')).toBe('true');
    expect(within(links).getByRole('link', { name: 'Settings' }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(account);
    expect(account.getAttribute('aria-expanded')).toBe('false');
    expect(links.hidden).toBe(true);
    expect(desktop.queryByRole('link', { name: 'Entry Test' })).toBeNull();
    expect(desktop.getByRole('link', { name: 'Dashboard' })).toBeDefined();
    fireEvent.click(account);
    expect(links.hidden).toBe(false);
    expect(within(links).getByRole('link', { name: 'Settings' }).getAttribute('aria-current')).toBe('page');
  });

  it('shares the disclosure state with the mobile drawer and has distinct control targets', () => {
    const { container } = render(<DashboardSidebar accountSummary={summary} entryPortalEnabled mobileOpen />);
    const [desktop, mobile] = [...container.querySelectorAll('aside')].map((aside) => within(aside));
    const desktopButton = desktop.getByRole('button', { name: 'Account' });
    const mobileButton = mobile.getByRole('button', { name: 'Account' });
    expect(desktopButton.getAttribute('aria-controls')).toBe('sidebar-account-desktop');
    expect(mobileButton.getAttribute('aria-controls')).toBe('sidebar-account-mobile');
    fireEvent.click(mobileButton);
    expect(mobileButton.getAttribute('aria-expanded')).toBe('false');
    expect(desktopButton.getAttribute('aria-expanded')).toBe('false');
    expect(mobile.queryByRole('link', { name: 'School Portal' })).toBeNull();
    fireEvent.click(mobileButton);
    expect(mobile.getByRole('link', { name: 'School Portal' })).toBeDefined();
    expect(desktopButton.getAttribute('aria-expanded')).toBe('true');
  });
});
