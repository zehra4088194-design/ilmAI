import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('./client', () => ({ walletDb: vi.fn(), publicDb: vi.fn(), walletRpc: vi.fn() }));

import { mapPlanRow, mapPublicViewRow, pickPrice, planIdFor } from './plans';
import { resolvePlanIdFromCustomData } from './payments';
import { parseWalletSettings, DEFAULT_WALLET_SETTINGS } from './settings';
import { toCreditBalances } from './balance';

describe('planIdFor', () => {
  it('builds deterministic ids and sells one-time passes as the monthly SKU', () => {
    expect(planIdFor({ tier: 'PRO', cycle: 'monthly' })).toBe('student-pro-monthly');
    expect(planIdFor({ family: 'teacher', tier: 'ELITE', cycle: 'annual' })).toBe('teacher-elite-annual');
    expect(planIdFor({ tier: 'PRO', cycle: 'one_time' })).toBe('student-pro-monthly');
  });
});

describe('plan mapping', () => {
  const row = { id: 'student-pro-monthly', name: 'Pro', description: null, family: 'student' as const, cycle: 'monthly' as const, tier_granted: 'PRO' as const, credits_per_period: '12000', period_days: 30, display_features: ['a', 5, 'b'], show_on_online: true, active: true, sort_order: 10 };
  const prices = [
    { plan_id: 'student-pro-monthly', currency: 'USD', provider: 'paddle', amount: '2.99', provider_price_id: 'pri_1', enabled: true },
    { plan_id: 'student-pro-monthly', currency: 'PKR', provider: 'paypro', amount: '827', provider_price_id: null, enabled: false },
    { plan_id: 'other', currency: 'USD', provider: 'paddle', amount: '9', provider_price_id: null, enabled: true },
  ];
  it('maps rows, coerces numbers and drops non-string features and foreign prices', () => {
    const plan = mapPlanRow(row, prices);
    expect(plan.creditsPerPeriod).toBe(12000);
    expect(plan.features).toEqual(['a', 'b']);
    expect(plan.prices).toHaveLength(2);
    expect(plan.prices[0]).toMatchObject({ currency: 'USD', amount: 2.99, provider: 'paddle' });
  });
  it('picks only an enabled price for the requested provider and currency', () => {
    const plan = mapPlanRow(row, prices);
    expect(pickPrice(plan, { provider: 'paddle', currency: 'USD' })?.amount).toBe(2.99);
    expect(pickPrice(plan, { provider: 'paypro', currency: 'PKR' })).toBeNull();
  });
  it('public mapping never carries provider price ids or the active flag', () => {
    const publicPlan = mapPublicViewRow({ id: 'x', name: 'X', description: null, family: 'student', cycle: 'monthly', tier: 'PRO', sort_order: 1, display_features: ['f'], show_on_online: true, credits_per_period: 5, period_days: 30, prices: [{ currency: 'USD', amount: '1.5', provider: 'paddle' }] });
    expect(JSON.stringify(publicPlan)).not.toMatch(/price_id|providerPriceId|"active"/);
    expect(publicPlan.prices[0]).toEqual({ currency: 'USD', amount: 1.5, provider: 'paddle' });
  });
});

describe('resolvePlanIdFromCustomData', () => {
  it('prefers an explicit plan_id', () => {
    expect(resolvePlanIdFromCustomData({ plan_id: 'student-elite-annual', tier: 'PRO' }, 'monthly')).toBe('student-elite-annual');
  });
  it('rejects malformed plan ids and falls back to family/tier/cycle', () => {
    expect(resolvePlanIdFromCustomData({ plan_id: 'Bad Id!', tier: 'PRO', plan_family: 'parent' }, 'annual')).toBe('parent-pro-annual');
  });
  it('defaults the family to student and returns null without a paid tier', () => {
    expect(resolvePlanIdFromCustomData({ tier: 'ELITE' }, 'monthly')).toBe('student-elite-monthly');
    expect(resolvePlanIdFromCustomData({ tier: 'FREE' }, 'monthly')).toBeNull();
  });
});

describe('wallet settings parsing', () => {
  it('uses defaults for missing or invalid values and keeps zero where allowed', () => {
    expect(parseWalletSettings([])).toEqual(DEFAULT_WALLET_SETTINGS);
    const s = parseWalletSettings([
      { key: 'credits_per_usd', value: 20000 }, { key: 'default_credits', value: 0 }, { key: 'daily_free_credits', value: 'x' },
      { key: 'min_credits_per_msg', value: 0 }, { key: 'study_credit_weight', value: 25 },
      { key: 'standard_model_multiplier', value: 1.25 }, { key: 'premium_model_multiplier', value: 0 },
    ]);
    expect(s.creditsPerUsd).toBe(20000);
    expect(s.defaultCredits).toBe(0);
    expect(s.dailyFreeCredits).toBe(DEFAULT_WALLET_SETTINGS.dailyFreeCredits);
    expect(s.minCreditsPerMsg).toBe(DEFAULT_WALLET_SETTINGS.minCreditsPerMsg);
    expect(s.studyCreditWeight).toBe(25);
    expect(s.standardModelMultiplier).toBe(1.25);
    expect(s.premiumModelMultiplier).toBe(DEFAULT_WALLET_SETTINGS.premiumModelMultiplier);
  });
});

describe('toCreditBalances', () => {
  it('computes spendable credits and zeroes them for frozen wallets', () => {
    const raw = { walletBalance: 500, walletReserved: 100, planBalance: 1000, planReserved: 200, planId: 'p', periodStart: null, periodEnd: null, frozen: false };
    expect(toCreditBalances(raw)?.available).toBe(1200);
    expect(toCreditBalances({ ...raw, frozen: true })?.available).toBe(0);
    expect(toCreditBalances(null)).toBeNull();
  });
});
