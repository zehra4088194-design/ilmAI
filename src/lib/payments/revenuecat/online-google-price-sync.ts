import 'server-only';
import { createSign } from 'node:crypto';
import { walletRpc } from '@/lib/wallet/client';

const APP = 'online.ilmai.app';
const ROOT = 'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/' + APP;
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const COUNTRIES = new Set(['PKR', 'USD', 'EUR', 'INR']);
type Money = { currencyCode: string; units?: string; nanos?: number };
type Region = { regionCode: string; newSubscriberAvailability?: boolean; price?: Money };
type BasePlan = { basePlanId: string; state?: string; autoRenewingBasePlanType?: { billingPeriodDuration: string }; regionalConfigs?: Region[]; otherRegionsConfig?: { usdPrice: Money; eurPrice: Money; newSubscriberAvailability?: boolean }; [key: string]: unknown };
type Subscription = { packageName: string; productId: string; basePlans: BasePlan[]; [key: string]: unknown };
type Conversion = { convertedRegionPrices: Record<string, { regionCode: string; price: Money }>; convertedOtherRegionsPrice?: { usdPrice: Money; eurPrice: Money }; regionVersion: { version: string } };
type Job = { plan_id: string; desired_usd: number | string; revision: number; lease_token: string };
type Result = { status: 'synced' | 'draft'; prices: { country: string; currency: string; amount: number }[] };
type PlayRequest = <T>(path: string, init?: RequestInit) => Promise<T>;

class SyncError extends Error {}
const fail = (code: string): never => { throw new SyncError(code); };

function minor(m: Money): number {
  const amount = Number(m.units ?? 0) * 100 + (m.nanos ?? 0) / 10_000_000;
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100_000_000) fail('invalid_store_money');
  return amount;
}
function sameMoney(a: Money | undefined, b: Money | undefined): boolean {
  return Boolean(a && b && a.currencyCode === b.currencyCode && Number(a.units ?? 0) === Number(b.units ?? 0) && (a.nanos ?? 0) === (b.nanos ?? 0));
}
function money(usd: number): Money {
  const cents = Math.round(usd * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 100_000_000 || Math.abs(usd * 100 - cents) > 1e-6) fail('invalid_admin_usd');
  return { currencyCode: 'USD', units: String(Math.floor(cents / 100)), nanos: (cents % 100) * 10_000_000 };
}
function selection(s: Subscription, product: string, cycle: string): BasePlan {
  if (s?.packageName !== APP || s.productId !== product || !Array.isArray(s.basePlans)) fail('wrong_store_product');
  const plans = s.basePlans.filter(p => p.basePlanId === cycle);
  if (plans.length !== 1) fail('missing_store_base_plan');
  const chosen = plans[0];
  if (chosen.autoRenewingBasePlanType?.billingPeriodDuration !== (cycle === 'annual' ? 'P1Y' : 'P1M')) fail('wrong_store_billing_period');
  if (!['ACTIVE', 'DRAFT', 'INACTIVE'].includes(chosen.state ?? '')) fail('unknown_store_plan_state');
  return chosen;
}

/** Changes only the prices on the existing base plan; no creation, activation, offer or subscriber migration. */
export async function reconcileOnlinePrice(job: Job, request: PlayRequest): Promise<Result> {
  const match = /^(student)-(pro|elite)-(monthly|annual)$/.exec(job.plan_id);
  if (!match) return fail('invalid_online_plan');
  const [,family,tier,cycle] = match;
  const product = 'online_' + family + '_' + tier;
  const path = '/subscriptions/' + product;
  const before = await request<Subscription>(path);
  const plan = selection(before, product, cycle);
  // Only convert the configured regions. Never expand territory availability.
  if (!plan.regionalConfigs?.length) return fail('no_configured_store_regions');
  const baseUsd = money(Number(job.desired_usd));
  const conversion = await request<Conversion>('/pricing:convertRegionPrices', {
    method: 'POST', body: JSON.stringify({ price: baseUsd,
      ...(typeof before.taxAndComplianceSettings === 'object' && before.taxAndComplianceSettings !== null &&
      'productTaxCategoryCode' in before.taxAndComplianceSettings && typeof before.taxAndComplianceSettings.productTaxCategoryCode === 'string'
      ? { productTaxCategoryCode: before.taxAndComplianceSettings.productTaxCategoryCode } : {}) }),
  });
  if (!conversion?.regionVersion?.version || !conversion.convertedRegionPrices) return fail('missing_store_conversion');
  const regionalConfigs = plan.regionalConfigs.map(r => {
    const mapped = conversion.convertedRegionPrices[r.regionCode];
    if (!mapped?.price || mapped.regionCode !== r.regionCode || (r.price && r.price.currencyCode !== mapped.price.currencyCode)) return fail('missing_region_conversion');
    if (r.newSubscriberAvailability && !COUNTRIES.has(mapped.price.currencyCode)) return fail('unsupported_active_region_currency');
    // US is the canonical USD region: preserve the exact admin amount instead
    // of Google's optional charm-price rounding (e.g. 28.70 -> 28.99).
    if (r.regionCode === 'US' && mapped.price.currencyCode !== 'USD') return fail('wrong_us_currency');
    return { ...r, price: r.regionCode === 'US' ? baseUsd : mapped.price };
  });
  if (plan.otherRegionsConfig?.newSubscriberAvailability) return fail('unsupported_automatic_regions');
  const next = { ...plan, regionalConfigs };
  if (plan.otherRegionsConfig) {
    const converted = conversion.convertedOtherRegionsPrice;
    if (!converted?.usdPrice || !converted.eurPrice) return fail('missing_other_region_conversion');
    next.otherRegionsConfig = { ...plan.otherRegionsConfig, usdPrice: converted.usdPrice, eurPrice: converted.eurPrice };
  }
  const changed = regionalConfigs.some((r,i) => !sameMoney(r.price,plan.regionalConfigs?.[i].price)) ||
    (next.otherRegionsConfig && (!sameMoney(next.otherRegionsConfig.usdPrice,plan.otherRegionsConfig?.usdPrice) ||
      !sameMoney(next.otherRegionsConfig.eurPrice,plan.otherRegionsConfig?.eurPrice)));
  if (changed) {
    // state is output only; preserve all other base plans and settings.
    const basePlans = before.basePlans.map(p => {
      const { state: _state, ...editable } = p.basePlanId === cycle ? next : p;
      return editable;
    });
    const query = new URLSearchParams({ updateMask: 'basePlans', 'regionsVersion.version': conversion.regionVersion.version, allowMissing: 'false' });
    await request(path + '?' + query.toString(), { method: 'PATCH', body: JSON.stringify({ packageName: APP, productId: product, basePlans }) });
  }
  // Do not trust PATCH response: verify prices, region availability, and base-plan state independently.
  const verified = selection(await request<Subscription>(path), product, cycle);
  if (verified.state !== plan.state || verified.regionalConfigs?.length !== regionalConfigs.length ||
    regionalConfigs.some(r => {
      const v = verified.regionalConfigs?.find(x => x.regionCode === r.regionCode);
      return !v || Boolean(v.newSubscriberAvailability) !== Boolean(r.newSubscriberAvailability) || !sameMoney(v.price,r.price);
    }) || (next.otherRegionsConfig && (!sameMoney(verified.otherRegionsConfig?.usdPrice,next.otherRegionsConfig.usdPrice) ||
      !sameMoney(verified.otherRegionsConfig?.eurPrice,next.otherRegionsConfig.eurPrice) ||
      Boolean(verified.otherRegionsConfig?.newSubscriberAvailability) !== Boolean(next.otherRegionsConfig.newSubscriberAvailability))))
    return fail('store_price_readback_mismatch');
  if (verified.state !== 'ACTIVE') return { status: 'draft', prices: [] };
  const prices = verified.regionalConfigs!.filter(r => r.newSubscriberAvailability).map(r => ({
    country: r.regionCode, currency: r.price!.currencyCode, amount: minor(r.price!) / 100,
  }));
  if (!prices.length) return fail('no_active_verified_store_regions');
  return { status: 'synced', prices };
}

async function authorisedRequest(): Promise<PlayRequest> {
  if (process.env.ONLINE_GOOGLE_PLAY_SERVICE_ACCOUNT_JSON === process.env.STUDY_GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) throw new SyncError('credentials_not_distinct');
  let credential: { client_email?: string; private_key?: string; type?: string };
  try { credential = JSON.parse(process.env.ONLINE_GOOGLE_PLAY_SERVICE_ACCOUNT_JSON || ''); }
  catch { throw new SyncError('credentials_unconfigured'); }
  if (credential.type !== 'service_account' || !credential.client_email?.endsWith('.gserviceaccount.com') || !credential.private_key)
    throw new SyncError('credentials_invalid');
  const now = Math.floor(Date.now()/1000);
  const encode = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const jwt = encode({ alg:'RS256',typ:'JWT' }) + '.' + encode({ iss:credential.client_email,
    scope:'https://www.googleapis.com/auth/androidpublisher',aud:TOKEN_URL,iat:now,exp:now+600 });
  const signature = createSign('RSA-SHA256').update(jwt).sign(credential.private_key).toString('base64url');
  const res = await fetch(TOKEN_URL, { method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:jwt+'.'+signature }),
    signal:AbortSignal.timeout(15_000),redirect:'error' });
  if (!res.ok) throw new SyncError('google_oauth_' + res.status);
  const token = (await res.json()).access_token;
  if (typeof token !== 'string' || !token) throw new SyncError('google_oauth_invalid');
  return async <T>(path: string, init?: RequestInit) => {
    const res = await fetch(ROOT+path, { ...init, headers:{ Authorization:'Bearer '+token,'Content-Type':'application/json' },
      signal:AbortSignal.timeout(15_000),redirect:'error' });
    if (!res.ok) throw new SyncError('google_play_http_' + res.status);
    return await res.json() as T;
  };
}

export async function runOnlinePriceSync() {
  if (process.env.ONLINE_GOOGLE_PLAY_PRICE_SYNC_ENABLED !== 'true') return { status:'disabled' };
  const job = await walletRpc<Job | null>('online_play_claim_price',{});
  if (!job) return { status:'idle' };
  try {
    const result = await reconcileOnlinePrice(job,await authorisedRequest());
    const applied = await walletRpc<boolean>('online_play_finish_price',{ p_plan:job.plan_id,p_revision:job.revision,p_token:job.lease_token,
      p_status:result.status,p_error:null,p_prices:result.prices });
    return { status:applied ? result.status : 'superseded',planId:job.plan_id };
  } catch (error) {
    const code = error instanceof SyncError ? error.message : 'google_play_sync_failed';
    await walletRpc('online_play_finish_price',{ p_plan:job.plan_id,p_revision:job.revision,p_token:job.lease_token,
      p_status:'failed',p_error:code,p_prices:[] });
    return { status:'failed',planId:job.plan_id,error:code };
  }
}
