import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { PublicPlan } from '@/lib/wallet/types';
import { SharedPlanCards } from './SharedPlanCards';

function plan(overrides: Partial<PublicPlan> = {}): PublicPlan {
  return {
    id: 'student-pro-monthly',
    name: 'Pro',
    description: 'A plan from the central catalogue',
    family: 'student',
    cycle: 'monthly',
    tier: 'PRO',
    creditsPerPeriod: 12_000,
    periodDays: 30,
    features: ['Catalogue feature'],
    showOnOnline: true,
    sortOrder: 10,
    prices: [{ currency: 'USD', amount: 2.99, provider: 'paddle' }],
    ...overrides,
  };
}
const free = plan({
  id: 'student-free',
  name: 'Free',
  cycle: 'none',
  tier: 'FREE',
  creditsPerPeriod: 0,
  sortOrder: 0,
  prices: [{ currency: 'USD', amount: 0, provider: 'none' }],
});
const monthly = plan();
const annual = plan({
  id: 'student-pro-annual',
  cycle: 'annual',
  creditsPerPeriod: 144_000,
  periodDays: 365,
  prices: [{ currency: 'USD', amount: 28.7, provider: 'paddle' }],
});
const elite = plan({
  id: 'student-elite-monthly',
  name: 'Elite',
  tier: 'ELITE',
  creditsPerPeriod: 30_000,
  sortOrder: 20,
  prices: [{ currency: 'USD', amount: 4.99, provider: 'paddle' }],
});
const parent = plan({
  id: 'parent-pro-annual',
  name: 'Parent Plus',
  family: 'parent',
  cycle: 'annual',
  prices: [{ currency: 'USD', amount: 19.1, provider: 'paddle' }],
});

describe('SharedPlanCards', () => {
  it('shows one card per displayed cycle, with free and authoritative checkout values', async () => {
    const user = userEvent.setup();
    render(<SharedPlanCards plans={[elite, annual, free, monthly]} />);
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Monthly' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Choose plan Pro (Monthly)' })).toHaveAttribute(
      'href',
      '/checkout?plan=student-pro-monthly'
    );
    expect(screen.getByText('$2.99')).toBeInTheDocument();
    expect(screen.getByText('12,000')).toBeInTheDocument();
    expect(screen.queryByText('$28.70')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Annual' }));
    expect(screen.getByRole('button', { name: 'Annual' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'Free' })).toBeInTheDocument();
    expect(screen.getByText('$28.70')).toBeInTheDocument();
    expect(screen.getByText('USD · Billed annually')).toBeInTheDocument();
    expect(screen.getByText('144,000')).toBeInTheDocument();
    expect(screen.getByText('Shared AI credits / 365 days')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose plan Pro (Annual)' })).toHaveAttribute(
      'href',
      '/checkout?plan=student-pro-annual'
    );
    expect(screen.queryByText('$2.99')).not.toBeInTheDocument();
  });

  it('exposes plan families without mixing checkout products between audiences', async () => {
    const user = userEvent.setup();
    render(<SharedPlanCards plans={[parent, annual, monthly, free]} />);
    expect(screen.getByRole('button', { name: 'Student' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('heading', { name: 'Parent Plus' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Parent' }));
    expect(screen.getByRole('button', { name: 'Parent' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Parent Plus' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose plan Parent Plus (Annual)' })).toHaveAttribute(
      'href',
      '/checkout?plan=parent-pro-annual'
    );
  });

  it('preserves the current tier and does not expose checkout in consumption-only mode', () => {
    const { rerender } = render(<SharedPlanCards plans={[free, monthly, elite]} currentTier="PRO" />);
    const current = screen.getByRole('heading', { name: 'Pro' }).closest('article')!;
    expect(within(current).getAllByText('Current tier')).toHaveLength(2);
    expect(within(current).queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Choose plan Elite (Monthly)' })).toBeInTheDocument();

    rerender(<SharedPlanCards plans={[free, monthly, elite]} currentTier="PRO" allowCheckout={false} />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Plan details only')).toBeInTheDocument();
  });

  it('does not advertise an invented price or link for unavailable products', () => {
    const noPaddlePrice = plan({
      prices: [{ currency: 'PKR', amount: 123, provider: 'paypro' }],
    });
    render(<SharedPlanCards plans={[noPaddlePrice]} />);
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(/123/)).not.toBeInTheDocument();
    expect(screen.getByText('Catalogue feature')).toBeInTheDocument();
  });

  it('shows a helpful empty state rather than invented catalogue entries', () => {
    render(<SharedPlanCards plans={[]} />);
    expect(screen.getByRole('status')).toHaveTextContent('No plans are currently available.');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
  it('shows the verified public signup offer without presenting it as a daily or subscription grant', () => {
    const { rerender } = render(<SharedPlanCards plans={[free, monthly]} signupCredits={750} />);
    expect(screen.getByText('New accounts receive 750 shared AI credits at signup.')).toBeInTheDocument();
    expect(screen.getByText('750')).toBeInTheDocument();
    expect(screen.getByText('Shared AI credits at signup')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get started' })).toHaveAttribute('href', '/register');
    expect(screen.queryByText(/daily credit/i)).not.toBeInTheDocument();

    rerender(<SharedPlanCards plans={[free, monthly]} signupCredits={null} />);
    expect(screen.queryByText('750')).not.toBeInTheDocument();
    expect(screen.getByText('Free allowance follows the current billing policy.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Get started' })).toBeInTheDocument();

    rerender(<SharedPlanCards plans={[free, monthly]} currentTier="PRO" signupCredits={875} />);
    expect(screen.getByText('New accounts receive 875 shared AI credits at signup.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument();

    rerender(<SharedPlanCards plans={[free, monthly]} signupCredits={0} />);
    expect(screen.getByText('New accounts receive 0 shared AI credits at signup.')).toBeInTheDocument();

    rerender(<SharedPlanCards plans={[free, monthly]} currentTier="FREE" />);
    expect(screen.queryByRole('link', { name: 'Get started' })).not.toBeInTheDocument();
    expect(screen.queryByText(/at signup/i)).not.toBeInTheDocument();
  });
  it('displays the current configured daily replenishment target without promising a new grant', () => {
    const { rerender } = render(<SharedPlanCards plans={[free, monthly]} signupCredits={875} dailyFreeCreditTarget={240} />);
    expect(screen.getByText('Daily free top-up target: 240 credits')).toBeInTheDocument();
    expect(screen.getByText(/When the scheduled top-up runs/)).toHaveTextContent('not a guaranteed additional daily grant');
    rerender(<SharedPlanCards plans={[free, monthly]} currentTier="FREE" signupCredits={875} dailyFreeCreditTarget={0} />);
    expect(screen.getByText('Daily free top-up target: 0 credits')).toBeInTheDocument();
    expect(screen.getByText('Daily free top-up is disabled by the current settings.')).toBeInTheDocument();
    rerender(<SharedPlanCards plans={[free, monthly]} signupCredits={875} dailyFreeCreditTarget={null} />);
    expect(screen.getByText('Daily free top-up target is currently unavailable.')).toBeInTheDocument();
    expect(screen.queryByText('Daily free top-up target: 240 credits')).not.toBeInTheDocument();
    rerender(<SharedPlanCards plans={[monthly]} currentTier="FREE" signupCredits={875} dailyFreeCreditTarget={240} />);
    expect(screen.getByText('Daily free top-up target: 240 credits')).toBeInTheDocument();
  });

});
