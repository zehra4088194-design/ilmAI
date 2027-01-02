// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  chat: vi.fn(),
  consume: vi.fn(),
  GatewayError: class extends Error { constructor(message: string, public status: number) { super(message); } },
}));
vi.mock('@/lib/wallet/metering-context', () => ({ meteredRoute: (_feature: string, handler: unknown) => handler }));
vi.mock('@/lib/syllabus/legacy-access', () => ({ legacyQuestionAccessAllowed: async () => true }));
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'fixture' } } }) },
    from: () => ({ select: () => ({ eq: () => ({ single: async () => ({ data: { subscription_tier: 'PRO' } }) }) }) }),
  }),
}));
vi.mock('@/lib/ai/gateway', () => ({ gatewayChat: mocks.chat, GatewayError: mocks.GatewayError }));
vi.mock('@/lib/rate-limit', () => ({
  checkAiMessageLimit: async () => ({ success: true }),
  consumeAiCredits: mocks.consume,
}));
vi.mock('@/lib/platform-settings/server', () => ({ getPlatformSettings: async () => ({}) }));
vi.mock('@/lib/platform-settings/shared', () => ({ getAdminAiProvider: () => 'groq' }));
import { POST } from './route';

const valid = {
  mcqs: [{ q: 'SI unit of force?', opts: ['N', 'Pa', 'J', 'm'], correct: 0, exp: 'Force is measured in newtons.' }],
  shortQs: [{ q: 'Define force.', marks: 2, keyPoints: ['A push or pull.'] }],
  longQs: [{ q: 'Explain acceleration.', marks: 7, keyPoints: ['Rate of change of velocity.'] }],
};
const request = () => new NextRequest('https://example.test/api/vision/test-generate', {
  method: 'POST',
  body: JSON.stringify({
    text: 'Force is measured in newtons and acceleration measures the rate of change of velocity.',
    mcqCount: 1, shortCount: 1, longCount: 1,
  }),
  headers: { 'Content-Type': 'application/json' },
});

beforeEach(() => { mocks.chat.mockReset(); mocks.consume.mockReset(); });

describe('scanned test grading contract', () => {
  it('requires a structurally gradable paper before settling the gateway call and returns the actual total', async () => {
    mocks.chat.mockImplementation(async options => {
      expect(options.validateResponse(JSON.stringify(valid))).toBe(true);
      return { text: JSON.stringify(valid) };
    });
    const response = await POST(request());
    expect(response.status).toBe(200);
    expect((await response.json()).data.paper).toMatchObject({ totalMarks: 10, ...valid });
    expect(mocks.consume).toHaveBeenCalledOnce();
  });

  it.each([
    { ...valid, shortQs: [{ ...valid.shortQs[0], keyPoints: [' '] }] },
    { ...valid, longQs: [{ ...valid.longQs[0], marks: '7' }] },
    { ...valid, mcqs: [{ ...valid.mcqs[0], correct: '0' }] },
    { ...valid, mcqs: [{ ...valid.mcqs[0], opts: ['N', 'N', 'J', 'm'] }] },
    { ...valid, shortQs: [{ ...valid.shortQs[0], modelAnswer: { wrong: true } }] },
    { mcqs: [], shortQs: [], longQs: [] },
  ])('does not deliver an ungradable or empty scan-generated test', async invalid => {
    mocks.chat.mockImplementation(async options => {
      expect(options.validateResponse(JSON.stringify(invalid))).toBe(false);
      throw new mocks.GatewayError('unusable model result', 502);
    });
    const response = await POST(request());
    expect(response.status).toBe(502);
    expect((await response.json()).error).toContain('gradable test');
    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it('does not disclose raw provider errors', async () => {
    mocks.chat.mockRejectedValue(new Error('private provider internals'));
    const response = await POST(request());
    expect(response.status).toBe(503);
    expect(JSON.stringify(await response.json())).not.toContain('private provider internals');
    expect(mocks.consume).not.toHaveBeenCalled();
  });
});
