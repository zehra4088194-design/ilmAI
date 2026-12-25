// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { parsePlayEvent } from './event';
const at = Date.now();
const e = {
  id: 'rc-event-1', type: 'INITIAL_PURCHASE', app_id: 'appefece4e96f', store: 'PLAY_STORE',
  environment: 'PRODUCTION', app_user_id: '11111111-1111-4111-8111-111111111111',
  original_app_user_id: '11111111-1111-4111-8111-111111111111', product_id: 'study_student_pro:monthly',
  transaction_id: 'GPA.0000-0000-0000-00000', original_transaction_id: 'GPA.0000-0000-0000-00000',
  event_timestamp_ms: at, purchased_at_ms: at - 1000, expiration_at_ms: at + 30 * 86400_000,
  currency: 'PKR', country_code: 'PK', price: 2.99, price_in_purchased_currency: 799.00,
  period_type: 'NORMAL', presented_offering_id: 'study_play', is_family_share: false,
};
const parse = (override = {}) => parsePlayEvent({ api_version: '1.0', event: { ...e, ...override } });
describe('Study RevenueCat webhook validation', () => {
  it('uses actual store currency and price, never USD conversion or subscriber attributes', () => {
    const result = parse({ subscriber_attributes: { email: { value: 'secret@example.test' } } });
    expect(result.kind).toBe('event');
    if (result.kind !== 'event') return;
    expect(result.event.amount).toBe(799);
    expect(result.event.currency).toBe('PKR');
    expect(result.event).not.toHaveProperty('subscriber_attributes');
  });
  it('never sends sandbox, test or other-app notifications to wallet', () => {
    expect(parse({ environment: 'SANDBOX' })).toEqual({ kind: 'ignored', reason: 'sandbox' });
    expect(parse({ type: 'TEST' })).toEqual({ kind: 'ignored', reason: 'test' });
    expect(parse({ app_id: 'app787476b764' })).toEqual({ kind: 'ignored', reason: 'unrelated' });
    expect(parse({ store: 'APP_STORE' })).toEqual({ kind: 'ignored', reason: 'unrelated' });
  });
  it('holds alias/transfer and unknown product instead of assigning ownership', () => {
    expect(parse({ type: 'TRANSFER' })).toMatchObject({ kind: 'review', reason: 'transfer' });
    expect(parse({ app_user_id: '$RCAnonymousID:12345' })).toMatchObject({ kind: 'review', reason: 'unrecognized_owner' });
    expect(parse({ original_app_user_id: '22222222-2222-4222-8222-222222222222' }))
      .toMatchObject({ kind: 'review', reason: 'unrecognized_owner' });
    expect(parse({ product_id: 'study_student_pro' })).toMatchObject({ kind: 'review', reason: 'unrecognized_product' });
  });
  it('rejects trial, missing/negative/fractional purchase amounts, bad time and wrong offering', () => {
    for (const patch of [
      { price_in_purchased_currency: null }, { price_in_purchased_currency: -799 }, { price_in_purchased_currency: 799.001 },
      { price_in_purchased_currency: 0 }, { period_type: 'TRIAL' }, { currency: null },
      { expiration_at_ms: at - 2000 }, { purchased_at_ms: at + 60 * 60 * 1000 }, { presented_offering_id: 'online_play' },
    ]) expect(() => parse(patch)).toThrow();
  });
  it('passes actual negative refund and normal cancellation without guessing refund totals', () => {
    expect(parse({ type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT', price_in_purchased_currency: -300 }))
      .toMatchObject({ kind: 'event', event: { amount: -300, cancelReason: 'CUSTOMER_SUPPORT' } });
    expect(parse({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE', price_in_purchased_currency: null }))
      .toMatchObject({ kind: 'event', event: { amount: null, cancelReason: 'UNSUBSCRIBE' } });
  });
});
