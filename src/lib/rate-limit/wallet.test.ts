// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ check: vi.fn(), charge: vi.fn(), balance: vi.fn(), profile: vi.fn(), settings: vi.fn(), counter: vi.fn() }));
vi.mock('@/lib/wallet', async () => {
  const charge = await import('@/lib/wallet/charge');
  return { shouldUseWallet: charge.shouldUseWallet, walletLegacyFallbackEnabled: charge.walletLegacyFallbackEnabled, walletCheckStudyCredits: mocks.check, walletChargeStudyCredits: mocks.charge, ensureWallet: mocks.balance };
});
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }) }) }) }));
vi.mock('@/lib/platform-settings/server', () => ({ getPlatformSettings: mocks.settings }));
vi.mock('@/lib/redis/client', () => ({ getRedisCounter: mocks.counter, getRedisClient: vi.fn().mockResolvedValue(null), consumeRedisWindows: vi.fn().mockResolvedValue(null), consumeRedisWeightedWindows: vi.fn().mockResolvedValue(null) }));

import { checkAiToolLimit, consumeAiCredits, getConfiguredLimitExceededMessage, getLimitExceededMessage } from './index';
import { DEFAULT_PLATFORM_SETTINGS } from '@/lib/platform-settings/shared';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('WALLET_CHARGING_ENABLED', 'true');
  vi.stubEnv('WALLET_FALLBACK_TO_LEGACY', 'true');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mocks.profile.mockResolvedValue({ data: { sponsored_institution_name: null }, error: null });
  mocks.settings.mockResolvedValue(DEFAULT_PLATFORM_SETTINGS);
  mocks.counter.mockResolvedValue(0);
  mocks.check.mockResolvedValue({ success: true, remaining: 400, reset: 1000 });
  mocks.charge.mockResolvedValue({ charged: true, credits: 20 });
  mocks.balance.mockResolvedValue({ available: 380, periodEnd: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe('walletOrLegacy through the public study quota APIs', () => {
  it('does not advertise a weekly/monthly credit cap for the shared wallet', async () => {
    expect(await getConfiguredLimitExceededMessage('FREE')).not.toMatch(/weekly|monthly|20/);
    expect(await getConfiguredLimitExceededMessage('PRO')).not.toMatch(/600|monthly/);
    expect(getLimitExceededMessage('PRO')).not.toMatch(/600|monthly/);
  });
  it('uses legacy quota when the master flag is off', async () => {
    vi.stubEnv('WALLET_CHARGING_ENABLED', 'false');
    expect((await checkAiToolLimit('flag-off', 'FREE')).success).toBe(true);
    expect(mocks.check).not.toHaveBeenCalled();
    expect(mocks.settings).toHaveBeenCalled();
  });
  it('uses legacy quota for a sponsored institution account', async () => {
    mocks.profile.mockResolvedValue({ data: { sponsored_institution_name: 'School' }, error: null });
    await checkAiToolLimit('institution', 'PRO');
    expect(mocks.check).not.toHaveBeenCalled();
    expect(mocks.settings).toHaveBeenCalled();
  });
  it('falls back when wallet infrastructure errors and fallback is on', async () => {
    mocks.check.mockRejectedValue(new Error('db down'));
    expect((await checkAiToolLimit('fallback', 'FREE')).success).toBe(true);
    expect(mocks.settings).toHaveBeenCalled();
  });
  it('propagates wallet infrastructure errors when fallback is off', async () => {
    vi.stubEnv('WALLET_FALLBACK_TO_LEGACY', 'false');
    mocks.check.mockRejectedValue(new Error('db down'));
    await expect(checkAiToolLimit('no-fallback', 'FREE')).rejects.toThrow('db down');
    expect(mocks.settings).not.toHaveBeenCalled();
  });
  it('handles eligibility lookup failures according to the same fallback switch', async () => {
    mocks.profile.mockResolvedValue({ data: null, error: { message: 'profile down' } });
    expect((await checkAiToolLimit('eligibility', 'FREE')).success).toBe(true);
    vi.stubEnv('WALLET_FALLBACK_TO_LEGACY', 'false');
    await expect(checkAiToolLimit('eligibility', 'FREE')).rejects.toThrow('profile down');
  });
  it('keeps insufficient funds blocked and never uses the legacy fallback to bypass them', async () => {
    mocks.check.mockResolvedValue({ success: false, remaining: 0, reset: 1000 });
    expect((await checkAiToolLimit('insufficient', 'FREE')).success).toBe(false);
    expect(mocks.settings).not.toHaveBeenCalled();
  });
  it('returns a skipped-charge result after a parallel spending race without charging legacy quota', async () => {
    mocks.charge.mockResolvedValue({ charged: false, reason: 'insufficient_credits', credits: 20 });
    mocks.balance.mockResolvedValue({ available: 0, periodEnd: null });
    expect(await consumeAiCredits('raced', 'FREE')).toMatchObject({ success: false, remaining: 0 });
    expect(mocks.settings).not.toHaveBeenCalled();
  });
});
