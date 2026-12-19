// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ role: vi.fn(), balance: vi.fn(), reserve: vi.fn(), settle: vi.fn(), release: vi.fn(), settings: vi.fn() }));
vi.mock('@/lib/ai/gateway', () => ({ GatewayError: class extends Error { constructor(message: string, public status: number) { super(message); } }, gatewayChat: vi.fn() }));
vi.mock('./client', () => ({ walletDb: () => ({ from: () => ({ select: () => ({ in: async () => ({ data: mocks.settings(), error: null }) }) }) }) }));
vi.mock('@/lib/supabase/service', () => ({ createServiceClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { role: mocks.role() }, error: null }) }) }) }) }) }));
vi.mock('./balance', () => ({ ensureWallet: mocks.balance }));
vi.mock('./charge', () => ({ reserveGeneration: mocks.reserve, settleGeneration: mocks.settle, releaseGeneration: mocks.release, shouldUseWallet: vi.fn(), walletChargingEnabled: () => true }));
import { meteredTextChat } from './text-metering';

const reply = { text: 'ok', providerUsed: 'groq', modelUsed: 'm', usage: { promptTokens: 1000, completionTokens: 1000, totalTokens: 2000, costUsd: null, raw: {} } };
const request = { provider: 'groq' as const, tier: 'mini' as const, messages: [{ role: 'user' as const, content: 'hi' }], maxTokens: 1000 };
const run = () => meteredTextChat('u', 'ai_tutor', request, vi.fn(async () => reply) as never);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.settings.mockReturnValue([
    { key: 'study_text_metering', value: { holdCredits: 500, tariffs: [{ provider: 'groq', model: 'm', inputUsdPerMillion: 1, outputUsdPerMillion: 2 }] } },
    { key: 'credits_per_usd', value: 10000 }, { key: 'min_credits_per_msg', value: 1 },
    { key: 'standard_model_multiplier', value: 1 }, { key: 'premium_model_multiplier', value: 4 },
  ]);
  mocks.role.mockReturnValue('student');
  mocks.balance.mockResolvedValue({ frozen: false, available: 100 });
  mocks.reserve.mockImplementation(async ({ id }) => ({ id, status: 'reserved', duplicate: false }));
});

describe('study charging matches ilmai.online', () => {
  it('reserves the request estimate, not the flat ceiling, and debits actual cost', async () => {
    await run(); // ceiling is 500 but the user only has 100
    expect(mocks.reserve.mock.calls[0][0].credits).toBeLessThan(100);
    expect(mocks.settle).toHaveBeenCalledTimes(1);
  });
  it('caps at the reservation when the provider reports more than estimated', async () => {
    await run();
    const hold = mocks.reserve.mock.calls[0][0].credits;
    expect(hold).toBeLessThan(30);
    expect(mocks.settle).toHaveBeenCalledWith(expect.objectContaining({ charge: hold }));
  });
  it('does not charge admins', async () => {
    mocks.role.mockReturnValue('admin');
    mocks.balance.mockResolvedValue({ frozen: false, available: 0 });
    await run();
    expect(mocks.settle).toHaveBeenCalledWith(expect.objectContaining({ charge: 0 }));
  });
});
