import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  row: { id: 'referral-1', referrer_id: 'referrer', referee_id: 'referee', status: 'pending', reward_granted: false } as Record<string, unknown>,
  failClaim: false,
  award: vi.fn(), notify: vi.fn(),
}));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: () => {
  let updating = false;
  let values: Record<string, unknown> = {};
  const filters: Array<[string, unknown]> = [];
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
    update: (patch: Record<string, unknown>) => { updating = true; values = patch; return query; },
    maybeSingle: async () => {
      if (updating && mock.failClaim) return { data: null, error: new Error('claim failed') };
      if (!filters.every(([key, value]) => mock.row[key] === value)) return { data: null, error: null };
      if (updating) Object.assign(mock.row, values);
      return { data: { ...mock.row }, error: null };
    },
  };
  return query;
} }) }));
vi.mock('@/lib/gamification/coins', () => ({ awardCoins: mock.award }));
vi.mock('@/lib/notifications/preferences', () => ({ createNotificationIfEnabled: mock.notify }));
import { processReferralConversion, REFERRAL_REWARD_COINS } from './convert';

describe('referral conversion claim', () => {
  beforeEach(() => {
    Object.assign(mock.row, { status: 'pending', reward_granted: false });
    mock.failClaim = false; vi.clearAllMocks();
  });

  it('concurrent paid deliveries reward each side only once', async () => {
    await Promise.all([processReferralConversion('referee'), processReferralConversion('referee')]);
    expect(mock.award).toHaveBeenCalledTimes(2);
    expect(mock.award).toHaveBeenCalledWith('referrer', REFERRAL_REWARD_COINS, 'referral_conversion', 'referral-1');
    expect(mock.award).toHaveBeenCalledWith('referee', REFERRAL_REWARD_COINS, 'referral_conversion', 'referral-1');
    expect(mock.notify).toHaveBeenCalledTimes(2);
  });

  it('does not award coins after a failed claim', async () => {
    mock.failClaim = true;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await processReferralConversion('referee');
    expect(mock.award).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});
