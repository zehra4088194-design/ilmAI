import 'server-only';
import { walletDb } from './client';
import { DEFAULT_WALLET_SETTINGS } from './settings';

/**
 * Only the public signup grant is exposed to marketing, not internal wallet settings.
 * Match wallet.setting_bigint('default_credits', 500) used by wallet.signup_grant.
 * A failed database read is unknown, rather than an unverified marketing promise.
 */
export function getPublicSignupCredits(): Promise<number | null> {
  return readFreeCreditSetting('default_credits', DEFAULT_WALLET_SETTINGS.defaultCredits);
}

/** Configured target, not a claim that a scheduled top-up has run. */
export function getDailyFreeCreditTarget(): Promise<number | null> {
  return readFreeCreditSetting('daily_free_credits', DEFAULT_WALLET_SETTINGS.dailyFreeCredits);
}

async function readFreeCreditSetting(key: 'default_credits' | 'daily_free_credits', fallback: number): Promise<number | null> {
  try {
    const { data, error } = await walletDb()
      .from('settings')
      .select('value')
      .eq('key', key)
      .maybeSingle();
    if (error) return null;
    const value: unknown = data?.value;
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 999_999_999_999_999
      ? value
      : fallback;
  } catch {
    return null;
  }
}
