import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GatewayChatRequest, GatewayChatResponse } from '@/lib/ai/gateway';

const mocks = vi.hoisted(() => ({
  settings: vi.fn(),
  wallet: vi.fn(),
  reserve: vi.fn(),
  settle: vi.fn(),
  release: vi.fn(),
}));
vi.mock('@/lib/ai/gateway', () => ({
  GatewayError: class GatewayError extends Error {
    constructor(message: string, public status: number) { super(message); }
  },
  gatewayChat: vi.fn(),
}));
vi.mock('./client', () => ({
  walletDb: () => ({ from: () => ({ select: () => ({ in: mocks.settings }) }) }),
}));
vi.mock('./balance', () => ({ ensureWallet: mocks.wallet }));
vi.mock('./charge', () => ({
  reserveGeneration: mocks.reserve, settleGeneration: mocks.settle, releaseGeneration: mocks.release,
  shouldUseWallet: vi.fn(), walletChargingEnabled: vi.fn(),
}));

import { meteredTextChat, textMeteringSchema, textMeteringAdminSchema } from './text-metering';

const request: GatewayChatRequest = {
  provider: 'groq', tier: 'mini', messages: [{role:'user', content:'Explain a chapter'}], maxTokens: 2048,
};
const tariff = { provider:'groq', model:'openai/gpt-oss-120b', inputUsdPerMillion:.33, outputUsdPerMillion:.71 };
function config(maxHoldCredits?: number) {
  mocks.settings.mockResolvedValue({ data: [
    {key:'study_text_metering', value:{holdCredits:10, tariffs:[tariff]}},
    ...(maxHoldCredits === undefined ? [] : [{key:'study_text_reservation_max_credits', value:maxHoldCredits}]),
    {key:'credits_per_usd', value:10000}, {key:'min_credits_per_msg', value:1},
    {key:'standard_model_multiplier', value:1}, {key:'premium_model_multiplier', value:4},
  ], error: null });
}
function response(completionTokens: number): GatewayChatResponse {
  return { text:'An answer', providerUsed:'groq', modelUsed:tariff.model,
    usage:{promptTokens:1082,completionTokens,totalTokens:1082+completionTokens,costUsd:null,raw:{}} };
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('WALLET_TOKEN_METERING_ENABLED','false');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  config(30);
  mocks.wallet.mockResolvedValue({available:470,frozen:false});
  mocks.reserve.mockImplementation(async (p) => ({id:p.id,status:'reserved',duplicate:false}));
  mocks.settle.mockResolvedValue({});
  mocks.release.mockResolvedValue({});
});
afterEach(() => {vi.restoreAllMocks();vi.unstubAllEnvs();});

describe('token-based Study text charging', () => {
  it('keeps old schema valid and rejects a maximum below the existing minimum', () => {
    expect(textMeteringSchema.safeParse({holdCredits:10,tariffs:[tariff]}).success).toBe(true);
    expect(textMeteringSchema.safeParse({holdCredits:10,maxHoldCredits:30,tariffs:[tariff]}).success).toBe(false);
    expect(textMeteringAdminSchema.safeParse({holdCredits:10,maxHoldCredits:9,tariffs:[tariff]}).success).toBe(false);
  });
  it('settles a long response at actual token cost, not the higher reservation', async () => {
    const answer = response(1100);
    expect(await meteredTextChat('u','ai_chat',request,async()=>answer)).toEqual(answer);
    expect(mocks.reserve.mock.calls[0][0].credits).toBeGreaterThanOrEqual(12);
    expect(mocks.reserve.mock.calls[0][0].credits).toBeLessThan(30);
    expect(mocks.settle).toHaveBeenCalledWith(expect.objectContaining({charge:12}));
    expect(mocks.release).not.toHaveBeenCalled();
  });
  it('lets a user with the existing ten-credit minimum receive a short answer', async () => {
    mocks.wallet.mockResolvedValue({available:10,frozen:false});
    await meteredTextChat('u','ai_chat',request,async()=>response(65));
    expect(mocks.reserve).toHaveBeenCalledWith(expect.objectContaining({credits:10}));
    expect(mocks.settle).toHaveBeenCalledWith(expect.objectContaining({charge:5}));
  });
  it('returns insufficient credits when actual usage exceeds the balance-limited reservation', async () => {
    mocks.wallet.mockResolvedValue({available:10,frozen:false});
    await expect(meteredTextChat('u','ai_chat',request,async()=>response(1100))).rejects.toMatchObject({status:402});
    expect(mocks.release).toHaveBeenCalledWith(expect.any(String),'u');
    expect(mocks.settle).not.toHaveBeenCalled();
  });
  it('preserves the original maximum if no larger ceiling has been approved', async () => {
    config();
    await expect(meteredTextChat('u','ai_chat',request,async()=>response(1100))).rejects.toMatchObject({status:503});
    expect(mocks.reserve).toHaveBeenCalledWith(expect.objectContaining({credits:10}));
    expect(mocks.release).toHaveBeenCalledWith(expect.any(String),'u');
    expect(mocks.settle).not.toHaveBeenCalled();
  });
  it('prevents simultaneous wallet reservations from spending the same credits', async () => {
    mocks.wallet.mockResolvedValue({available:20,frozen:false});
    let bank = 20;
    const holds = new Map<string,number>();
    mocks.reserve.mockImplementation(async (p) => {
      if (bank < p.credits) throw new Error('insufficient_credits');
      bank -= p.credits; holds.set(p.id,p.credits);
      return {id:p.id,status:'reserved',duplicate:false};
    });
    mocks.settle.mockImplementation(async (p) => {
      const hold=holds.get(p.id)!;
      bank += hold-p.charge; holds.delete(p.id);
    });
    let unblock!: () => void;
    let started!: () => void;
    const hasStarted = new Promise<void>(resolve => { started=resolve; });
    const wait = new Promise<void>(resolve => { unblock=resolve; });
    const first = meteredTextChat('u','ai_chat',request,async()=>{started();await wait;return response(65);});
    await hasStarted;
    const other=vi.fn(async()=>response(65));
    await expect(meteredTextChat('u','ai_chat',request,other)).rejects.toMatchObject({status:402});
    expect(other).not.toHaveBeenCalled();
    unblock(); await first;
    expect(bank).toBe(15);
    expect(holds.size).toBe(0);
  });
  it('never attempts provider work when the balance is below the original minimum', async () => {
    mocks.wallet.mockResolvedValue({available:9,frozen:false});
    const run=vi.fn(async()=>response(65));
    await expect(meteredTextChat('u','ai_chat',request,run)).rejects.toMatchObject({status:402});
    expect(run).not.toHaveBeenCalled(); expect(mocks.reserve).not.toHaveBeenCalled();
  });
  it('releases on provider failure without charging', async () => {
    await expect(meteredTextChat('u','ai_chat',request,async()=>{throw new Error('provider failed');})).rejects.toMatchObject({status:503});
    expect(mocks.release).toHaveBeenCalledOnce(); expect(mocks.settle).not.toHaveBeenCalled();
  });
});
