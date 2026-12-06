import 'server-only';
import { walletRpc } from './client';
import { WalletError, type CreditBalances } from './types';

type RawBalances = {
  walletBalance: number; walletReserved: number; planBalance: number; planReserved: number;
  planId: string | null; periodStart: string | null; periodEnd: string | null; frozen: boolean;
} | null;

export function toCreditBalances(raw: RawBalances): CreditBalances | null {
  if (!raw) return null;
  const walletAvail = Math.max(0, Number(raw.walletBalance) - Number(raw.walletReserved));
  const planAvail = Math.max(0, Number(raw.planBalance) - Number(raw.planReserved));
  return {
    walletBalance: Number(raw.walletBalance), walletReserved: Number(raw.walletReserved),
    planBalance: Number(raw.planBalance), planReserved: Number(raw.planReserved),
    planId: raw.planId ?? null, periodStart: raw.periodStart ?? null, periodEnd: raw.periodEnd ?? null,
    frozen: Boolean(raw.frozen), available: raw.frozen ? 0 : walletAvail + planAvail,
  };
}

/** Returns null if the user has no wallet row yet (call ensureWallet first). */
export async function getCreditBalances(userId: string): Promise<CreditBalances | null> {
  return toCreditBalances(await walletRpc<RawBalances>('get_credit_balances', { p_user: userId }));
}

/** Idempotent: creates the row + signup credits if a pre-wallet user shows up. */
export async function ensureWallet(userId: string): Promise<CreditBalances> {
  let balances = await getCreditBalances(userId);
  if (!balances) {
    await walletRpc('signup_grant', { p_user: userId, p_app: 'system' });
    balances = await getCreditBalances(userId);
  }
  if (!balances) throw new WalletError('Wallet unavailable', 'user_unavailable');
  return balances;
}
