import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Row = { id: string; provider: string; event_id: string; event_type: string; status: string; received_at: string; [key: string]: unknown };
const memory = vi.hoisted(() => ({ rows: [] as Row[], failInsert: false, failUpdate: false }));
vi.mock('./client', () => ({ walletDb: () => ({ from: () => {
  let action = 'select';
  let values: Record<string, unknown> = {};
  const filters: Array<[string, unknown]> = [];
  const query = {
    select: () => query,
    eq: (key: string, value: unknown) => { filters.push([key, value]); return query; },
    insert: (value: Record<string, unknown>) => { action = 'insert'; values = value; return query; },
    update: (value: Record<string, unknown>) => { action = 'update'; values = value; return query; },
    maybeSingle: async () => {
      if (action === 'insert') {
        if (memory.failInsert) return { data: null, error: { code: '08006', message: 'offline' } };
        if (memory.rows.some((row) => row.provider === values.provider && row.event_id === values.event_id)) {
          return { data: null, error: { code: '23505', message: 'duplicate' } };
        }
        const row = { ...values, id: `event-${memory.rows.length + 1}`, status: 'received', received_at: new Date().toISOString() } as Row;
        memory.rows.push(row); return { data: { ...row }, error: null };
      }
      const row = memory.rows.find((candidate) => filters.every(([key, value]) => candidate[key] === value));
      if (action === 'update') {
        if (memory.failUpdate) return { data: null, error: { message: 'write failed' } };
        if (row) Object.assign(row, values);
      }
      return { data: row ? { ...row } : null, error: null };
    },
  };
  return query;
} }) }));

import { beginWebhookEvent, finishWebhookEvent, paddleEventId, WebhookEventInFlightError } from './webhook-events';

describe('webhook delivery claims', () => {
  beforeEach(() => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-06T12:00:00Z'));
    memory.rows = []; memory.failInsert = false; memory.failUpdate = false;
  });
  afterEach(() => vi.useRealTimers());

  it('allows only one worker for two simultaneous initial deliveries', async () => {
    const results = await Promise.allSettled([
      beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {}),
      beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {}),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    const failure = results.find((result) => result.status === 'rejected') as PromiseRejectedResult;
    expect(failure.reason).toBeInstanceOf(WebhookEventInFlightError);
  });

  it('acknowledges completed and ignored events without processing again', async () => {
    const gate = await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {});
    if (!gate.proceed) throw new Error('Expected claim');
    await finishWebhookEvent(gate.rowId, { status: 'processed' }, gate.claimAt);
    expect(await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {})).toEqual({ proceed: false, reason: 'already_processed' });
    memory.rows[0].status = 'ignored';
    expect((await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {})).proceed).toBe(false);
  });

  it('allows one concurrent retry of a failed attempt', async () => {
    const gate = await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {});
    if (!gate.proceed) throw new Error('Expected claim');
    await finishWebhookEvent(gate.rowId, { status: 'failed', error: 'provider failed' }, gate.claimAt);
    vi.setSystemTime(new Date('2026-12-06T12:00:01Z'));
    const results = await Promise.allSettled([
      beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {}),
      beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {}),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(memory.rows[0].status).toBe('received');
    expect(memory.rows[0].error).toBeNull();
  });

  it('reclaims a crashed worker after the lease and rejects its late completion', async () => {
    const old = await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {});
    if (!old.proceed) throw new Error('Expected claim');
    vi.setSystemTime(new Date('2026-12-06T12:06:00Z'));
    const replacement = await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {});
    expect(replacement.proceed).toBe(true);
    await expect(finishWebhookEvent(old.rowId, { status: 'processed' }, old.claimAt)).rejects.toThrow('claim was lost');
    expect(memory.rows[0].status).toBe('received');
  });

  it('surfaces database errors instead of acknowledging lost processing', async () => {
    memory.failInsert = true;
    await expect(beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {})).rejects.toThrow('offline');
    memory.failInsert = false;
    const gate = await beginWebhookEvent('paddle', 'event-1', 'transaction.completed', {});
    if (!gate.proceed) throw new Error('Expected claim');
    memory.failUpdate = true;
    await expect(finishWebhookEvent(gate.rowId, { status: 'processed' }, gate.claimAt)).rejects.toThrow('write failed');
    expect(memory.rows[0].status).toBe('received');
  });

  it('keeps explicit Paddle event IDs and deterministic legacy fallback identity', () => {
    expect(paddleEventId({ event_id: 'evt_1' }, 'transaction.completed')).toBe('evt_1');
    expect(paddleEventId({ data: { id: 'txn_1' }, occurred_at: '2026-12-06' }, 'transaction.completed'))
      .toBe('transaction.completed:txn_1:2026-12-06');
  });
});
