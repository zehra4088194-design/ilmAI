// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ auth: vi.fn(), checkout: vi.fn(), resolve: vi.fn(), find: vi.fn() }));
vi.mock('@/lib/payments', () => ({ getPaymentAvailability: () => ({ consumptionOnly: false }), isPaymentRegionConfigured: () => true, getPaymentProvider: () => ({ createCheckout: mocks.checkout }), PaddleRequestError: class extends Error {} }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: mocks.auth }, from: () => ({ select: () => ({ eq: () => ({ in: () => ({ gt: () => ({ limit: async () => ({ data: [], error: null }) }) }) }) }) }) }) }));
vi.mock('@/lib/utils/siteUrl', () => ({ getSiteUrl: () => 'https://ilmai.study' }));
vi.mock('@/lib/wallet', () => ({ resolveCheckoutPlan: mocks.resolve, findCheckoutPlan: mocks.find }));
import { POST } from './route';
const request = (body: unknown) => new NextRequest('https://ilmai.study/api/payments/create-session', { method: 'POST', body: JSON.stringify(body) });
const selected = { tier: 'PRO', family: 'student', cycle: 'monthly', plan: { id: 'student-pro-monthly' }, price: { amount: 4.99 } };
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv('WALLET_BILLING_ENABLED', 'true');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.auth.mockResolvedValue({ data: { user: { id: 'u', email: 'u@example.test' } } });
  mocks.resolve.mockResolvedValue(selected); mocks.find.mockResolvedValue(selected);
  mocks.checkout.mockResolvedValue({ url: 'https://ilmai.study/checkout?transaction_id=txn_local' });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
describe('shared-wallet checkout pricing', () => {
  it('requires authentication before resolving any plan', async () => {
    mocks.auth.mockResolvedValue({ data: { user: null } });
    expect((await POST(request({ planId: 'student-pro-monthly' }))).status).toBe(401);
    expect(mocks.resolve).not.toHaveBeenCalled();
  });
  it('passes the authoritative wallet price to Paddle for a plan link', async () => {
    expect((await POST(request({ planId: 'student-pro-monthly' }))).status).toBe(200);
    expect(mocks.checkout).toHaveBeenCalledWith(expect.objectContaining({ planId: 'student-pro-monthly', amountUsd: 4.99, tier: 'PRO' }));
  });
  it('never falls back to legacy money if the wallet plan is inactive or unavailable', async () => {
    mocks.find.mockRejectedValue(new Error('This plan is not available.'));
    expect((await POST(request({ tier: 'PRO', billingCycle: 'monthly' }))).status).toBe(500);
    expect(mocks.checkout).not.toHaveBeenCalled();
  });
  it('rejects an unavailable explicit plan with a user-safe response', async () => {
    mocks.resolve.mockRejectedValue(new Error('This plan is not available.'));
    expect((await POST(request({ planId: 'archived-pro' }))).status).toBe(400);
    expect(mocks.checkout).not.toHaveBeenCalled();
  });
  it('uses legacy pricing only under the explicit billing rollback switch', async () => {
    vi.stubEnv('WALLET_BILLING_ENABLED', 'false');
    expect((await POST(request({ tier: 'PRO', billingCycle: 'monthly' }))).status).toBe(200);
    expect(mocks.find).not.toHaveBeenCalled();
    expect(mocks.checkout).toHaveBeenCalledWith(expect.objectContaining({ planId: undefined, amountUsd: undefined }));
  });
});
