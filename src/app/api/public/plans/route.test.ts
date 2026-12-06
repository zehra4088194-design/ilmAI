// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const listPublicPlans = vi.fn();
vi.mock('@/lib/wallet', () => ({ listPublicPlans: (...a: unknown[]) => listPublicPlans(...a) }));
vi.mock('@/lib/utils/siteUrl', () => ({ getSiteUrl: () => 'https://ilmai.study' }));

import { GET, OPTIONS } from './route';

const plan = { id: 'student-pro-monthly', name: 'Pro', tier: 'PRO', prices: [{ currency: 'USD', amount: 2.99, provider: 'paddle' }] };
const req = (origin?: string, url = 'https://ilmai.study/api/public/plans?audience=online') =>
  new NextRequest(url, { headers: origin ? { origin } : {} });

beforeEach(() => {
  listPublicPlans.mockReset();
  listPublicPlans.mockResolvedValue([plan, { ...plan, id: 'student-free', tier: 'FREE' }]);
  process.env.PUBLIC_PLANS_ALLOWED_ORIGINS = 'https://ilmai.online, https://www.ilmai.online/';
});

describe('GET /api/public/plans', () => {
  it('adds checkout links (none for FREE) and short s-maxage caching', async () => {
    const res = await GET(req());
    const json = await res.json();
    expect(json.plans[0].checkoutUrl).toBe('https://ilmai.study/checkout?plan=student-pro-monthly');
    expect(json.plans[1].checkoutUrl).toBeNull();
    expect(json.transactionFeeRate).toBe(0.05);
    expect(res.headers.get('cache-control')).toContain('s-maxage=60');
    expect(listPublicPlans).toHaveBeenCalledWith({ onlineOnly: true });
  });
  it('allows only the configured origins', async () => {
    expect((await GET(req('https://ilmai.online'))).headers.get('access-control-allow-origin')).toBe('https://ilmai.online');
    expect((await GET(req('https://www.ilmai.online'))).headers.get('access-control-allow-origin')).toBe('https://www.ilmai.online');
    expect((await GET(req('https://evil.example'))).headers.get('access-control-allow-origin')).toBeNull();
    expect((await GET(req())).headers.get('access-control-allow-origin')).toBeNull();
  });
  it('answers preflight only for allowed origins', () => {
    expect(OPTIONS(req('https://ilmai.online')).headers.get('access-control-allow-methods')).toContain('GET');
    expect(OPTIONS(req('https://evil.example')).headers.get('access-control-allow-origin')).toBeNull();
  });
  it('returns 503 without leaking details when the database fails', async () => {
    listPublicPlans.mockRejectedValue(new Error('secret db detail'));
    const res = await GET(req());
    expect(res.status).toBe(503);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
  });
  it('contains no secrets or provider ids in the payload', async () => {
    const text = JSON.stringify(await (await GET(req())).json());
    expect(text).not.toMatch(/provider_price_id|providerPriceId|service_role|secret/i);
  });
});
