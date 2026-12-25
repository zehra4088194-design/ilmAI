import { beforeEach, describe, expect, it, vi } from 'vitest';

const query = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}));
vi.mock('./client', () => ({ walletDb: () => ({ from: query.from }) }));

import { getPublicSignupCredits, getDailyFreeCreditTarget } from './public-signup';

describe('public signup credit offer', () => {
  beforeEach(() => {
    query.from.mockReturnValue({ select: query.select });
    query.select.mockReturnValue({ eq: query.eq });
    query.eq.mockReturnValue({ maybeSingle: query.maybeSingle });
    query.maybeSingle.mockReset();
  });

  it('uses the live configured signup grant, including an explicitly disabled grant', async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { value: 500 }, error: null });
    expect(await getPublicSignupCredits()).toBe(500);
    query.maybeSingle.mockResolvedValueOnce({ data: { value: 850 }, error: null });
    expect(await getPublicSignupCredits()).toBe(850);
    query.maybeSingle.mockResolvedValueOnce({ data: { value: 0 }, error: null });
    expect(await getPublicSignupCredits()).toBe(0);
    expect(query.from).toHaveBeenCalledWith('settings');
    expect(query.eq).toHaveBeenCalledWith('key', 'default_credits');
  });

  it('matches the signup function default for a missing or invalid configured value', async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(await getPublicSignupCredits()).toBe(500);
    query.maybeSingle.mockResolvedValueOnce({ data: { value: -1 }, error: null });
    expect(await getPublicSignupCredits()).toBe(500);
  });

  it('reads the separate configured daily top-up target including zero and unknown', async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: { value: 240 }, error: null });
    expect(await getDailyFreeCreditTarget()).toBe(240);
    expect(query.eq).toHaveBeenCalledWith('key', 'daily_free_credits');
    query.maybeSingle.mockResolvedValueOnce({ data: { value: 0 }, error: null });
    expect(await getDailyFreeCreditTarget()).toBe(0);
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'DB unavailable' } });
    expect(await getDailyFreeCreditTarget()).toBeNull();
  });

  it('does not present an unverified numeric offer if the database is unavailable', async () => {
    query.maybeSingle.mockResolvedValueOnce({ data: null, error: { message: 'DB unavailable' } });
    expect(await getPublicSignupCredits()).toBeNull();
    query.maybeSingle.mockRejectedValueOnce(new Error('DB unavailable'));
    expect(await getPublicSignupCredits()).toBeNull();
  });
});
