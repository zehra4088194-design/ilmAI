import { parseOnlinePlayEvent } from '@/lib/payments/revenuecat/event';
import { applyOnlinePlayEvent, recordOnlinePlayReview, validWebhookAuthorization, webhookConfigured, onlinePlayBillingEnabled } from '@/lib/payments/revenuecat/online-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!webhookConfigured()) return reply({ error: 'Webhook unavailable' }, 503);
  if (!validWebhookAuthorization(request.headers.get('authorization'))) return reply({ error: 'Unauthorized' }, 401);
  const size = request.headers.get('content-length');
  if (size && (!/^\d+$/.test(size) || Number(size) > 64 * 1024)) return reply({ error: 'Request too large' }, 413);
  let parsed;
  try {
    // Limit streamed bodies as well as content-length, before parsing JSON.
    const reader = request.body?.getReader();
    if (!reader) return reply({ error: 'Invalid body' }, 400);
    const decoder = new TextDecoder();
    let body = '';
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 64 * 1024) { await reader.cancel(); return reply({ error: 'Request too large' }, 413); }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    parsed = parseOnlinePlayEvent(JSON.parse(body));
  } catch {
    return reply({ error: 'Invalid webhook payload' }, 400);
  }
  if (parsed.kind === 'ignored') return reply({ received: true, ignored: true });
  if (!onlinePlayBillingEnabled()) return reply({ error: 'Online Play billing is disabled' }, 503);
  try {
    if (parsed.kind === 'review') {
      await recordOnlinePlayReview(parsed.eventId, parsed.reason);
      return reply({ error: 'Requires billing review' }, 422);
    }
    const result = await applyOnlinePlayEvent(parsed.event);
    if (result.status === 'held') return reply({ error: 'Requires billing review' }, 422);
    return reply({ received: true, duplicate: result.duplicate || false });
  } catch {
    // Never log authorization headers, receipt payloads, personal details or service keys.
    return reply({ error: 'Webhook processing unavailable' }, 503);
  }
}
