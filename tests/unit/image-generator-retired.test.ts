import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const { getUser, gatewayImage, checkAiMessageLimit, consumeAiCredits, redirect } = vi.hoisted(() => ({
  getUser: vi.fn(),
  gatewayImage: vi.fn(),
  checkAiMessageLimit: vi.fn(),
  consumeAiCredits: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser } }) }));
vi.mock('@/lib/ai/gateway', () => ({ gatewayImage }));
vi.mock('@/lib/rate-limit', () => ({ checkAiMessageLimit, consumeAiCredits }));
vi.mock('next/navigation', () => ({ redirect }));

import { POST } from '@/app/api/image/generate/route';
import RetiredImageGeneratorPage from '@/app/(dashboard)/image-generator/page';

function request() {
  return new NextRequest('https://ilmai.study/api/image/generate', {
    method: 'POST',
    body: JSON.stringify({ prompt: 'Study diagram' }),
  });
}

describe('retired Study image generation', () => {
  beforeEach(() => vi.clearAllMocks());

  it('redirects old page bookmarks to the dashboard', () => {
    RetiredImageGeneratorPage();
    expect(redirect).toHaveBeenCalledWith('/dashboard');
  });

  it('keeps authentication required for old clients', async () => {
    getUser.mockResolvedValue({ data: { user: null } });
    const response = await POST(request());
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: 'Login required' });
    expect(gatewayImage).not.toHaveBeenCalled();
    expect(consumeAiCredits).not.toHaveBeenCalled();
  });

  it('returns a clear retired-feature response without consuming quota, credits or provider calls', async () => {
    getUser.mockResolvedValue({ data: { user: { id: 'test-user' } } });
    const response = await POST(request());
    expect(response.status).toBe(410);
    expect(await response.json()).toMatchObject({ error: 'Image generation is no longer available in Study.' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(checkAiMessageLimit).not.toHaveBeenCalled();
    expect(consumeAiCredits).not.toHaveBeenCalled();
    expect(gatewayImage).not.toHaveBeenCalled();
  });
});
