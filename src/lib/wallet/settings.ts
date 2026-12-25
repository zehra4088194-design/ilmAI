import 'server-only';
import { walletDb } from './client';
import type { WalletSettings } from './types';

export const DEFAULT_WALLET_SETTINGS: WalletSettings = {
  creditsPerUsd: 10000,
  defaultCredits: 500,
  dailyFreeCredits: 100,
  minCreditsPerMsg: 1,
  studyCreditWeight: 20,
  standardModelMultiplier: 1,
  premiumModelMultiplier: 4,
};

const KEYS: Record<keyof WalletSettings, string> = {
  creditsPerUsd: 'credits_per_usd',
  defaultCredits: 'default_credits',
  dailyFreeCredits: 'daily_free_credits',
  minCreditsPerMsg: 'min_credits_per_msg',
  studyCreditWeight: 'study_credit_weight',
  standardModelMultiplier: 'standard_model_multiplier',
  premiumModelMultiplier: 'premium_model_multiplier',
};

let cache: { at: number; value: WalletSettings } | null = null;
const TTL_MS = 60_000;

export function invalidateWalletSettingsCache() {
  cache = null;
}

function toPositiveInt(raw: unknown, fallback: number, allowZero = false): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  const v = Math.floor(n);
  return v > 0 || (allowZero && v === 0) ? v : fallback;
}

export function parseWalletSettings(rows: Array<{ key: string; value: unknown }>): WalletSettings {
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const pick = (k: keyof WalletSettings, allowZero = false) =>
    toPositiveInt(byKey.get(KEYS[k]), DEFAULT_WALLET_SETTINGS[k], allowZero);
  const multiplier = (k: 'standardModelMultiplier' | 'premiumModelMultiplier') => {
    const value = Number(byKey.get(KEYS[k]));
    return Number.isFinite(value) && value > 0 && value <= 20 ? value : DEFAULT_WALLET_SETTINGS[k];
  };
  return {
    creditsPerUsd: pick('creditsPerUsd'),
    defaultCredits: pick('defaultCredits', true),
    dailyFreeCredits: pick('dailyFreeCredits', true),
    minCreditsPerMsg: pick('minCreditsPerMsg'),
    studyCreditWeight: pick('studyCreditWeight'),
    standardModelMultiplier: multiplier('standardModelMultiplier'),
    premiumModelMultiplier: multiplier('premiumModelMultiplier'),
  };
}

export async function getWalletSettings(force = false, requireLive = false): Promise<WalletSettings> {
  if (!force && !requireLive && cache && Date.now() - cache.at < TTL_MS) return cache.value;
  try {
    const { data, error } = await walletDb().from('settings').select('key, value');
    if (error) throw error;
    const value = parseWalletSettings((data as Array<{ key: string; value: unknown }>) || []);
    cache = { at: Date.now(), value };
    return value;
  } catch {
    if (requireLive) throw new Error('Wallet settings are temporarily unavailable.');
    return cache?.value ?? DEFAULT_WALLET_SETTINGS;
  }
}

export async function saveWalletSettings(patch: Partial<WalletSettings>) {
  const rows = (Object.keys(patch) as Array<keyof WalletSettings>)
    .filter((k) => patch[k] !== undefined)
    .map((k) => ({ key: KEYS[k], value: patch[k], updated_at: new Date().toISOString() }));
  if (!rows.length) return;
  for (const row of rows) {
    const n = Number(row.value);
    const allowsZero = row.key === 'default_credits' || row.key === 'daily_free_credits';
    if (row.key === 'standard_model_multiplier' || row.key === 'premium_model_multiplier') {
      if (!Number.isFinite(n) || n <= 0 || n > 20) throw new Error(`Invalid value for ${row.key}`);
      continue;
    }
    if (!Number.isInteger(n) || n < (allowsZero ? 0 : 1) || n > 1_000_000_000) throw new Error(`Invalid value for ${row.key}`);
  }
  const { error } = await walletDb().from('settings').upsert(rows, { onConflict: 'key' });
  if (error) throw new Error(`Saving wallet settings failed: ${error.message}`);
  invalidateWalletSettingsCache();
}
