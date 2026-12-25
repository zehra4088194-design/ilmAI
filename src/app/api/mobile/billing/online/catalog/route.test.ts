// @vitest-environment node
import { describe, expect, it, vi, beforeEach } from 'vitest';
const mocks = vi.hoisted(() => ({ auth: vi.fn(), state: vi.fn() }));
vi.mock('@/lib/supabase/mobile-context', () => ({
  authenticateMobile: mocks.auth,
  mobileJson: (value: unknown, status = 200) => Response.json(value, { status }),
}));
vi.mock('@/lib/payments/revenuecat/online-server', async () => ({
  readOnlinePlayState: mocks.state,
  onlinePlayCatalog: (s: any) => ({ available: s.available, offeringId: 'online_play', plans: s.plans, reason: s.reason }),
  onlinePlayStatus: (s: any) => ({ available: s.available, tier: s.tier, balance: s.balance, pending: s.pending, expiresAt: s.expiresAt }),
}));
import { GET } from './route';
import { POST } from '../reconcile/route';
const id = '11111111-1111-4111-8111-111111111111';
const req = new Request('https://ilmai.study/api/mobile/billing/catalog');
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id } });
  mocks.state.mockResolvedValue({ available: true, plans: [], tier: 'PRO', balance: 42, expiresAt: null, pending: false });
});
describe('mobile Play billing endpoints', () => {
  it('require verified native account, reject cookies and anonymous logins', async () => {
    mocks.auth.mockResolvedValueOnce(null);
    expect((await GET(req)).status).toBe(401);
    mocks.auth.mockResolvedValueOnce({ user: { id, is_anonymous: true } });
    expect((await POST(req)).status).toBe(401);
    expect((await GET(new Request(req.url, { headers: { cookie: 'session=bad' } }))).status).toBe(401);
    expect(mocks.state).not.toHaveBeenCalled();
  });
  it('return only authenticated wallet state, ignore forged identity and payment body', async () => {
    expect(await (await GET(req)).json()).toMatchObject({ available: true, offeringId: 'online_play', plans: [] });
    const post = new Request('https://ilmai.study/api/mobile/billing/reconcile', {
      method: 'POST', body: JSON.stringify({ userId: 'attacker', tier: 'ELITE', transactionId: 'forged' }),
    });
    expect(await (await POST(post)).json()).toMatchObject({ tier: 'PRO', balance: 42, pending: false });
    expect(mocks.state).toHaveBeenCalledTimes(2);
    expect(mocks.state).toHaveBeenLastCalledWith(id);
  });
  it('fails closed when wallet/catalog unavailable', async () => {
    mocks.state.mockRejectedValueOnce(new Error('db down'));
    expect((await GET(req)).status).toBe(503);
    mocks.state.mockRejectedValueOnce(new Error('db down'));
    expect((await POST(req)).status).toBe(503);
  });
});
