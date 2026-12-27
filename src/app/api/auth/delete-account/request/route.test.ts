// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { matchesDeletionCode } from '@/lib/auth/deletion-code';
import { POST } from './route';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  quota: vi.fn(),
  profile: vi.fn(),
  createAdmin: vi.fn(),
  upsert: vi.fn(),
  remove: vi.fn(),
  removeUser: vi.fn(),
  removeDigest: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock('@/lib/rate-limit', () => ({ checkDailyLimit: mocks.quota }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser },
    from: () => ({ select: () => ({ eq: () => ({ single: mocks.profile }) }) }),
  }),
  createAdminClient: mocks.createAdmin,
}));

function fakeRequest() {
  return new NextRequest('https://example.test/api/auth/delete-account/request', { method: 'POST' });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('ACCOUNT_DELETION_OTP_SECRET', 'unit-test-only');
  vi.stubEnv('RESEND_API_KEY', 'unit-test-key');
  vi.stubEnv('EMAIL_FROM', 'ilm AI <mail@example.test>');
  mocks.getUser.mockResolvedValue({
    data: { user: { id: 'fake-user', email: 'student@example.test', email_confirmed_at: 'today' } },
    error: null,
  });
  mocks.quota.mockResolvedValue({ success: true });
  mocks.profile.mockResolvedValue({ data: { full_name: '<Fake student>' }, error: null });
  mocks.createAdmin.mockResolvedValue({
    auth: { admin: { deleteUser: mocks.deleteUser } },
    from: () => ({ upsert: mocks.upsert, delete: mocks.remove }),
  });
  mocks.upsert.mockResolvedValue({ error: null });
  mocks.remove.mockReturnValue({ eq: mocks.removeUser });
  mocks.removeUser.mockReturnValue({ eq: mocks.removeDigest });
  mocks.removeDigest.mockResolvedValue({ error: null });
  // No test ever reaches an external mail provider.
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('No test response configured')));
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('request account deletion', () => {
  it('requires an authenticated user with verified email', async () => {
    mocks.getUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    expect((await POST(fakeRequest())).status).toBe(401);
    mocks.getUser.mockResolvedValueOnce({
      data: { user: { id: 'fake-user', email: 'student@example.test', email_confirmed_at: null } }, error: null,
    });
    expect((await POST(fakeRequest())).status).toBe(400);
    expect(mocks.quota).not.toHaveBeenCalled();
    expect(mocks.createAdmin).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not spend quota, overwrite an active OTP, or attempt delivery without configured mail', async () => {
    vi.stubEnv('RESEND_API_KEY', '  ');
    const response = await POST(fakeRequest());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: 'error', error: expect.stringContaining('contact support') });
    expect(mocks.quota).not.toHaveBeenCalled();
    expect(mocks.createAdmin).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('still enforces request quota before writing or sending a code', async () => {
    mocks.quota.mockResolvedValueOnce({ success: false });
    expect((await POST(fakeRequest())).status).toBe(429);
    expect(mocks.createAdmin).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('requires actual provider acceptance before returning success; only the digest is stored', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({ id: 'fake-accepted-mail' }));
    const response = await POST(fakeRequest());
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'success' });
    const [row, options] = mocks.upsert.mock.calls[0];
    expect(row.user_id).toBe('fake-user');
    expect(row.otp).toMatch(/^v1:[a-f0-9]{64}$/);
    expect(Date.parse(row.expires_at) - Date.parse(row.created_at)).toBeGreaterThan(14 * 60_000);
    expect(options).toEqual({ onConflict: 'user_id' });
    const [url, init] = vi.mocked(fetch).mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const body = JSON.parse(String(init?.body));
    const code = body.text.match(/^\d{6}$/m)?.[0];
    expect(code).toMatch(/^\d{6}$/);
    expect(matchesDeletionCode('fake-user', code!, row.expires_at, row.otp)).toBe(true);
    expect(body.to).toEqual(['student@example.test']);
    expect(body.html).toContain('&lt;Fake student&gt;');
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });
  it('returns a service failure, logs sanitized status and cleans only the exact failed digest', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(Response.json(
      { name: 'validation_error', message: 'PRIVATE student@example.test unit-test-key secret OTP' }, { status: 403 }
    ));
    const response = await POST(fakeRequest());
    expect(response.status).toBe(503);
    const responseBody = await response.json();
    expect(responseBody.status).toBe('error');
    const [row] = mocks.upsert.mock.calls[0];
    expect(mocks.removeUser).toHaveBeenCalledWith('user_id', 'fake-user');
    expect(mocks.removeDigest).toHaveBeenCalledWith('otp', row.otp);
    expect(console.error).toHaveBeenCalledWith('Account deletion email unavailable:', {
      reason: 'provider_rejected', httpStatus: 403, providerCode: 'validation_error',
    });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toMatch(/PRIVATE|student@example.test|unit-test-key|secret OTP/);
    expect(JSON.stringify(responseBody)).not.toMatch(/PRIVATE|student@example.test|unit-test-key|secret OTP/);
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });
  it('does not report success when provider connection and request cleanup fail', async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error('PRIVATE network details'));
    mocks.removeDigest.mockRejectedValueOnce(new Error('PRIVATE database details'));
    const response = await POST(fakeRequest());
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ status: 'error' });
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain('PRIVATE');
    expect(mocks.deleteUser).not.toHaveBeenCalled();
  });
});
