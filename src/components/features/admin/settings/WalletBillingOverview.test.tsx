import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PublicPlan } from '@/lib/wallet/types';
import { WalletBillingOverview } from './WalletBillingOverview';

function plan(overrides: Partial<PublicPlan> = {}): PublicPlan {
  return {
    id: 'student-pro-monthly', name: 'Pro monthly', description: '', family: 'student',
    cycle: 'monthly', tier: 'PRO', creditsPerPeriod: 12345, periodDays: 30, features: [],
    showOnOnline: true, sortOrder: 1, prices: [{ currency: 'USD', amount: 3.21, provider: 'paddle' }],
    ...overrides,
  };
}

describe('WalletBillingOverview', () => {
  it('shows actual provided grant, refill and paid catalogue without legacy numbers', () => {
    render(<WalletBillingOverview walletCharging signupCredits={217} dailyTarget={83}
      plans={[plan(), plan({ id: 'parent-pro-monthly', family: 'parent', creditsPerPeriod: 99999 })]} />);
    expect(screen.getByText('217')).toBeTruthy();
    expect(screen.getByText('83')).toBeTruthy();
    expect(screen.getByText('$3.21')).toBeTruthy();
    expect(screen.getByText('12,345 credits / 30 days')).toBeTruthy();
    expect(screen.queryByText('99,999 credits / 30 days')).toBeNull();
    expect(screen.getByRole('link', { name: 'Open Billing & Credits' }).getAttribute('href')).toBe('/admin/billing-plans');
    expect(screen.getByText('On')).toBeTruthy();
  });

  it('preserves a configured zero and discloses absent catalogue and disabled wallet charging', () => {
    render(<WalletBillingOverview walletCharging={false} signupCredits={0} dailyTarget={null} plans={null} />);
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByText('Unavailable')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Live plan catalogue unavailable');
    expect(screen.getByText('Off — legacy limits active')).toBeTruthy();
  });

  it('does not invent a USD price for a plan with no Paddle USD entry', () => {
    render(<WalletBillingOverview walletCharging signupCredits={500} dailyTarget={100}
      plans={[plan({ prices: [{ currency: 'PKR', amount: 900, provider: 'paddle' }] })]} />);
    expect(screen.getByText('USD price unavailable')).toBeTruthy();
  });
});
