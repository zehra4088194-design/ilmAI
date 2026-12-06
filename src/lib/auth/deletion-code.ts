import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export function newDeletionCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

// A separate domain-specific secret is preferred. The service-role key is an existing
// server-only fallback so an installation does not silently disable deletion.
function secret() {
  const value = process.env.ACCOUNT_DELETION_OTP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_ROLE;
  if (!value) throw new Error('Account deletion secret is not configured');
  return value;
}
export function deletionCodeHash(userId: string, otp: string, expiresAt: string): string {
  // Use an epoch timestamp so the DB's timestamp serialization cannot break the hash.
  const expiry = Date.parse(expiresAt);
  if (!Number.isFinite(expiry) || !/^\d{6}$/.test(otp)) throw new Error('Invalid deletion code');
  return 'v1:' + createHmac('sha256', secret()).update(JSON.stringify(['account-deletion-v1', userId, otp, expiry])).digest('hex');
}
export function matchesDeletionCode(userId: string, otp: string, expiresAt: string, stored: string): boolean {
  if (!/^v1:[a-f0-9]{64}$/.test(stored) || !/^\d{6}$/.test(otp)) return false;
  const expected = deletionCodeHash(userId, otp, expiresAt);
  return timingSafeEqual(Buffer.from(expected), Buffer.from(stored));
}
