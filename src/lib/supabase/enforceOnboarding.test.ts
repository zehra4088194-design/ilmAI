// @vitest-environment node
import { NextRequest } from 'next/server';
import { describe, expect, it, vi } from 'vitest';
const getState=vi.hoisted(()=>vi.fn());
vi.mock('./student-profile-completion',()=>({getStudentCompletionState:getState}));
import { enforceOnboarding, isStudentStudyPath } from './enforceOnboarding';

describe('student profile gate at web/TWA entry points',()=>{
  it('covers previously omitted learning pages and APIs, not account/auth/public routes',()=>{
    for(const path of ['/projects/space-exploration','/library','/kids/english','/resource-quiz/library/id','/class-library','/teacher/shared-tests/id','/school/learning','/api/ai/full-test','/api/syllabus','/api/diagnostic','/api/resources/questions','/api/college/todays-homework','/api/search']) expect(isStudentStudyPath(path)).toBe(true);
    for(const path of ['/settings','/settings/delete-account','/onboarding/class','/api/profile/completion','/api/auth/ensure-profile','/api/public/plans','/api/payments/revenuecat/webhook','/login','/privacy','/api/health','/api/mobile/action/profile-completion']) expect(isStudentStudyPath(path)).toBe(false);
  });
  it('returns to the requested deep link on the original host after setup',async()=>{
    getState.mockResolvedValue({status:'required'});
    const res=await enforceOnboarding(new NextRequest('https://app.ilmai.study/projects/space-exploration?entry=3d-space-fabric'),{} as any,'u1');
    expect(res?.status).toBe(307);
    expect(res?.headers.get('location')).toBe('https://app.ilmai.study/onboarding/class?next=%2Fprojects%2Fspace-exploration%3Fentry%3D3d-space-fabric');
  });
  it('rejects protected API requests instead of redirecting JSON clients',async()=>{
    getState.mockResolvedValue({status:'required'});
    const res=await enforceOnboarding(new NextRequest('https://ilmai.study/api/diagnostic'),{} as any,'u1');
    expect(res?.status).toBe(403);
    expect(await res?.json()).toMatchObject({status:'profile_completion_required'});
    getState.mockResolvedValue({status:'unavailable'});
    expect((await enforceOnboarding(new NextRequest('https://ilmai.study/api/diagnostic'),{} as any,'u1'))?.status).toBe(503);
  });
  it('does not redirect complete student or non-student and leaves setup/account accessible',async()=>{
    getState.mockResolvedValue({status:'complete'});
    expect(await enforceOnboarding(new NextRequest('https://ilmai.study/dashboard'),{} as any,'u1')).toBeNull();
    getState.mockResolvedValue({status:'required'});
    expect(await enforceOnboarding(new NextRequest('https://ilmai.study/settings'),{} as any,'u1')).toBeNull();
    expect(await enforceOnboarding(new NextRequest('https://ilmai.study/onboarding/class'),{} as any,'u1')).toBeNull();
  });
});
