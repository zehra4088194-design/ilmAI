// RevenueCat Google Play webhook normalization. No browser-supplied payment assertions.
export const STUDY_PLAY_APP_ID = 'appefece4e96f';
export const STUDY_PLAY_OFFERING = 'study_play';
const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const studyProduct = /^study_(student|parent|teacher|university)_(pro|elite):(monthly|annual)$/;
export const ONLINE_PLAY_APP_ID = 'app787476b764';
export const ONLINE_PLAY_OFFERING = 'online_play';
const onlineProduct = /^online_student_(pro|elite):(monthly|annual)$/;
const allowedCurrencies = new Set(['PKR', 'USD', 'EUR', 'INR']);
const idPattern = /^[A-Za-z0-9._:\-]{1,200}$/;
const types = new Set(['INITIAL_PURCHASE', 'RENEWAL', 'CANCELLATION', 'UNCANCELLATION', 'BILLING_ISSUE', 'EXPIRATION', 'SUBSCRIPTION_PAUSED']);

export type StudyPlayEvent = {
  id: string; type: string; appId: string; store: string; environment: string;
  userId: string; originalUserId: string; productId: string; originalTransactionId: string;
  transactionId: string; eventAtMs: number; purchasedAtMs: number; expiresAtMs: number;
  country: string | null; currency: string | null; amount: number | null;
  cancelReason: string | null; periodType: string | null; offering: string | null;
};

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid event object');
  return value as Record<string, unknown>;
}
function required(value: unknown, pattern: RegExp): string {
  if (typeof value !== 'string' || !pattern.test(value)) throw new Error('Invalid event field');
  return value;
}
function optional(value: unknown, pattern: RegExp): string | null {
  return value == null ? null : required(value, pattern);
}
function timestamp(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1577836800000 || value > 4102444800000)
    throw new Error('Invalid timestamp');
  return value;
}
function money(value: unknown): number | null {
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value) > 1_000_000 ||
      Math.abs(value * 100 - Math.round(value * 100)) > 0.000001) throw new Error('Invalid monetary amount');
  return Math.round(value * 100) / 100;
}

export type ParsedPlayEvent =
  | { kind: 'ignored'; reason: 'test' | 'unrelated' | 'sandbox' | 'unsupported' }
  | { kind: 'review'; eventId: string; reason: 'transfer' | 'unrecognized_product' | 'unrecognized_owner' }
  | { kind: 'event'; event: StudyPlayEvent };

function normalizePlayEvent(body: unknown, appId: string, offering: string, productPattern: RegExp): ParsedPlayEvent {
  const envelope = object(body);
  if (envelope.api_version !== '1.0') throw new Error('Invalid API version');
  const e = object(envelope.event);
  const id = required(e.id, idPattern);
  const type = required(e.type, /^[A-Z_]{1,64}$/);
  if (type === 'TEST') return { kind: 'ignored', reason: 'test' };
  if (e.app_id !== appId || e.store !== 'PLAY_STORE') return { kind: 'ignored', reason: 'unrelated' };
  if (e.environment !== 'PRODUCTION') return { kind: 'ignored', reason: 'sandbox' };
  // Transfers must never assign allowance twice; configure Keep with original App User ID.
  if (type === 'TRANSFER') return { kind: 'review', eventId: id, reason: 'transfer' };
  if (!types.has(type)) return { kind: 'ignored', reason: 'unsupported' };
  if (typeof e.product_id !== 'string' || !productPattern.test(e.product_id))
    return { kind: 'review', eventId: id, reason: 'unrecognized_product' };
  // Only canonical UUID identities. No anonymous user, aliases, or transfer-to-other-user grants.
  if (typeof e.app_user_id !== 'string' || !uuidPattern.test(e.app_user_id) ||
      e.original_app_user_id !== e.app_user_id || e.is_family_share === true)
    return { kind: 'review', eventId: id, reason: 'unrecognized_owner' };
  const event: StudyPlayEvent = {
    id, type, appId, store: 'PLAY_STORE', environment: 'PRODUCTION',
    userId: e.app_user_id, originalUserId: e.app_user_id, productId: e.product_id,
    originalTransactionId: required(e.original_transaction_id, idPattern),
    transactionId: required(e.transaction_id, idPattern),
    eventAtMs: timestamp(e.event_timestamp_ms), purchasedAtMs: timestamp(e.purchased_at_ms),
    expiresAtMs: timestamp(e.expiration_at_ms),
    country: optional(e.country_code, /^[A-Z]{2}$/), currency: optional(e.currency, /^[A-Z]{3}$/),
    amount: money(e.price_in_purchased_currency),
    cancelReason: optional(e.cancel_reason, /^[A-Z_]{1,64}$/),
    periodType: optional(e.period_type, /^[A-Z_]{1,64}$/),
    offering: optional(e.presented_offering_id, idPattern),
  };
  if (event.eventAtMs > Date.now() + 5 * 60_000 || event.purchasedAtMs > Date.now() + 5 * 60_000)
    throw new Error('Future purchase');
  if (type === 'INITIAL_PURCHASE' || type === 'RENEWAL') {
    if (event.expiresAtMs <= event.purchasedAtMs || event.expiresAtMs - event.purchasedAtMs > 370 * 86400_000)
      throw new Error('Invalid billing period');
    // No promotional or trial credits. Purchased currency must be reported by the store.
    if (event.periodType !== 'NORMAL' || !event.country || (!event.currency || !allowedCurrencies.has(event.currency)) || event.amount === null || event.amount <= 0)
      throw new Error('Unsupported purchase amount or period');
    if (event.offering && event.offering !== offering) throw new Error('Wrong Play offering');
  }
  return { kind: 'event', event };
}

export function parsePlayEvent(body: unknown): ParsedPlayEvent { return normalizePlayEvent(body, STUDY_PLAY_APP_ID, STUDY_PLAY_OFFERING, studyProduct); }
export function parseOnlinePlayEvent(body: unknown): ParsedPlayEvent { return normalizePlayEvent(body, ONLINE_PLAY_APP_ID, ONLINE_PLAY_OFFERING, onlineProduct); }
