import { describe, it, expect } from 'vitest';
import { checkoutSignature, validOnlineCheckoutProof, onlineCheckoutUrl } from './online-checkout-bridge';

const secret = 'a'.repeat(64);
const timestamp = '1798379200000';
const token = 'eyJhbGciOiJIUzI1NiJ9.payload.signature';
const planId = 'student-pro-monthly';
const signature = checkoutSignature(secret, timestamp, token, planId);
const proof = { secret, timestamp, token, planId, signature, now: Number(timestamp) };
describe('Online checkout proof', () => {
  it('accepts only the exact fresh signed user and plan', () => {
    expect(validOnlineCheckoutProof(proof)).toBe(true);
    expect(validOnlineCheckoutProof({...proof, token: 'a.b.c'})).toBe(false);
    expect(validOnlineCheckoutProof({...proof, planId: 'student-elite-monthly'})).toBe(false);
    expect(validOnlineCheckoutProof({...proof, planId: 'teacher-pro-monthly', signature: checkoutSignature(secret,timestamp,token,'teacher-pro-monthly')})).toBe(false);
  });
  it('rejects stale, future, unsigned, malformed or unconfigured requests', () => {
    expect(validOnlineCheckoutProof({...proof, now: Number(timestamp)+60001})).toBe(false);
    expect(validOnlineCheckoutProof({...proof, now: Number(timestamp)-60001})).toBe(false);
    expect(validOnlineCheckoutProof({...proof, signature: ''})).toBe(false);
    expect(validOnlineCheckoutProof({...proof, signature: 'z'.repeat(64)})).toBe(false);
    expect(validOnlineCheckoutProof({...proof, secret: ''})).toBe(false);
  });
  it('returns an exact fixed checkout origin without auth, return URLs or extra arguments', () => {
    const id = 'txn_0123456789abcdefghijkl';
    expect(onlineCheckoutUrl('https://ilmai.study/checkout?transaction_id='+id+'&success_url=https://evil.test')).toBe('https://ilmai.study/checkout?transaction_id='+id+'&source=online');
    expect(onlineCheckoutUrl('https://evil.test/checkout?transaction_id='+id)).toBeNull();
    expect(onlineCheckoutUrl('https://app.ilmai.study/checkout?transaction_id='+id)).toBeNull();
    expect(onlineCheckoutUrl('https://ilmai.study/checkout?transaction_id=invalid')).toBeNull();
  });
});
