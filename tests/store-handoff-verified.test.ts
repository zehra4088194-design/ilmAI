// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/store-handoff/route';
import { verifyStoreHandoffTokenLocally as verify } from '@/lib/store-handoff';

const getUser = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/server', () => ({ createClient: () => ({ auth: { getUser } }) }));
const user = {
  id: 'acbf2b12-98a5-46f9-8668-19044c590d29',
  email: 'Student@example.org', email_confirmed_at: '2024-01-01T00:00:00Z',
  user_metadata: { email_verified: true, role: 'admin' },
};
const store = 'https://ilmai.store';
beforeEach(() => {
  vi.stubEnv('STORE_URL', store);
  vi.stubEnv('STORE_HANDOFF_SECRET', 'a'.repeat(64));
  getUser.mockResolvedValue({ data: { user }, error: null });
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

async function visit(next = '/') {
  const response = await GET(new NextRequest('https://ilmai.study/api/store-handoff?next=' + encodeURIComponent(next)));
  expect(response.headers.get('Cache-Control')).toContain('no-store');
  expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
  const url = new URL(response.headers.get('location')!);
  expect(url.origin).toBe(store);
  return url;
}

it('hands off directly with minimal claims, unique receipts and a two minute limit', async () => {
  vi.useFakeTimers();
  const next = '/products/book?ref=study';
  const a = await visit(next);
  expect(a.pathname).toBe('/auth/handoff');
  expect(a.searchParams.get('next')).toBe(next);
  const token = a.searchParams.get('token')!;
  const claims = verify(token)!;
  expect(claims).toEqual({
    iss: 'https://ilmai.study', aud: store, sub: user.id, email: 'student@example.org',
    email_verified: true, jti: expect.any(String), iat: Date.now(), exp: Date.now() + 120000,
  });
  expect(verify((await visit()).searchParams.get('token')!)!.jti).not.toBe(claims.jti);
  expect(verify('X' + token)).toBeNull();
  expect(verify(token + '.extra')).toBeNull();
  vi.advanceTimersByTime(120000);
  expect(verify(token)).toBeNull();
});
it('falls back to public browsing without credentials or a login redirect', async () => {
  for (const current of [null, { ...user, email_confirmed_at: null }, { ...user, is_anonymous: true },
    { ...user, new_email: 'other@example.org' }, { ...user, id: 'invalid' }]) {
    getUser.mockResolvedValueOnce({ data: { user: current } });
    expect((await visit('/books')).href).toBe(store + '/books');
  }
  getUser.mockResolvedValueOnce({ data: { user }, error: new Error() });
  expect((await visit()).href).toBe(store + '/');
  vi.stubEnv('STORE_HANDOFF_SECRET', '');
  expect((await visit()).href).toBe(store + '/');
  vi.stubEnv('STORE_HANDOFF_SECRET', 'x'.repeat(64));
  vi.stubEnv('STORE_URL', 'https://other.example');
  expect((await visit()).href).toBe(store + '/');
});
it.each(['/\\evil.com', '/%09/evil.com', '//evil.com', '/\n/evil.com', '/a/..//evil.com', '/auth/handoff?token=x'])('discards unsafe next %j', async next => {
  expect((await visit(next)).searchParams.has('next')).toBe(false);
});
