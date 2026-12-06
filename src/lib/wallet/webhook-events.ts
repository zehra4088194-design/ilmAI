import 'server-only';
import { walletDb } from './client';

export type WebhookGate = { proceed: true; rowId: string; claimAt: string } | { proceed: false; reason: 'already_processed' };

const CLAIM_TTL_MS = 5 * 60_000;

/** Return an error so the provider retries; acknowledging an in-flight event could lose it after a crash. */
export class WebhookEventInFlightError extends Error {
  constructor() {
    super('This webhook event is being processed. Retry delivery later.');
    this.name = 'WebhookEventInFlightError';
  }
}

/**
 * Event-level idempotency in front of ALL webhook side effects (wallet.webhook_events unique(provider, event_id)).
 * - first delivery: row inserted -> proceed
 * - replay of a processed/ignored event -> skip (Paddle gets 200)
 * - active 'received' event -> retryable error, not a second simultaneous worker
 * - failed or abandoned (5-minute lease) event -> conditional claim; only one retry wins
 * received_at records the current claim time. Payment/refund writes remain independently idempotent.
 */
export async function beginWebhookEvent(provider: string, eventId: string, eventType: string, payload: unknown): Promise<WebhookGate> {
  const db = walletDb();
  const ins = await db.from('webhook_events').insert({ provider, event_id: eventId, event_type: eventType, payload: payload ?? {} }).select('id, received_at').maybeSingle();
  if (!ins.error && ins.data) return { proceed: true, rowId: ins.data.id, claimAt: ins.data.received_at };
  if (ins.error && ins.error.code !== '23505') throw new Error(`Webhook event insert failed: ${ins.error.message}`);

  const { data: existing, error } = await db.from('webhook_events').select('id, status, received_at').eq('provider', provider).eq('event_id', eventId).maybeSingle();
  if (error || !existing) throw new Error(`Webhook event lookup failed: ${error?.message || 'missing row'}`);
  if (existing.status === 'processed' || existing.status === 'ignored') return { proceed: false, reason: 'already_processed' };
  const claimedAt = Date.parse(existing.received_at);
  if (!Number.isFinite(claimedAt)) throw new Error('Webhook event has an invalid claim timestamp');
  if (existing.status === 'received' && Date.now() - claimedAt < CLAIM_TTL_MS) throw new WebhookEventInFlightError();
  if (existing.status !== 'received' && existing.status !== 'failed') throw new Error('Webhook event has an invalid processing state');

  const claimAt = new Date().toISOString();
  const claimed = await db.from('webhook_events').update({ status: 'received', error: null, processed_at: null, received_at: claimAt })
    .eq('id', existing.id).eq('status', existing.status).eq('received_at', existing.received_at)
    .select('id, received_at').maybeSingle();
  if (claimed.error) throw new Error(`Webhook event claim failed: ${claimed.error.message}`);
  if (!claimed.data) throw new WebhookEventInFlightError();
  return { proceed: true, rowId: claimed.data.id, claimAt: claimed.data.received_at };
}

export async function finishWebhookEvent(rowId: string, outcome: { status: 'processed' | 'ignored' | 'failed'; error?: string }, claimAt?: string) {
  let query = walletDb().from('webhook_events').update({
    status: outcome.status, error: outcome.error ? outcome.error.slice(0, 1000) : null, processed_at: new Date().toISOString(),
  }).eq('id', rowId);
  if (claimAt) query = query.eq('status', 'received').eq('received_at', claimAt);
  const { data, error } = await query.select('id').maybeSingle();
  if (error) throw new Error(`Webhook event completion failed: ${error.message}`);
  if (!data) throw new Error('Webhook event claim was lost before completion');
}

export function paddleEventId(payload: any, eventType: string): string {
  if (payload && typeof payload.event_id === 'string' && payload.event_id) return payload.event_id;
  const dataId = payload?.data?.id ?? 'unknown';
  const at = payload?.occurred_at ?? payload?.data?.updated_at ?? '';
  return `${eventType}:${dataId}:${at}`;
}
