// @vitest-environment node
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ exchange: vi.fn(), profile: vi.fn(), sessionInsert: vi.fn(), sessionUpdate: vi.fn(), sessionEq: vi.fn(), membership: vi.fn(), adminInsert: vi.fn(), adminUpdate: vi.fn(), adminEq: vi.fn(), adminProfileEq:vi.fn(),adminProfileSelect:vi.fn() }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession: mocks.exchange }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.profile }) }), insert: mocks.sessionInsert, update: mocks.sessionUpdate }) }),
  createAdminClient: async () => ({ from: () => ({ select:mocks.adminProfileSelect,insert: mocks.adminInsert, update: mocks.adminUpdate }) }),
}));
vi.mock('@/lib/utils/siteUrl', () => ({ getRequestSiteUrl: () => 'https://ilmai.study' }));
vi.mock('@/lib/auth/resolveMembershipRedirect', () => ({ resolveMembershipRedirect: mocks.membership }));
vi.mock('@/lib/auth/enforceSessionLimit', () => ({ decodeSessionIdFromJwt: () => null, enforceSessionLimit: async () => {} }));
vi.mock('@/lib/school-erp/join-request-signup', () => ({ createInstitutionalJoinRequestFromSignup: vi.fn() }));
import { GET } from './route';
const user = { id: 'u1', email: 'student@example.test', user_metadata: { role: 'student' }, email_confirmed_at: null };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.exchange.mockResolvedValue({ data: { user, session: null }, error: null });
  mocks.profile.mockResolvedValue({ data: null, error: null });
  mocks.adminProfileEq.mockReturnValue({maybeSingle:mocks.profile});
  mocks.adminProfileSelect.mockReturnValue({eq:mocks.adminProfileEq});
  mocks.adminInsert.mockResolvedValue({ error: null });
  mocks.adminEq.mockResolvedValue({ error: null });
  mocks.adminUpdate.mockReturnValue({ eq: mocks.adminEq });
  mocks.sessionEq.mockResolvedValue({error:null});
  mocks.sessionUpdate.mockReturnValue({eq:mocks.sessionEq});
  mocks.membership.mockResolvedValue(null);
});
describe('OAuth callback profile writes after column privilege lockdown', () => {
  it('creates a missing profile with trusted server defaults using the admin writer', async () => {
    const res = await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.status).toBe(307);
    expect(mocks.adminInsert).toHaveBeenCalledWith(expect.objectContaining({ id: 'u1', role: 'student', subscription_tier: 'FREE', xp: 0 }));
    expect(mocks.sessionInsert).not.toHaveBeenCalled();
    expect(mocks.adminProfileEq).toHaveBeenCalledWith('id',user.id);
  });
  it('ignores client metadata attempting to create an admin', async () => {
    mocks.exchange.mockResolvedValue({ data: { user: { ...user, user_metadata: { role: 'admin' } }, session: null }, error: null });
    await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid&role=admin'));
    expect(mocks.adminInsert).toHaveBeenCalledWith(expect.objectContaining({ role: 'student' }));
  });
  it('does not elevate an existing role using editable signup metadata', async () => {
    mocks.profile.mockResolvedValue({ data: { id: 'u1', role: 'student', onboarding_completed: true }, error: null });
    mocks.exchange.mockResolvedValue({ data: { user: { ...user, user_metadata: { role: 'teacher' } }, session: null }, error: null });
    await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(mocks.adminUpdate).not.toHaveBeenCalledWith(expect.objectContaining({ role: 'teacher' }));
    expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  });
  it('fails closed when the exact profile lookup errors rather than treating the account as missing',async()=>{
    mocks.profile.mockResolvedValue({data:null,error:{message:'lookup unavailable'}});
    const res=await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.headers.get('location')).toBe('https://ilmai.study/login?error=profile_setup_failed');
    expect(mocks.adminInsert).not.toHaveBeenCalled();
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });
  it('does not write a profile if code exchange fails', async () => {
    mocks.exchange.mockResolvedValue({ data: { user: null }, error: new Error('invalid code') });
    await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=invalid'));
    expect(mocks.adminInsert).not.toHaveBeenCalled();
    expect(mocks.adminUpdate).not.toHaveBeenCalled();
  });
  it('requires missing gender and class after new Google sign-in',async()=>{
    const res=await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.headers.get('location')).toBe('https://ilmai.study/onboarding/class');
    expect(mocks.adminInsert).toHaveBeenCalledWith(expect.objectContaining({gender:null,grade_level:null,onboarding_completed:false}));
  });
  it('keeps existing valid class and gender on returning Google sign-in',async()=>{
    mocks.profile.mockResolvedValue({data:{role:'student',grade_level:'GRADE_9',gender:'girl',education_level:'school',onboarding_completed:true},error:null});
    mocks.exchange.mockResolvedValue({data:{user:{...user,user_metadata:{grade_level:'GRADE_12',gender:'boy',education_level:'college'}},session:null},error:null});
    const res=await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.headers.get('location')).toBe('https://ilmai.study/dashboard');
    expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  });
  it('does not replace returning university mode with stale school signup metadata',async()=>{
    mocks.profile.mockResolvedValue({data:{role:'student',education_level:'university',university_program:'BS',university_semester:'Year 2',gender:'boy',onboarding_completed:true},error:null});
    mocks.exchange.mockResolvedValue({data:{user:{...user,user_metadata:{grade_level:'GRADE_9',education_level:'school'}},session:null},error:null});
    const res=await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.headers.get('location')).toBe('https://ilmai.study/dashboard');
    expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  });
  it('asks only missing fields before opening the kids dashboard, preserving the destination',async()=>{
    mocks.profile.mockResolvedValue({data:{role:'student',education_level:'school',date_of_birth:'2024-01-01',gender:null,grade_level:null,early_learning_class:null,onboarding_completed:false},error:null});
    const res=await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.headers.get('location')).toBe('https://ilmai.study/onboarding/class?next=%2Fkids');
  });
  it('does not force non-student or institutional staff through onboarding',async()=>{
    mocks.profile.mockResolvedValue({data:{role:'student',onboarding_completed:false},error:null});
    mocks.membership.mockResolvedValue({institutionType:'school',destination:'/school-admin'});
    const res=await GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
    expect(res.headers.get('location')).toBe('https://ilmai.study/school-admin');
  });

});

it('syncs confirmation only for the matching profile email and subject', async () => {
  const confirmed = { ...user, email_confirmed_at: '2024-01-01T00:00:00Z' };
  mocks.exchange.mockResolvedValue({ data: { user: confirmed, session: null }, error: null });
  const profile = { id: user.id, role: 'student', is_email_verified: false };
  mocks.profile.mockResolvedValueOnce({ data: { ...profile, email: 'other@example.test' } });
  const visit = () => GET(new NextRequest('https://ilmai.study/api/auth/callback?code=valid'));
  await visit();
  expect(mocks.adminUpdate).not.toHaveBeenCalled();
  mocks.profile.mockResolvedValueOnce({ data: { ...profile, email: user.email } });
  const matchEmail = vi.fn().mockResolvedValue({ error: null });
  mocks.adminEq.mockReturnValueOnce({ eq: matchEmail });
  await visit();
  expect(mocks.adminUpdate).toHaveBeenCalledWith({ is_email_verified: true });
  expect(mocks.adminEq).toHaveBeenCalledWith('id', user.id);
  expect(matchEmail).toHaveBeenCalledWith('email', user.email);
});
