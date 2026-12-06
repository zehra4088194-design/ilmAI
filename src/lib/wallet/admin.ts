import 'server-only';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/service';
import { walletDb, walletRpc } from './client';
import { listPlans } from './plans';
import { saveWalletSettings } from './settings';
import type { BillingPlan, WalletSettings } from './types';

export const planInputSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/, 'id: lowercase letters, digits, dashes'),
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(400).default(''),
  family: z.enum(['student', 'parent', 'teacher', 'university']),
  cycle: z.enum(['monthly', 'annual', 'one_time', 'none']),
  tier: z.enum(['FREE', 'PRO', 'ELITE']),
  creditsPerPeriod: z.number().int().min(0).max(1_000_000_000),
  periodDays: z.number().int().min(1).max(3660),
  features: z.array(z.string().trim().min(1).max(160)).max(30),
  showOnOnline: z.boolean(),
  active: z.boolean(),
  sortOrder: z.number().int().min(-1000).max(100000),
  prices: z.array(z.object({
    currency: z.string().regex(/^[A-Z]{3}$/),
    provider: z.string().regex(/^[a-z][a-z0-9_]{1,31}$/),
    amount: z.number().min(0).max(1_000_000),
    providerPriceId: z.string().trim().max(120).nullable().optional(),
    enabled: z.boolean(),
  }).refine((price) => !price.enabled || (price.provider === 'paddle' && price.currency === 'USD') || (price.provider === 'none' && price.amount === 0), {
    message: 'Only Paddle USD prices can be enabled until another provider is integrated.',
    path: ['enabled'],
  })).max(20).refine((prices) => new Set(prices.map((price) => `${price.currency}:${price.provider}`)).size === prices.length, 'Each currency/provider pair must be unique'),
}).superRefine((plan, context) => {
  plan.prices.forEach((price, index) => {
    if (price.enabled && price.provider === 'none' && plan.tier !== 'FREE') {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['prices', index, 'enabled'], message: 'A no-provider price is only available for the free plan.' });
    }
  });
});
export type PlanInput = z.infer<typeof planInputSchema>;

export async function adminListPlans(): Promise<BillingPlan[]> {
  return listPlans({ includeInactive: true });
}

export async function adminUpsertPlan(raw: unknown, adminEmail: string | null): Promise<void> {
  const input = planInputSchema.parse(raw);
  const db = walletDb();
  const { error } = await db.from('billing_plans').upsert({
    id: input.id, name: input.name, description: input.description, family: input.family, cycle: input.cycle,
    tier_granted: input.tier, credits_per_period: input.creditsPerPeriod, period_days: input.periodDays,
    display_features: input.features, show_on_online: input.showOnOnline, active: input.active, sort_order: input.sortOrder,
    archived_at: null,
  }, { onConflict: 'id' });
  if (error) throw new Error(`Saving plan failed: ${error.message}`);

  const rows = input.prices.map((p) => ({
    plan_id: input.id, currency: p.currency, provider: p.provider, amount: p.amount,
    provider_price_id: p.providerPriceId || null, enabled: p.enabled,
  }));
  if (rows.length) {
    const { error: priceError } = await db.from('billing_plan_prices').upsert(rows, { onConflict: 'plan_id,currency,provider' });
    if (priceError) throw new Error(`Saving plan prices failed: ${priceError.message}`);
  }
  // remove prices that were deleted in the editor
  const { data: existing, error: lookupError } = await db.from('billing_plan_prices').select('currency, provider').eq('plan_id', input.id);
  if (lookupError) throw new Error(`Loading saved plan prices failed: ${lookupError.message}`);
  const keep = new Set(rows.map((r) => `${r.currency}:${r.provider}`));
  for (const old of (existing as Array<{ currency: string; provider: string }>) || []) {
    if (!keep.has(`${old.currency}:${old.provider}`)) {
      const { error: deleteError } = await db.from('billing_plan_prices').delete().eq('plan_id', input.id).eq('currency', old.currency).eq('provider', old.provider);
      if (deleteError) throw new Error(`Removing old plan price failed: ${deleteError.message}`);
    }
  }
  const { error: auditError } = await db.from('admin_actions').insert({ admin_email: adminEmail, action: 'plan_upsert', details: { plan_id: input.id, prices: rows.length } });
  if (auditError) throw new Error(`Recording plan audit failed: ${auditError.message}`);
  await mirrorPricesToLegacySettings();
}

export async function adminArchivePlan(id: string, adminEmail: string | null): Promise<void> {
  const { error } = await walletDb().from('billing_plans').update({ active: false, archived_at: new Date().toISOString() }).eq('id', id);
  if (error) throw new Error(`Archiving plan failed: ${error.message}`);
  const { error: auditError } = await walletDb().from('admin_actions').insert({ admin_email: adminEmail, action: 'plan_archive', details: { plan_id: id } });
  if (auditError) throw new Error(`Recording plan audit failed: ${auditError.message}`);
}

/**
 * Keeps the legacy platform_settings.subscription_plans price fields in sync so every existing study page
 * (pricing cards, /subscription) shows the same numbers the checkout charges. wallet.billing_plan_prices is the source of truth.
 */
export async function mirrorPricesToLegacySettings(): Promise<void> {
  const plans = await listPlans({ includeInactive: true });
  const db = createServiceClient() as any;
  const { data: row, error: settingsError } = await db.from('platform_settings').select('value').eq('key', 'subscription_plans').maybeSingle();
  if (settingsError) throw new Error(`Loading legacy price settings failed: ${settingsError.message}`);
  if (!row?.value || typeof row.value !== 'object') return;
  const value = structuredClone(row.value) as any;
  const usd = (p: BillingPlan) => p.prices.find((x) => x.provider === 'paddle' && x.currency === 'USD' && x.enabled)?.amount;
  const pkr = (p: BillingPlan) => p.prices.find((x) => x.currency === 'PKR')?.amount;
  let changed = false;
  for (const p of plans) {
    if (p.tier === 'FREE') continue;
    if (p.family === 'student' && (p.cycle === 'monthly' || p.cycle === 'annual')) {
      const target = value.subscriptionPlans?.[p.tier]?.price;
      if (!target) continue;
      const u = usd(p); const k = pkr(p);
      if (u !== undefined && target.USD && target.USD[p.cycle] !== u) { target.USD[p.cycle] = u; changed = true; }
      if (k !== undefined && target.PKR && target.PKR[p.cycle] !== k) { target.PKR[p.cycle] = k; changed = true; }
    } else if (p.family !== 'student' && p.cycle === 'monthly') {
      const bucket = value[`${p.family}Plans`]?.[p.tier === 'PRO' ? 'paid' : 'elite'];
      const u = usd(p);
      if (bucket && u !== undefined && bucket.priceUsdMonthly !== u) { bucket.priceUsdMonthly = u; changed = true; }
    }
  }
  if (changed) {
    const { error } = await db.from('platform_settings').update({ value, updated_at: new Date().toISOString() }).eq('key', 'subscription_plans');
    if (error) throw new Error(`Mirroring prices to legacy settings failed: ${error.message}`);
  }
}

export async function adminSaveWalletSettings(patch: Partial<WalletSettings>, adminEmail: string | null) {
  await saveWalletSettings(patch);
  const { error } = await walletDb().from('admin_actions').insert({ admin_email: adminEmail, action: 'wallet_settings', details: patch });
  if (error) throw new Error(`Recording wallet settings audit failed: ${error.message}`);
}

export type AdminUserRow = { id: string; email: string | null; fullName: string | null; tier: string | null; balance: number | null; reserved: number | null; frozen: boolean | null };

export async function adminSearchUsers(query: string): Promise<AdminUserRow[]> {
  const q = query.trim().replace(/[%,()]/g, '');
  if (q.length < 3) return [];
  const pub = createServiceClient() as any;
  const { data: profiles, error } = await pub.from('profiles').select('id, email, full_name, subscription_tier')
    .or(`email.ilike.%${q}%,full_name.ilike.%${q}%`).limit(20);
  if (error) throw new Error(`User search failed: ${error.message}`);
  const ids = ((profiles as any[]) || []).map((p) => p.id);
  const { data: balances, error: balancesError } = ids.length ? await walletDb().from('balances').select('user_id, balance, reserved, frozen').in('user_id', ids) : { data: [], error: null };
  if (balancesError) throw new Error(`Loading wallet balances failed: ${balancesError.message}`);
  const byId = new Map(((balances as any[]) || []).map((b) => [b.user_id, b]));
  return ((profiles as any[]) || []).map((p) => {
    const b = byId.get(p.id);
    return { id: p.id, email: p.email, fullName: p.full_name, tier: p.subscription_tier, balance: b ? Number(b.balance) : null, reserved: b ? Number(b.reserved) : null, frozen: b ? Boolean(b.frozen) : null };
  });
}

export async function adminGetLedger(userId: string, limit = 50) {
  const { data, error } = await walletDb().from('credit_transactions')
    .select('id, created_at, app, delta, balance_after, reason, wallet_delta, plan_delta, metadata')
    .eq('user_id', userId).order('id', { ascending: false }).limit(Math.min(Math.max(limit, 1), 200));
  if (error) throw new Error(`Ledger lookup failed: ${error.message}`);
  return data as Array<Record<string, unknown>>;
}

export async function adminAdjustCredits(params: { adminId: string; adminEmail: string | null; userId: string; amount: number; reason: string }) {
  if (!Number.isInteger(params.amount) || params.amount === 0 || Math.abs(params.amount) > 10_000_000) throw new Error('Amount must be a non-zero whole number.');
  return walletRpc<{ walletBalance: number }>('admin_adjust_credits', {
    p_admin: params.adminId, p_admin_email: params.adminEmail, p_user: params.userId, p_amount: params.amount, p_reason: params.reason,
  });
}

export async function adminSetFrozen(userId: string, frozen: boolean, adminEmail: string | null) {
  await walletRpc('set_frozen', { p_user: userId, p_frozen: frozen });
  const { error } = await walletDb().from('admin_actions').insert({ admin_email: adminEmail, action: frozen ? 'wallet_freeze' : 'wallet_unfreeze', target_user_id: userId, details: {} });
  if (error) throw new Error(`Recording wallet freeze audit failed: ${error.message}`);
}
