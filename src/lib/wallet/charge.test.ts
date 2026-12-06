// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), balance: vi.fn(), settings: vi.fn(), profile: vi.fn() }));
vi.mock('./client', () => ({ walletRpc: mocks.rpc }));
vi.mock('./balance', () => ({ ensureWallet: mocks.balance }));
vi.mock('./settings', () => ({ getWalletSettings: mocks.settings }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }) }) }));

import { shouldUseWallet, walletCheckStudyCredits, walletChargeStudyCredits } from './charge';

const balance = { walletBalance: 200, walletReserved: 0, planBalance: 0, planReserved: 0, available: 200, frozen: false, planId: null, periodStart: null, periodEnd: null };
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('WALLET_CHARGING_ENABLED', 'true');
  mocks.settings.mockResolvedValue({ studyCreditWeight: 20 });
  mocks.balance.mockResolvedValue(balance);
  mocks.profile.mockResolvedValue({ data: { sponsored_institution_name: null }, error: null });
  mocks.rpc.mockResolvedValue({});
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

describe('study wallet eligibility and charging', () => {
  it('does not query profiles while the wallet flag is off', async () => {
    vi.stubEnv('WALLET_CHARGING_ENABLED', 'false');
    expect(await shouldUseWallet('u')).toBe(false);
    expect(mocks.profile).not.toHaveBeenCalled();
  });
  it('keeps sponsored institution accounts on legacy limits', async () => {
    mocks.profile.mockResolvedValue({ data: { sponsored_institution_name: 'A school' }, error: null });
    expect(await shouldUseWallet('u')).toBe(false);
  });
  it('propagates a profile infrastructure failure instead of assuming eligibility', async () => {
    mocks.profile.mockResolvedValue({ data: null, error: { message: 'unavailable' } });
    await expect(shouldUseWallet('u')).rejects.toThrow(/Profile lookup failed/);
  });
  it('checks the weighted feature cost against spendable credits', async () => {
    mocks.balance.mockResolvedValue({ ...balance, available: 79 });
    expect(await walletCheckStudyCredits('u', 4)).toMatchObject({ success: false, remaining: 79 });
    mocks.balance.mockResolvedValue({ ...balance, available: 80 });
    expect(await walletCheckStudyCredits('u', 4)).toMatchObject({ success: true, remaining: 80 });
  });
  it('blocks frozen wallets even with a positive cached balance', async () => {
    mocks.balance.mockResolvedValue({ ...balance, frozen: true });
    expect((await walletCheckStudyCredits('u', 1)).success).toBe(false);
  });
  it('uses the plan expiry or next UTC midnight as the reset', async () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-06T23:45:00Z'));
    expect((await walletCheckStudyCredits('u', 1)).reset).toBe(Date.parse('2026-12-07T00:00:00Z'));
    mocks.balance.mockResolvedValue({ ...balance, periodEnd: '2027-01-06T12:00:00Z' });
    expect((await walletCheckStudyCredits('u', 1)).reset).toBe(Date.parse('2027-01-06T12:00:00Z'));
  });
  it('charges integer weighted credits with the app and idempotency key', async () => {
    expect(await walletChargeStudyCredits('u', 'flashcards', 2, 'request-1')).toEqual({ charged: true, credits: 40 });
    expect(mocks.rpc).toHaveBeenCalledWith('charge_credits', expect.objectContaining({ p_user: 'u', p_amount: 40, p_app: 'study', p_idempotency_key: 'study:request-1' }));
  });
  it('reports an insufficient-credit race without throwing after generation', async () => {
    mocks.rpc.mockRejectedValue(new Error('insufficient_credits'));
    expect(await walletChargeStudyCredits('u', 'flashcards', 2)).toEqual({ charged: false, credits: 40, reason: 'insufficient_credits' });
  });
  it('does not turn infrastructure failures into success', async () => {
    mocks.rpc.mockRejectedValue(new Error('database unavailable'));
    await expect(walletChargeStudyCredits('u', 'flashcards', 2)).rejects.toThrow('database unavailable');
  });
});
