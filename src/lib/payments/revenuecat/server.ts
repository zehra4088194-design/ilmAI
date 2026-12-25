import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase/service';
import { walletDb, walletRpc } from '@/lib/wallet/client';
import { walletChargingEnabled } from '@/lib/wallet/charge';
import { STUDY_PLAY_OFFERING, type StudyPlayEvent } from './event';

export type PlayPrice = { currency: string; priceMinor: number };
export type PlayPlan = {
  id: string; packageIdentifier: string; productIdentifier: string; displayName: string;
  tier: 'PRO' | 'ELITE'; cycle: 'monthly' | 'annual'; credits: number;
  priceMinor: number; currency: string; prices: PlayPrice[];
};
type PlayState = {
  available: boolean; plans: PlayPlan[]; reason?: string; tier: 'FREE' | 'PRO' | 'ELITE';
  expiresAt: string | null; balance: number | null; pending: boolean;
};
const token = () => process.env.STUDY_REVENUECAT_WEBHOOK_TOKEN || '';
export function webhookConfigured(): boolean { return token().length >= 32 && token().length <= 256; }
export function validWebhookAuthorization(header: string | null): boolean {
  if (!webhookConfigured() || !header || header.length > 300) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from('Bearer ' + token());
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function studyPlayBillingEnabled(): boolean {
  return process.env.STUDY_REVENUECAT_BILLING_ENABLED === 'true' &&
    process.env.WALLET_BILLING_ENABLED !== 'false' && walletChargingEnabled() && webhookConfigured();
}

export function studyPlayNewSalesEnabled(): boolean {
  return studyPlayBillingEnabled() && process.env.STUDY_REVENUECAT_NEW_SALES_ENABLED === 'true';
}

export async function readStudyPlayState(userId: string): Promise<PlayState> {
  const state = await walletRpc<PlayState>('study_play_catalog', { p_user: userId });
  if (!state || !Array.isArray(state.plans)) throw new Error('Study Play status unavailable');
  if (!studyPlayBillingEnabled()) {
    return { ...state, available: false, plans: [], pending: false, reason: 'Google Play billing is not enabled yet.' };
  }
  if (!studyPlayNewSalesEnabled()) {
    return { ...state, plans: [], reason: 'New Google Play subscriptions are paused. Existing subscriptions and restore remain available.' };
  }
  return state;
}

export function studyPlayCatalog(state: PlayState) {
  return { available: state.available, offeringId: STUDY_PLAY_OFFERING, plans: state.plans, reason: state.reason };
}
export function studyPlayStatus(state: PlayState) {
  return { available: state.available, tier: state.tier, expiresAt: state.expiresAt, balance: state.balance, pending: state.pending, reason: state.reason };
}
export async function applyStudyPlayEvent(event: StudyPlayEvent) {
  // Verify the provider's asserted app identity with authoritative Supabase Admin Auth.
  // This is not a client JWT, and a profile row alone does not prove non-anonymous ownership.
  const { data, error } = await createServiceClient().auth.admin.getUserById(event.userId);
  if (error || !data.user || data.user.id !== event.userId || data.user.is_anonymous || (!data.user.email && !data.user.phone)) {
    throw new Error('Unknown Play billing identity');
  }
  return walletRpc<{ status: 'processed' | 'ignored' | 'held'; duplicate?: boolean }>('study_play_apply_event', { p_event: event, p_allow_initial: studyPlayNewSalesEnabled() });
}
export async function recordStudyPlayReview(eventId: string, reason: string) {
  // Unsupported identity/product is held, not attributed to any account or credited.
  const { error } = await walletDb().from('webhook_events').upsert({
    provider: 'google_play', event_id: eventId, event_type: 'REVIEW', status: 'failed', error: reason, payload: {},
  }, { onConflict: 'provider,event_id', ignoreDuplicates: true });
  if (error) throw new Error('Unable to record Play review');
}
