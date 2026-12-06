import { describe, it, expect, vi, afterEach } from 'vitest';
vi.mock('./charge', () => ({shouldUseWallet: async (id:string) => id !== 'sponsored', walletChargingEnabled: () => process.env.WALLET_CHARGING_ENABLED === 'true'}));
vi.mock('@/lib/supabase/server', () => ({createClient: async () => ({auth:{getUser: async () => ({data:{user:null}})}})}));
import { currentWalletActor, withWalletActor, meteredRoute } from './metering-context';
afterEach(() => vi.unstubAllEnvs());
describe('authenticated usage scope', () => {
  function enable() { vi.stubEnv('WALLET_TOKEN_METERING_ENABLED','true'); vi.stubEnv('WALLET_CHARGING_ENABLED','true'); }
  it('isolates concurrent requests and never leaks an actor', async () => {
    enable();
    const run = (id:string) => withWalletActor(id,'chat', async () => { await Promise.resolve(); expect(currentWalletActor()?.userId).toBe(id); return currentWalletActor()?.userId; });
    expect(await Promise.all([run('one'),run('two')])).toEqual(['one','two']);
    expect(currentWalletActor()).toBeUndefined();
  });
  it('rejects changing the authenticated user inside an operation', async () => {
    enable(); await expect(withWalletActor('one','chat',() => withWalletActor('two','chat',async()=>null))).rejects.toThrow('Wallet actor mismatch');
  });
  it('does not bill sponsored accounts from the shared wallet', async () => {
    enable(); expect(await withWalletActor('sponsored','chat',async()=>currentWalletActor())).toBeUndefined();
  });
  it('fails closed when wallet is disabled or user is unauthenticated', async () => {
    enable(); expect((await meteredRoute('chat',async()=>new Response('ok'))()).status).toBe(401);
    vi.stubEnv('WALLET_CHARGING_ENABLED','false'); await expect(withWalletActor('one','chat',async()=>null)).rejects.toThrow('Shared usage metering requires');
  });
});
