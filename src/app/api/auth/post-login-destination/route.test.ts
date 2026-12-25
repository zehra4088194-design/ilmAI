import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
const { getUser, getSession, resolveMembershipRedirect, getStudentCompletionState } = vi.hoisted(() => ({
  getUser: vi.fn(), getSession: vi.fn(), resolveMembershipRedirect: vi.fn(), getStudentCompletionState: vi.fn(),
}));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser, getSession } }) }));
vi.mock('@/lib/auth/resolveMembershipRedirect', () => ({ resolveMembershipRedirect }));
vi.mock('@/lib/supabase/student-profile-completion', () => ({ getStudentCompletionState }));
vi.mock('@/lib/auth/enforceSessionLimit', () => ({ decodeSessionIdFromJwt: vi.fn(), enforceSessionLimit: vi.fn() }));
import { GET } from './route';

describe('email and returning session destinations', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getUser.mockResolvedValue({data:{user:{id:'student-1'}}});
    getSession.mockResolvedValue({data:{session:null}});
    resolveMembershipRedirect.mockResolvedValue({destination:'/practice?chapter=1'});
  });
  it.each(['required','missing','unavailable'])('routes %s profiles through setup and retains the deep link', async status => {
    getStudentCompletionState.mockResolvedValue({status});
    const response = await GET(new NextRequest('https://ilmai.study/api/auth/post-login-destination?redirect=/practice'));
    expect(await response.json()).toEqual({destination:'/onboarding/class?next=%2Fpractice%3Fchapter%3D1'});
  });
  it('allows completed students and exempt non-students to continue normally', async () => {
    getStudentCompletionState.mockResolvedValue({status:'complete',exempt:true});
    const response = await GET(new NextRequest('https://ilmai.study/api/auth/post-login-destination'));
    expect(await response.json()).toEqual({destination:'/practice?chapter=1'});
  });
});
