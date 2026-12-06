import 'server-only';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createClient } from '@/lib/supabase/server';
import { shouldUseWallet, walletChargingEnabled } from './charge';

export type WalletActor = { userId: string; feature: string; chargedCredits: number };
const storage = new AsyncLocalStorage<WalletActor>();
export const currentWalletActor = () => storage.getStore();
export const usageMeteringEnabled = () => process.env.WALLET_TOKEN_METERING_ENABLED === 'true';

// Only authenticated server-owned identities can enter the charging context.
// The legacy route continues to perform its own authorization/entitlement checks.
export async function withWalletActor<T>(userId: string, feature: string, work: () => Promise<T>): Promise<T> {
  if (!usageMeteringEnabled()) return work();
  if (!walletChargingEnabled()) throw new Error('Shared usage metering requires the shared wallet');
  const active = currentWalletActor();
  if (active) {
    if (active.userId !== userId) throw new Error('Wallet actor mismatch');
    return work();
  }
  if (!(await shouldUseWallet(userId))) return work();
  return storage.run({userId, feature, chargedCredits: 0}, work);
}
export async function withAuthenticatedWallet<T>(feature: string, work: () => Promise<T>): Promise<T> {
  if (!usageMeteringEnabled()) return work();
  const supabase = await createClient();
  const {data: {user}, error} = await supabase.auth.getUser();
  if (error || !user) throw new Error('Login required');
  return withWalletActor(user.id, feature, work);
}
export function meteredRoute<A extends unknown[]>(feature: string, handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try { return await withAuthenticatedWallet(feature, () => handler(...args)); }
    catch (error) {
      return Response.json({status:'error', error: error instanceof Error && error.message === 'Login required' ? 'Login required' : 'Shared billing is unavailable'}, {status: error instanceof Error && error.message === 'Login required' ? 401 : 503});
    }
  };
}
