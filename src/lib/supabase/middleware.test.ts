// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ user: vi.fn(), profile: vi.fn(), sessionUpdate: vi.fn(), serviceUpdate: vi.fn(), serviceEq: vi.fn(), service: vi.fn() }));
vi.mock('@supabase/ssr', () => ({ createServerClient: () => ({ auth: { getUser: mocks.user }, from: () => ({ select: () => ({ eq: () => ({ single: mocks.profile }) }), update: mocks.sessionUpdate }) }) }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: mocks.service }));
beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks();
  vi.stubEnv('ADMIN_EMAILS', 'owner@example.test');
  mocks.user.mockResolvedValue({ data: { user: { id: 'u1', email: 'owner@example.test' } } });
  mocks.profile.mockResolvedValue({ data: { subscription_tier: 'FREE', subscription_expires_at: null } });
  mocks.serviceEq.mockResolvedValue({ error: null });
  mocks.serviceUpdate.mockReturnValue({ eq: mocks.serviceEq });
  mocks.service.mockReturnValue({ from: () => ({ update: mocks.serviceUpdate }) });
});
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });
describe('middleware privileged profile self-heal', () => {
  it('writes the allowlisted admin tier through the service client only', async () => {
    const { updateSession } = await import('./middleware');
    await updateSession(new NextRequest('https://ilmai.study/dashboard'));
    expect(mocks.serviceUpdate).toHaveBeenCalledWith({ subscription_tier: 'ELITE', subscription_expires_at: null });
    expect(mocks.serviceEq).toHaveBeenCalledWith('id', 'u1');
    expect(mocks.sessionUpdate).not.toHaveBeenCalled();
  });
  it('never creates a privileged writer for a normal account', async () => {
    mocks.user.mockResolvedValue({ data: { user: { id: 'u2', email: 'student@example.test' } } });
    const { updateSession } = await import('./middleware');
    await updateSession(new NextRequest('https://ilmai.study/dashboard'));
    expect(mocks.service).not.toHaveBeenCalled();
  });
  it('does not rewrite an already-correct admin tier', async () => {
    mocks.profile.mockResolvedValue({ data: { subscription_tier: 'ELITE', subscription_expires_at: null } });
    const { updateSession } = await import('./middleware');
    await updateSession(new NextRequest('https://ilmai.study/dashboard'));
    expect(mocks.service).not.toHaveBeenCalled();
  });
  it('logs a returned database error while keeping the session usable', async () => {
    mocks.serviceEq.mockResolvedValue({ error: { message: 'connection lost' } });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { updateSession } = await import('./middleware');
    expect((await updateSession(new NextRequest('https://ilmai.study/dashboard'))).user?.id).toBe('u1');
    expect(error).toHaveBeenCalled();
  });
});
