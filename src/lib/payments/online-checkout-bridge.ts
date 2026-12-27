import { createHmac, timingSafeEqual } from 'node:crypto';

export const ONLINE_CHECKOUT_PLAN = /^student-(pro|elite)-(monthly|annual)$/;
export const ONLINE_CHECKOUT_SECRET = /^[a-fA-F0-9]{64}$/;
export const ONLINE_CHECKOUT_WINDOW_MS = 60_000;
export function checkoutSignature(secret: string, timestamp: string, token: string, planId: string) {
  return createHmac('sha256', Buffer.from(secret, 'hex'))
    .update(`online-checkout-v1\n${timestamp}\n${token}\n${planId}`).digest('hex');
}

export function validOnlineCheckoutProof(input: { secret: string; timestamp: string; token: string; planId: string; signature: string; now?: number }) {
  const { secret, timestamp, token, planId, signature, now = Date.now() } = input;
  if (!ONLINE_CHECKOUT_SECRET.test(secret) || !ONLINE_CHECKOUT_PLAN.test(planId) ||
      !/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > ONLINE_CHECKOUT_WINDOW_MS ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token) || token.length > 16384 ||
      !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = checkoutSignature(secret, timestamp, token, planId);
  return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
}

export function onlineCheckoutUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    const id = url.searchParams.get('transaction_id');
    if (url.origin !== 'https://ilmai.study' || url.pathname !== '/checkout' ||
        url.username || url.password || !id || !/^txn_[a-zA-Z0-9]{16,64}$/.test(id)) return null;
    const safe = new URL('https://ilmai.study/checkout');
    safe.searchParams.set('transaction_id', id);
    safe.searchParams.set('source', 'online');
    return safe.toString();
  } catch { return null; }
}
