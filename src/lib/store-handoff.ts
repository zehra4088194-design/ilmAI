import 'server-only';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { User } from '@supabase/supabase-js';
import { z } from 'zod';
import { confirmedEmail } from './confirmed-email';

export const STORE_ORIGIN = 'https://ilmai.store';
const TTL = 120_000;
const schema = z.object({
  iss: z.literal('https://ilmai.study'),
  aud: z.literal(STORE_ORIGIN),
  sub: z.string().uuid(),
  email: z.string().email().max(254),
  email_verified: z.literal(true),
  jti: z.string().uuid(),
  iat: z.number().int(),
  exp: z.number().int(),
});
export type StoreHandoffPayload = z.infer<typeof schema>;

function secretKey() {
  const key = process.env.STORE_HANDOFF_SECRET;
  return key && key.trim() === key && key.length >= 32 ? key : null;
}

// The caller must retrieve the current user via server-side auth.getUser().
export function signStoreHandoffToken(user: User): string | null {
  const key = secretKey();
  const email = confirmedEmail(user);
  if (!key || !email || user.new_email || user.deleted_at) return null;
  const now = Date.now();
  const claims = schema.safeParse({
    iss: 'https://ilmai.study', aud: STORE_ORIGIN, sub: user.id, email,
    email_verified: true, jti: randomUUID(), iat: now, exp: now + TTL,
  });
  if (!claims.success) return null;
  const body = Buffer.from(JSON.stringify(claims.data)).toString('base64url');
  return body + '.' + createHmac('sha256', key).update(body).digest('hex');
}

// Diagnostics only. The Store consumes jti atomically before creating any session.
export function verifyStoreHandoffTokenLocally(token: string): StoreHandoffPayload | null {
  const key = secretKey();
  if (!key || token.length > 8192) return null;
  const parts = token.split('.');
  const [body, signature] = parts;
  if (parts.length !== 2 || !body || !signature || !/^[0-9a-f]{64}$/.test(signature)) return null;
  const expected = createHmac('sha256', key).update(body).digest();
  if (!timingSafeEqual(Buffer.from(signature, 'hex'), expected)) return null;
  try {
    const data = schema.parse(JSON.parse(Buffer.from(body, 'base64url').toString('utf8')));
    const now = Date.now();
    if (data.iat > now + 5000 || data.exp <= now || data.exp - data.iat !== TTL) return null;
    return data;
  } catch {
    return null;
  }
}
