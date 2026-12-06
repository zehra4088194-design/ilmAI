// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ result: vi.fn(), filters: [] as unknown[][] }));
vi.mock('./client', () => ({ walletDb: () => ({ from: () => {
  const chain: any = new Proxy({}, { get: (_target, key: string) => {
    if (key === 'maybeSingle') return mocks.result;
    return (...args: unknown[]) => { mocks.filters.push([key, ...args]); return chain; };
  } });
  return chain;
} }), publicDb: vi.fn(), walletRpc: vi.fn() }));
import { findLatestSubscriptionPayment } from './payments';
beforeEach(() => { mocks.result.mockReset(); mocks.filters.length = 0; });
describe('effective subscription payment identity', () => {
  it('keeps a refunded current bucket authoritative over a later-ingested expired paid bucket', async () => {
    mocks.result.mockResolvedValueOnce({ data: { provider_payment_id: 'current-refunded', plan_bucket_id: 'active-bucket', status: 'refunded', period_end: '2030-01-01T00:00:00Z' }, error: null });
    mocks.result.mockResolvedValueOnce({ data: { provider_payment_id: 'old-ingested-later', plan_bucket_id: 'expired-bucket', status: 'paid', period_end: '2030-01-01T00:00:00Z' }, error: null });
    expect(await findLatestSubscriptionPayment('paddle', 'sub_1')).toMatchObject({ providerPaymentId: 'current-refunded', status: 'refunded' });
    expect(mocks.result).toHaveBeenCalledTimes(1);
    expect(mocks.filters).toContainEqual(['eq', 'plan_credit_buckets.status', 'active']);
  });
  it('falls back to the latest history for a zero-credit paid plan with no bucket', async () => {
    mocks.result.mockResolvedValueOnce({ data: null, error: null });
    mocks.result.mockResolvedValueOnce({ data: { provider_payment_id: 'zero-credit', plan_bucket_id: null, status: 'paid', period_end: '2030-01-01T00:00:00Z' }, error: null });
    expect(await findLatestSubscriptionPayment('paddle', 'sub_1')).toMatchObject({ providerPaymentId: 'zero-credit', planBucketId: null, status: 'paid' });
    expect(mocks.result).toHaveBeenCalledTimes(2);
  });
  it('fails closed on an active allowance lookup error rather than using stale history', async () => {
    mocks.result.mockResolvedValueOnce({ data: null, error: { message: 'lookup unavailable' } });
    await expect(findLatestSubscriptionPayment('paddle', 'sub_1')).rejects.toThrow('Current subscription payment lookup failed');
    expect(mocks.result).toHaveBeenCalledTimes(1);
  });
});
