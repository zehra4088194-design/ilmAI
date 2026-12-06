// @vitest-environment node
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'whsec_test_secret';
const calls = {
  applyPaidPayment: vi.fn(),
  applyRefund: vi.fn(),
  beginWebhookEvent: vi.fn(),
  finishWebhookEvent: vi.fn(),
  findPaymentSubscriptionRef: vi.fn(),
  findLatestSubscriptionPayment: vi.fn(),
  hasOtherActiveSubscriptionPayment: vi.fn(),
  referral: vi.fn(),
  tableWrites: [] as Array<{ table: string; op: string; payload: unknown }>,
  filters: [] as Array<{ table: string; op: string; args: unknown[] }>,
  subscriptionRow: null as { current_period_start: string; current_period_end: string } | null,
};

vi.mock('@/lib/wallet', async () => {
  const actual = await vi.importActual<typeof import('@/lib/wallet/math')>('@/lib/wallet/math');
  const payments = await vi
    .importActual<typeof import('@/lib/wallet/payments')>('@/lib/wallet/payments')
    .catch(() => null);
  return {
    minorUnitsToAmount: actual.minorUnitsToAmount,
    resolvePlanIdFromCustomData: (cd: Record<string, any>, cycle: string) =>
      payments ? payments.resolvePlanIdFromCustomData(cd, cycle as any) : (cd.plan_id ?? null),
    paddleEventId: (p: any, t: string) => p?.event_id ?? `${t}:${p?.data?.id}`,
    applyPaidPayment: (...a: unknown[]) => calls.applyPaidPayment(...a),
    applyRefund: (...a: unknown[]) => calls.applyRefund(...a),
    beginWebhookEvent: (...a: unknown[]) => calls.beginWebhookEvent(...a),
    finishWebhookEvent: (...a: unknown[]) => calls.finishWebhookEvent(...a),
    findPaymentSubscriptionRef: (...a: unknown[]) => calls.findPaymentSubscriptionRef(...a),
    findLatestSubscriptionPayment: (...a: unknown[]) => calls.findLatestSubscriptionPayment(...a),
    hasOtherActiveSubscriptionPayment: (...a: unknown[]) => calls.hasOtherActiveSubscriptionPayment(...a),
  };
});
vi.mock('@/lib/wallet/client', () => ({ walletDb: vi.fn(), publicDb: vi.fn(), walletRpc: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/referral/convert', () => ({ processReferralConversion: (...a: unknown[]) => calls.referral(...a) }));
vi.mock('@/lib/payments/subscription-access', () => ({
  selectEffectiveSubscription: () => ({ tier: 'PRO', expiresAt: '2030-01-01T00:00:00Z' }),
}));
vi.mock('@/lib/school-erp/subscription-cascade', () => ({ syncOrganizationSchoolGrants: vi.fn() }));
vi.mock('@/lib/college-erp/subscription-cascade', () => ({ syncOrganizationCollegeGrants: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createAdminClient: async () => ({
    from: (table: string) => {
      const chain: any = new Proxy(function () {}, {
        get: (_t, prop: string) => {
          if (prop === 'then') return (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
          if (prop === 'maybeSingle' || prop === 'single')
            return async () => ({ data: table === 'subscriptions' ? calls.subscriptionRow : null, error: null });
          return (...args: unknown[]) => {
            if (['upsert', 'update', 'insert'].includes(prop))
              calls.tableWrites.push({ table, op: prop, payload: args[0] });
            if (['eq', 'lte'].includes(prop)) calls.filters.push({ table, op: prop, args });
            return chain;
          };
        },
        apply: () => chain,
      });
      return chain;
    },
  }),
}));

function signed(body: object, opts: { secret?: string; ageSeconds?: number } = {}) {
  const raw = JSON.stringify(body);
  const ts = String(Math.floor(Date.now() / 1000) - (opts.ageSeconds ?? 0));
  const h1 = crypto
    .createHmac('sha256', opts.secret ?? SECRET)
    .update(`${ts}:${raw}`)
    .digest('hex');
  return new NextRequest('https://ilmai.study/api/payments/paddle/webhook', {
    method: 'POST',
    body: raw,
    headers: { 'paddle-signature': `ts=${ts};h1=${h1}` },
  });
}

const transaction = (over: Record<string, unknown> = {}) => ({
  event_id: 'evt_paid_1',
  event_type: 'transaction.completed',
  occurred_at: '2026-12-06T10:00:00Z',
  data: {
    id: 'txn_1',
    status: 'completed',
    customer_id: 'ctm_1',
    subscription_id: 'sub_1',
    currency_code: 'USD',
    billed_at: '2026-12-06T10:00:00Z',
    details: { totals: { grand_total: '299' } },
    items: [{ price: { billing_cycle: { interval: 'month' } } }],
    custom_data: {
      user_id: 'user-1',
      tier: 'PRO',
      billing_cycle: 'monthly',
      plan_family: 'student',
      plan_id: 'student-pro-monthly',
    },
    ...over,
  },
});
const refund = (over: Record<string, unknown> = {}) => ({
  event_id: 'evt_refund_1',
  event_type: 'adjustment.updated',
  occurred_at: '2026-12-07T10:00:00Z',
  data: {
    id: 'adj_1',
    action: 'refund',
    status: 'approved',
    transaction_id: 'txn_1',
    totals: { total: '299' },
    ...over,
  },
});

let POST: (req: NextRequest) => Promise<Response>;

beforeEach(async () => {
  process.env.PADDLE_WEBHOOK_SECRET = SECRET;
  delete process.env.WALLET_BILLING_ENABLED;
  Object.values(calls).forEach((c) => typeof c === 'function' && (c as any).mockReset?.());
  calls.tableWrites.length = 0;
  calls.filters.length = 0;
  calls.subscriptionRow = null;
  calls.beginWebhookEvent.mockResolvedValue({ proceed: true, rowId: 'row-1', claimAt: '2026-12-06T10:00:00Z' });
  calls.applyPaidPayment.mockResolvedValue({ status: 'paid', duplicate: false });
  calls.applyRefund.mockResolvedValue({ status: 'refunded', duplicate: false, fullRefund: true });
  calls.findLatestSubscriptionPayment.mockResolvedValue(null);
  calls.hasOtherActiveSubscriptionPayment.mockResolvedValue(false);
  calls.findPaymentSubscriptionRef.mockResolvedValue({
    userId: 'user-1',
    subscriptionRef: 'sub_1',
    planId: 'student-pro-monthly',
    periodEnd: '2027-01-06T10:00:00Z',
  });
  vi.resetModules();
  ({ POST } = await import('./route'));
});
afterEach(() => {
  delete process.env.PADDLE_WEBHOOK_SECRET;
  delete process.env.WALLET_BILLING_ENABLED;
});

describe('Paddle webhook -> wallet (signed fixtures)', () => {
  it('valid paid transaction: grants plan credits once and marks the event processed', async () => {
    const res = await POST(signed(transaction()));
    expect(res.status).toBe(200);
    expect(calls.beginWebhookEvent).toHaveBeenCalledWith(
      'paddle',
      'evt_paid_1',
      'transaction.completed',
      expect.anything()
    );
    expect(calls.applyPaidPayment).toHaveBeenCalledTimes(1);
    expect(calls.applyPaidPayment.mock.calls[0][0]).toMatchObject({
      provider: 'paddle',
      providerPaymentId: 'txn_1',
      userId: 'user-1',
      planId: 'student-pro-monthly',
      amount: 2.99,
      currency: 'USD',
      subscriptionRef: 'sub_1',
    });
    expect(calls.finishWebhookEvent).toHaveBeenCalledWith('row-1', { status: 'processed' }, '2026-12-06T10:00:00Z');
    expect(calls.referral).toHaveBeenCalledTimes(1);
  });

  it('bad signature: 400 and nothing happens', async () => {
    const res = await POST(signed(transaction(), { secret: 'wrong' }));
    expect(res.status).toBe(400);
    expect(calls.beginWebhookEvent).not.toHaveBeenCalled();
    expect(calls.applyPaidPayment).not.toHaveBeenCalled();
  });

  it('stale timestamp (replay outside the window): 400', async () => {
    expect((await POST(signed(transaction(), { ageSeconds: 3600 }))).status).toBe(400);
    expect(calls.applyPaidPayment).not.toHaveBeenCalled();
  });

  it('duplicate delivery of a processed event: 200, no second grant, no second referral', async () => {
    calls.beginWebhookEvent.mockResolvedValue({ proceed: false, reason: 'already_processed' });
    const res = await POST(signed(transaction()));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ duplicate: true });
    expect(calls.applyPaidPayment).not.toHaveBeenCalled();
    expect(calls.referral).not.toHaveBeenCalled();
  });

  it('wallet failure: event is marked failed and the route errors so Paddle retries', async () => {
    calls.applyPaidPayment.mockRejectedValue(new Error('db down'));
    await expect(POST(signed(transaction()))).rejects.toThrow('db down');
    expect(calls.finishWebhookEvent).toHaveBeenCalledWith(
      'row-1',
      { status: 'failed', error: 'db down' },
      '2026-12-06T10:00:00Z'
    );
  });

  it('full refund: reverses credits and ends the paid access', async () => {
    const res = await POST(signed(refund()));
    expect(res.status).toBe(200);
    expect(calls.applyRefund).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'paddle', providerPaymentId: 'txn_1', refundId: 'adj_1', refundAmount: 2.99 })
    );
    expect(
      calls.tableWrites.some(
        (w) => w.table === 'subscriptions' && w.op === 'update' && (w.payload as any).status === 'canceled'
      )
    ).toBe(true);
    expect(calls.filters).toContainEqual({
      table: 'subscriptions',
      op: 'lte',
      args: ['current_period_end', '2027-01-06T10:00:00Z'],
    });
  });

  it('partial refund: credits reversed but access is not cancelled', async () => {
    calls.applyRefund.mockResolvedValue({ status: 'partially_refunded', duplicate: false, fullRefund: false });
    await POST(signed(refund({ totals: { total: '100' } })));
    expect(
      calls.tableWrites.some((w) => w.table === 'subscriptions' && (w.payload as any)?.status === 'canceled')
    ).toBe(false);
  });

  it('out-of-order: refund before the payment was recorded -> error (Paddle retries later), event marked failed', async () => {
    calls.applyRefund.mockResolvedValue({ status: 'unknown_payment' });
    await expect(POST(signed(refund()))).rejects.toThrow(/before payment/);
    expect(calls.finishWebhookEvent).toHaveBeenCalledWith(
      'row-1',
      expect.objectContaining({ status: 'failed' }),
      '2026-12-06T10:00:00Z'
    );
  });

  it('ignores refunds that are not approved and adjustments that are not refunds', async () => {
    await POST(signed(refund({ status: 'pending_approval' })));
    await POST(signed(refund({ action: 'credit' })));
    expect(calls.applyRefund).not.toHaveBeenCalled();
  });

  it('WALLET_BILLING_ENABLED=false (rollback switch): legacy behaviour, no gate, no wallet calls', async () => {
    process.env.WALLET_BILLING_ENABLED = 'false';
    const res = await POST(signed(transaction()));
    expect(res.status).toBe(200);
    expect(calls.beginWebhookEvent).not.toHaveBeenCalled();
    expect(calls.applyPaidPayment).not.toHaveBeenCalled();
  });

  it('institution (organization) payments never touch the wallet', async () => {
    await POST(
      signed(
        transaction({ custom_data: { organization_id: 'org-1', institution_type: 'school', billing_cycle: 'annual' } })
      )
    );
    expect(calls.applyPaidPayment).not.toHaveBeenCalled();
  });

  it('renewal uses Paddle billing_period and resolves a missing plan_id from inherited custom_data', async () => {
    await POST(
      signed(
        transaction({
          origin: 'subscription_recurring',
          billing_period: { starts_at: '2027-01-31T10:00:00Z', ends_at: '2027-02-28T10:00:00Z' },
          custom_data: { user_id: 'user-1', tier: 'PRO', billing_cycle: 'monthly', plan_family: 'teacher' },
        })
      )
    );
    expect(calls.applyPaidPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        planId: 'teacher-pro-monthly',
        periodStart: '2027-01-31T10:00:00Z',
        periodEnd: '2027-02-28T10:00:00Z',
      })
    );
  });

  it('retries access reconciliation when credit reversal was already committed', async () => {
    calls.applyRefund.mockResolvedValue({ status: 'refunded', duplicate: true });
    await POST(signed(refund()));
    expect(calls.findPaymentSubscriptionRef).toHaveBeenCalledWith('paddle', 'txn_1');
    expect(
      calls.tableWrites.some((w) => w.table === 'subscriptions' && (w.payload as any)?.status === 'canceled')
    ).toBe(true);
  });

  it.each([undefined, null, { total: 'invalid' }, { total: '-299' }])(
    'rejects malformed refund totals %j without reversing credits',
    async (totals) => {
      await expect(POST(signed(refund({ totals })))).rejects.toThrow(/valid total/);
      expect(calls.applyRefund).not.toHaveBeenCalled();
      expect(calls.finishWebhookEvent).toHaveBeenCalledWith(
        'row-1',
        expect.objectContaining({ status: 'failed' }),
        '2026-12-06T10:00:00Z'
      );
    }
  );

  it('approved chargeback.created reverses the disputed amount', async () => {
    await POST(signed({ ...refund({ action: 'chargeback' }), event_type: 'adjustment.created' }));
    expect(calls.applyRefund).toHaveBeenCalledWith(
      expect.objectContaining({ refundAmount: 2.99, reason: 'chargeback' })
    );
  });

  it('does not grant credits when a completed transaction lacks a valid amount', async () => {
    await expect(POST(signed(transaction({ details: null })))).rejects.toThrow(/valid total/);
    expect(calls.applyPaidPayment).not.toHaveBeenCalled();
  });

  it('does not restore access when a delayed paid event belongs to an already-refunded payment', async () => {
    calls.applyPaidPayment.mockResolvedValue({ status: 'refunded', duplicate: true });
    await POST(signed(transaction()));
    expect(calls.tableWrites).toHaveLength(0);
    expect(calls.referral).not.toHaveBeenCalled();
  });

  it('does not replace a newer paid subscription period with a delayed older renewal', async () => {
    calls.subscriptionRow = {
      current_period_start: '2027-01-06T10:00:00Z',
      current_period_end: '2027-02-06T10:00:00Z',
    };
    await POST(signed(transaction()));
    expect(calls.applyPaidPayment).toHaveBeenCalledTimes(1);
    expect(calls.tableWrites.some((w) => w.table === 'subscriptions' && w.op === 'upsert')).toBe(false);
  });
  it('does not activate access for a stale or expired payment allowance', async () => {
    calls.applyPaidPayment.mockResolvedValue({ status: 'paid', duplicate: false, allowanceActive: false });
    await POST(signed(transaction()));
    expect(calls.tableWrites).toHaveLength(0);
    expect(calls.referral).not.toHaveBeenCalled();
  });

  it('clamps the initial monthly fallback period to the next month end', async () => {
    await POST(signed(transaction({ billed_at: '2027-01-31T10:00:00Z', billing_period: null })));
    expect(calls.applyPaidPayment).toHaveBeenCalledWith(
      expect.objectContaining({ periodStart: '2027-01-31T10:00:00Z', periodEnd: '2027-02-28T10:00:00.000Z' })
    );
  });

  it('allows an authoritative subscription event to correct the end of the same period', async () => {
    calls.subscriptionRow = {
      current_period_start: '2027-01-31T10:00:00Z',
      current_period_end: '2027-03-03T10:00:00Z',
    };
    await POST(
      signed({
        event_id: 'evt_subscription_corrected',
        event_type: 'subscription.updated',
        data: {
          id: 'sub_1',
          status: 'active',
          custom_data: { user_id: 'user-1', tier: 'PRO' },
          current_billing_period: { starts_at: '2027-01-31T10:00:00Z', ends_at: '2027-02-28T10:00:00Z' },
          items: [{ price: { billing_cycle: { interval: 'month' } } }],
        },
      })
    );
    expect(calls.tableWrites).toContainEqual(
      expect.objectContaining({
        table: 'subscriptions',
        op: 'upsert',
        payload: expect.objectContaining({ current_period_end: '2027-02-28T10:00:00Z' }),
      })
    );
  });
  it('ignores a stale subscription activation for an already-refunded period', async () => {
    calls.findLatestSubscriptionPayment.mockResolvedValue({ status: 'refunded', periodEnd: '2027-01-06T10:00:00Z' });
    await POST(
      signed({
        event_id: 'evt_refunded_activation',
        event_type: 'subscription.updated',
        data: {
          id: 'sub_1',
          status: 'active',
          custom_data: { user_id: 'user-1', tier: 'PRO' },
          current_billing_period: { starts_at: '2026-12-06T10:00:00Z', ends_at: '2027-01-06T10:00:00Z' },
        },
      })
    );
    expect(calls.tableWrites).toHaveLength(0);
  });
  it('does not cancel a newer active allowance on the same subscription and identical dates', async () => {
    calls.hasOtherActiveSubscriptionPayment.mockResolvedValue(true);
    calls.findLatestSubscriptionPayment.mockResolvedValue({
      providerPaymentId: 'txn_new',
      planBucketId: 'bucket_new',
      status: 'paid',
      periodEnd: '2027-01-06T10:00:00Z',
    });
    await POST(signed(refund()));
    expect(calls.hasOtherActiveSubscriptionPayment).toHaveBeenCalledWith('paddle', 'sub_1', 'txn_1');
    expect(
      calls.tableWrites.some((w) => w.table === 'subscriptions' && (w.payload as any)?.status === 'canceled')
    ).toBe(false);
  });

  it('does not let a replaced non-active bucket protect the refunded current purchase', async () => {
    calls.hasOtherActiveSubscriptionPayment.mockResolvedValue(false);
    calls.findLatestSubscriptionPayment.mockResolvedValue({
      providerPaymentId: 'txn_old_ingested_later',
      planBucketId: 'bucket_expired',
      status: 'paid',
      periodEnd: '2027-01-06T10:00:00Z',
    });
    await POST(signed(refund()));
    expect(
      calls.tableWrites.some((w) => w.table === 'subscriptions' && (w.payload as any)?.status === 'canceled')
    ).toBe(true);
  });

  it('protects a newer zero-credit paid plan using its unexpired payment identity', async () => {
    calls.findLatestSubscriptionPayment.mockResolvedValue({
      providerPaymentId: 'txn_zero',
      planBucketId: null,
      status: 'paid',
      periodEnd: '2027-01-06T10:00:00Z',
    });
    await POST(signed(refund()));
    expect(
      calls.tableWrites.some((w) => w.table === 'subscriptions' && (w.payload as any)?.status === 'canceled')
    ).toBe(false);
  });
});
