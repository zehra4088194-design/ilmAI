import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PLATFORM_SETTINGS } from '@/lib/platform-settings/shared';
import type { PublicPlan } from '@/lib/wallet/types';

const mocks = vi.hoisted(() => ({
  walletEnabled: vi.fn(),
  settings: vi.fn(),
  plans: vi.fn(),
  signup: vi.fn(),
  dailyTarget: vi.fn(),
}));
vi.mock('@/lib/wallet/charge', () => ({ walletChargingEnabled: mocks.walletEnabled }));
vi.mock('@/lib/platform-settings/server', () => ({ getPlatformSettings: mocks.settings }));
vi.mock('@/lib/wallet/plans', () => ({ listPublicPlans: mocks.plans }));
vi.mock('@/lib/wallet/public-signup', () => ({ getPublicSignupCredits: mocks.signup, getDailyFreeCreditTarget: mocks.dailyTarget }));
vi.mock('./PricingSectionV2', () => ({ PricingSectionV2: () => null }));

import { PublicPricingSection } from './PublicPricingSection';

describe('public marketing pricing source', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.settings.mockResolvedValue(DEFAULT_PLATFORM_SETTINGS);
  });

  it('passes current central plans and signup grant to the public landing in wallet mode', async () => {
    const plans = [{ id: 'student-free' }] as PublicPlan[];
    mocks.walletEnabled.mockReturnValue(true);
    mocks.plans.mockResolvedValue(plans);
    mocks.signup.mockResolvedValue(825);
    mocks.dailyTarget.mockResolvedValue(240);
    const section = await PublicPricingSection({ allowCheckout: false });
    expect(section.props).toMatchObject({
      initialSettings: DEFAULT_PLATFORM_SETTINGS,
      walletCatalog: { plans, signupCredits: 825, dailyFreeCreditTarget: 240 },
      allowCheckout: false,
    });
  });

  it('keeps the wallet-mode unavailable state rather than silently falling back to old plans', async () => {
    mocks.walletEnabled.mockReturnValue(true);
    mocks.plans.mockRejectedValue(new Error('Unavailable'));
    mocks.signup.mockResolvedValue(null);
    mocks.dailyTarget.mockResolvedValue(null);
    const section = await PublicPricingSection({});
    expect(section.props.walletCatalog).toEqual({ plans: null, signupCredits: null, dailyFreeCreditTarget: null });
  });

  it('uses actual legacy settings only when wallet charging is disabled', async () => {
    mocks.walletEnabled.mockReturnValue(false);
    const section = await PublicPricingSection({});
    expect(section.props.initialSettings).toBe(DEFAULT_PLATFORM_SETTINGS);
    expect(section.props.walletCatalog).toBeUndefined();
    expect(mocks.plans).not.toHaveBeenCalled();
    expect(mocks.signup).not.toHaveBeenCalled();
    expect(mocks.dailyTarget).not.toHaveBeenCalled();
  });
});
