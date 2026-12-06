// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ exchange: vi.fn(), profile: vi.fn(), sessionInsert: vi.fn(), sessionUpdate: vi.fn(), adminInsert: vi.fn(), adminUpdate: vi.fn(), adminEq: vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchange }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }), insert: mocks.sessionInsert, update: mocks.sessionUpdate }) }),
  createAdminClient: async () => ({ from: () => ({ insert: mocks.adminInsert, update: mocks.adminUpdate }) }),
}));
vi.mock('@/lib/utils/siteUrl', () => ({ getRequestSiteUrl: () => 'https://ilmai.study' }));
vi.mock('@/lib/utils/checkProfileComplete', () => ({ needsProfileCompletion: () => false }));
vi.mock('@/lib/auth/resolveMembershipRedirect', () => ({ resolveMembershipRedirect: async () => null }));
vi.mock('@/lib/auth/enforceSessionLimit', () => ({ decodeSessionIdFromJwt: () => null, enforceSessionLimit: async () => {} }));
vi.mock('@/lib/school-erp/join-request-signup', () => ({ createInstitutionalJoinRequestFromSignup: vi.fn() }));
vi.mock('@/lib/kids/eligibility', () => ({ isYoungLearnerByAge: () => false }));
import { GET } from './route';
const user = { id: 'u1', email: 'student@example.test', user_metadata: { role: 'student' }, email_confirmed_at: null };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.exchange.mockResolvedValue({ data: { user, session: null }, error: null });
  mocks.profile.mockResolvedValue({ data: null, error: null });
  mocks.adminInsert.mockResolvedValue({ error: null });
  mocks.adminEq.mockResolvedValue({ error: null });
  mocks.adminUpdate.mockReturnValue({ eq: mocks.adminEq });
});
describe('OAuth callback profile writes after column privilege lockdown', () => {
  it('creates a missing profile with trusted server defaults using the admin writer', async () => {
    const res = await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.status).toBe(307);
    expect(mocks.adminInsert).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1', role: 'student', subscription_tier: 'FREE', xp: 0 }));
    expect(mocks.sessionInsert).not.toHaveBeenCalled();
  });
  it('ignores client metadata attempting to create an admin', async () => {
    mocks.exchange.mockResolvedValue({ data: { user: { ...user, user_metadata: { role: 'admin' } }, session: null }, error: null });
    await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid&role=admin'));
    expect(mocks.adminInsert).toHaveBeenCalledWith(expect.objectContaining({ role: 'student' }));
  });
  it('uses the admin writer for a validated non-admin role update on the authenticated user only', async () => {
    mocks.profile.mockResolvedValue({ data: { id: 'u1', role: 'student', onboarding_completed: true }, error: null });
    mocks.exchange.mockResolvedValue({ data: { user: { ...user, user_metadata: { role: 'teacher' } }, session: null }, error: null });
    await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(mocks.adminUpdate).toHaveBeenCalledWith({ role: 'teacher' });
    expect(mocks.adminEq).toHaveBeenCalledWith('id', 'u1');
    expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  });
  it('does not write a profile if code exchange fails', async () => {
    mocks.exchange.mockResolvedValue({ data: { user: null }, error: new Error('invalid code') });
    await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=invalid'));
    expect(mocks.adminInsert).not.toHaveBeenCalled();
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });
});
