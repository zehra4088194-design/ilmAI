import { expect, it } from 'vitest';
import { confirmedEmail } from '@/lib/confirmed-email';

const user = { email: 'Student@Example.org', email_confirmed_at: '2024-10-10T10:00:00Z' };

it('requires a real confirmation timestamp for the current primary email', () => {
  expect(confirmedEmail(user)).toBe('student@example.org');
  expect(confirmedEmail({ ...user, is_anonymous: true })).toBeNull();
  expect(confirmedEmail({ ...user, email: '' })).toBeNull();
  const fake = { email: user.email, user_metadata: { email_verified: true }, confirmed_at: user.email_confirmed_at };
  expect(confirmedEmail(fake)).toBeNull();
  for (const at of ['invalid', '', '2999-01-01']) {
    expect(confirmedEmail({ ...user, email_confirmed_at: at })).toBeNull();
  }
});
