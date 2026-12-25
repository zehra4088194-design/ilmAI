// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ walletRpc: vi.fn(), review: vi.fn(), user: vi.fn() }));
vi.mock('@/lib/wallet/client', () => ({
  walletRpc: mocks.walletRpc, walletDb: () => ({ from: () => ({ upsert: mocks.review }) }),
}));
vi.mock('@/lib/wallet/charge', () => ({ walletChargingEnabled: () => process.env.WALLET_CHARGING_ENABLED === 'true' }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ auth: { admin: { getUserById: mocks.user } } }) }));
import { POST } from './route';
const userId = '11111111-1111-4111-8111-111111111111';
const auth = 'Bearer ' + 'a'.repeat(40);
const at = Date.now();
const event = { id: 'event-1', type: 'INITIAL_PURCHASE', app_id: 'app787476b764', store: 'PLAY_STORE',
  environment: 'PRODUCTION', app_user_id: userId, original_app_user_id: userId, product_id: 'online_student_pro:monthly',
  original_transaction_id: 'GPA.0001', transaction_id: 'GPA.0001',
  event_timestamp_ms: at, purchased_at_ms: at, expiration_at_ms: at + 30 * 86400_000, country_code: 'PK',
  currency: 'PKR', price_in_purchased_currency: 799, period_type: 'NORMAL', presented_offering_id: 'online_play' };
const request = (patch = {}, authorization = auth) => new Request('https://ilmai.study/api/payments/revenuecat/online/webhook', {
  method: 'POST', headers: { authorization }, body: JSON.stringify({ api_version: '1.0', event: { ...event, ...patch } }),
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('ONLINE_REVENUECAT_WEBHOOK_TOKEN', 'a'.repeat(40));
  vi.stubEnv('STUDY_REVENUECAT_WEBHOOK_TOKEN', 'b'.repeat(40));
  vi.stubEnv('ONLINE_REVENUECAT_BILLING_ENABLED', 'true');
  vi.stubEnv('ONLINE_REVENUECAT_NEW_SALES_ENABLED', 'true');
  vi.stubEnv('WALLET_CHARGING_ENABLED', 'true');
  vi.stubEnv('WALLET_BILLING_ENABLED', 'true');
  mocks.walletRpc.mockResolvedValue({ status: 'processed' });
  mocks.review.mockResolvedValue({ error: null });
  mocks.user.mockResolvedValue({ error: null, data: { user: { id: userId, email: 'example@test.invalid' } } });
});
describe('RevenueCat webhook route', () => {
  it('rejects unauthorized, unconfigured, and disabled requests before wallet writes', async () => {
    expect((await POST(request({}, 'wrong'))).status).toBe(401);
    vi.stubEnv('ONLINE_REVENUECAT_BILLING_ENABLED', 'false');
    expect((await POST(request())).status).toBe(503);
    vi.stubEnv('ONLINE_REVENUECAT_WEBHOOK_TOKEN', '');
    expect((await POST(request())).status).toBe(503);
    expect(mocks.walletRpc).not.toHaveBeenCalled();
  });
  it('cannot use the Study webhook credential', async () => {
    expect((await POST(request({}, 'Bearer ' + 'b'.repeat(40)))).status).toBe(401);
    vi.stubEnv('ONLINE_REVENUECAT_WEBHOOK_TOKEN', 'b'.repeat(40));
    expect((await POST(request({}, 'Bearer ' + 'b'.repeat(40)))).status).toBe(503);
    expect(mocks.walletRpc).not.toHaveBeenCalled();
  });
  it('allows authenticated handshake and ignores sandbox and other apps while off', async () => {
    vi.stubEnv('ONLINE_REVENUECAT_BILLING_ENABLED', 'false');
    for (const patch of [{ type: 'TEST' }, { environment: 'SANDBOX' }, { app_id: 'appefece4e96f' }]) {
      expect((await POST(request(patch))).status).toBe(200);
    }
    expect(mocks.walletRpc).not.toHaveBeenCalled();
  });
  it('checks authoritative Supabase identity before atomic settlement', async () => {
    expect((await POST(request())).status).toBe(200);
    expect(mocks.user).toHaveBeenCalledWith(userId);
    expect(mocks.walletRpc).toHaveBeenCalledWith('online_play_apply_event', {
      p_event: expect.objectContaining({ userId, productId: 'online_student_pro:monthly', amount: 799, currency: 'PKR' }), p_allow_initial: true,
    });
  });
  it('keeps established lifecycle processing available when new sales pause', async () => {
    vi.stubEnv('ONLINE_REVENUECAT_NEW_SALES_ENABLED', 'false');
    expect((await POST(request({ type: 'RENEWAL' }))).status).toBe(200);
    expect(mocks.walletRpc).toHaveBeenCalledWith('online_play_apply_event', expect.objectContaining({ p_allow_initial: false }));
  });
  it('does not apply payment to anonymous/unknown identities or held mappings', async () => {
    mocks.user.mockResolvedValueOnce({ error: null, data: { user: { id: userId, is_anonymous: true } } });
    expect((await POST(request())).status).toBe(503);
    expect(mocks.walletRpc).not.toHaveBeenCalled();
    mocks.walletRpc.mockResolvedValueOnce({ status: 'held' });
    expect((await POST(request())).status).toBe(422);
  });
  it('holds ambiguous ownership and rejects malformed/oversized body', async () => {
    expect((await POST(request({ original_app_user_id: 'different' }))).status).toBe(422);
    expect(mocks.review).toHaveBeenCalled();
    expect(mocks.walletRpc).not.toHaveBeenCalled();
    expect((await POST(request({ price_in_purchased_currency: 0 }))).status).toBe(400);
    expect((await POST(request({ currency: 'JPY' }))).status).toBe(400);
    expect((await POST(request({ currency: 'KWD' }))).status).toBe(400);
    expect((await POST(new Request('https://ilmai.study/api/payments/revenuecat/online/webhook', { method: 'POST', headers: { authorization: auth }, body: 'x'.repeat(65537) }))).status).toBe(413);
  });
});
