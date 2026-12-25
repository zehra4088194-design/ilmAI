import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { PublicPlan } from '@/lib/wallet/types';
import { DEFAULT_PLATFORM_SETTINGS, type PlatformSettings } from '@/lib/platform-settings/shared';
import { legacyStudentCreditFeatures, PricingSectionV2 } from './PricingSectionV2';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/auth/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/hooks/usePlatformSettings', () => ({
  usePlatformSettings: (settings?: PlatformSettings) => settings ?? DEFAULT_PLATFORM_SETTINGS,
}));

const free: PublicPlan = {
  id: 'student-free',
  name: 'Free',
  family: 'student',
  tier: 'FREE',
  cycle: 'none',
  description: '',
  creditsPerPeriod: 0,
  periodDays: 30,
  showOnOnline: true,
  sortOrder: 0,
  features: ['Read study books online'],
  prices: [{ amount: 0, provider: 'none', currency: 'USD' }],
};
const pro: PublicPlan = {
  ...free,
  id: 'student-pro-monthly',
  name: 'Pro',
  tier: 'PRO',
  cycle: 'monthly',
  creditsPerPeriod: 12_000,
  sortOrder: 10,
  features: ['Central feature'],
  prices: [{ amount: 2.99, provider: 'paddle', currency: 'USD' }],
};
const parent: PublicPlan = {
  ...pro,
  id: 'parent-pro-monthly',
  name: 'Parent Plus',
  family: 'parent',
  prices: [{ amount: 1.99, provider: 'paddle', currency: 'USD' }],
};

describe('public pricing credit and catalogue consistency', () => {
  it('uses live wallet signup credits and central plan products instead of legacy credit labels', async () => {
    const user = userEvent.setup();
    render(
      <PricingSectionV2
        initialSettings={DEFAULT_PLATFORM_SETTINGS}
        walletCatalog={{ plans: [free, pro, parent], signupCredits: 500, dailyFreeCreditTarget: 240 }}
      />
    );
    expect(screen.getByText('New accounts receive 500 shared AI credits at signup.')).toBeInTheDocument();
    expect(screen.getByText('Shared AI credits at signup')).toBeInTheDocument();
    expect(screen.getByText('Daily free top-up target: 240 credits')).toBeInTheDocument();
    expect(screen.getByText('12,000')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: 'Choose plan Pro (Monthly)' })).toHaveAttribute(
      'href',
      '/checkout?plan=student-pro-monthly'
    );
    expect(screen.queryByText(/20 shared AI credits/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0 AI credits each month/)).not.toBeInTheDocument();
    expect(screen.queryByText(/daily top.up/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Parent' }));
    expect(screen.getByRole('heading', { name: 'Parent Plus' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose plan Parent Plus (Monthly)' })).toHaveAttribute(
      'href',
      '/checkout?plan=parent-pro-monthly'
    );

    await user.click(screen.getByRole('button', { name: 'School / College' }));
    expect(screen.getByRole('combobox', { name: 'Institution type' })).toBeInTheDocument();
  });

  it('does not fall back to old wallet-plan prices or credits when the central catalogue is unavailable', () => {
    render(<PricingSectionV2 walletCatalog={{ plans: null, signupCredits: null }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Central pricing is temporarily unavailable');
    expect(screen.queryByRole('link', { name: /choose plan/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/20 shared AI credits/)).not.toBeInTheDocument();
  });

  it('uses the configured legacy weekly allowance rather than stale feature copy and 0 per month', () => {
    const fallback = DEFAULT_PLATFORM_SETTINGS.subscriptionPlans.FREE;
    const configured = {
      ...fallback,
      limits: { ...fallback.limits, aiCreditsWeekly: 30, aiCreditsMonthly: 0 },
      features: ['20 shared AI credits every week', ...fallback.features],
    };
    const features = legacyStudentCreditFeatures(configured);
    expect(features[0]).toBe('30 shared AI credits each week');
    expect(features).not.toContain('20 shared AI credits every week');
    expect(features).toContain('Printed scan: 1 shared AI credit');

    const settings: PlatformSettings = {
      ...DEFAULT_PLATFORM_SETTINGS,
      subscriptionPlans: { ...DEFAULT_PLATFORM_SETTINGS.subscriptionPlans, FREE: configured },
    };
    render(<PricingSectionV2 initialSettings={settings} />);
    expect(screen.getByText('30 shared AI credits each week')).toBeInTheDocument();
    expect(screen.queryByText(/0 AI credits each month/)).not.toBeInTheDocument();
  });
});
