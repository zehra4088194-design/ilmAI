import 'server-only';
import { walletDb } from './client';
import { DEFAULT_WALLET_SETTINGS } from './settings';

/**
 * Only the public signup grant is exposed to marketing, not internal wallet settings.
 * Match wallet.setting_bigint('default_credits', 500) used by wallet.signup_grant.
 * A failed database read is unknown, rather than an unverified marketing promise.
 */
export async function getPublicSignupCredits(): Promise<number | null> {
  try {
    const { data, error } = await walletDb()
      .from('settings')
      .select('value')
      .eq('key', 'default_credits')
      .maybeSingle();
    if (error) return null;
    const value: unknown = data?.value;
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 999_999_999_999_999
      ? value
      : DEFAULT_WALLET_SETTINGS.defaultCredits;
  } catch {
    return null;
  }
}
