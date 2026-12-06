import crypto from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';

const originalSecret = process.env.PADDLE_WEBHOOK_SECRET;

afterEach(() => {
  if (originalSecret === undefined) delete process.env.PADDLE_WEBHOOK_SECRET;
  else process.env.PADDLE_WEBHOOK_SECRET = originalSecret;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('Paddle wallet checkout prices', () => {
  const params = {
    userId: 'user-test', userEmail: 'student@example.test', tier: 'PRO' as const,
    billingCycle: 'monthly' as const, region: 'GLOBAL' as const, currency: 'USD' as const,
    planId: 'student-pro-monthly', successUrl: 'https://ilmai.study/subscription?success=true',
    cancelUrl: 'https://ilmai.study/subscription?canceled=true',
  };
  it('uses the configured wallet price plus the disclosed existing transaction fee', async () => {
    vi.stubEnv('PADDLE_API_KEY', 'local_sdbx_placeholder');
    vi.stubEnv('PADDLE_PRODUCT_ID_STUDENT_PRO', 'pro_test');
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { id: 'txn_test' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { paddleProvider } = await import('./paddle');
    await paddleProvider.createCheckout({ ...params, amountUsd: 4.99 });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.items[0].price.unit_price).toEqual({ amount: '524', currency_code: 'USD' });
    expect(body.custom_data.plan_id).toBe('student-pro-monthly');
  });
  it('does not silently replace a missing wallet amount with a legacy price', async () => {
    vi.stubEnv('PADDLE_PRODUCT_ID_STUDENT_PRO', 'pro_test');
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { paddleProvider } = await import('./paddle');
    await expect(paddleProvider.createCheckout(params)).rejects.toThrow('no valid checkout price');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Paddle webhook verification', () => {
  it('accepts a valid signature when Paddle sends multiple h1 values', async () => {
    const secret = 'paddle-test-secret';
    process.env.PADDLE_WEBHOOK_SECRET = secret;
    vi.resetModules();
    const { paddleProvider } = await import('./paddle');
    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify({ event_type: 'transaction.completed', data: { id: 'txn_test' } });
    const signature = crypto.createHmac('sha256', secret).update(`${timestamp}:${body}`).digest('hex');

    const result = await paddleProvider.verifyWebhook(body, `ts=${timestamp};h1=${'0'.repeat(64)};h1=${signature}`);

    expect(result.valid).toBe(true);
    expect(result.eventType).toBe('transaction.completed');
  });

  it('rejects signatures outside the replay window', async () => {
    const secret = 'paddle-test-secret';
    process.env.PADDLE_WEBHOOK_SECRET = secret;
    vi.resetModules();
    const { paddleProvider } = await import('./paddle');
    const timestamp = String(Math.floor(Date.now() / 1000) - 301);
    const body = JSON.stringify({ event_type: 'transaction.completed' });
    const signature = crypto.createHmac('sha256', secret).update(`${timestamp}:${body}`).digest('hex');

    expect((await paddleProvider.verifyWebhook(body, `ts=${timestamp};h1=${signature}`)).valid).toBe(false);
  });
});
