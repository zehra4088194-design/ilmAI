import type { User } from '@supabase/supabase-js';

// Only pass users returned by Supabase Auth. Metadata and profiles are not evidence.
export function confirmedEmail(user: Pick<User, 'email' | 'email_confirmed_at' | 'is_anonymous'>) {
  if (user.is_anonymous || !user.email || !user.email_confirmed_at) return null;
  const at = Date.parse(user.email_confirmed_at);
  if (!Number.isFinite(at) || at > Date.now() + 5000) return null;
  return user.email.trim().toLowerCase() || null;
}
