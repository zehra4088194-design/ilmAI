// Shared wallet types (schema `wallet`, see database/migrations/016-017). Server-side only.
export type WalletCurrency = string; // ISO 4217, e.g. 'USD' | 'PKR'
export type WalletProviderId = string; // 'paddle' | 'paypro' | 'payfast' | 'none' ...
export type StudyTier = 'FREE' | 'PRO' | 'ELITE';
export type PlanFamily = 'student' | 'parent' | 'teacher' | 'university';
export type PlanCycle = 'monthly' | 'annual' | 'one_time' | 'none';

export type PlanPrice = {
  currency: WalletCurrency;
  amount: number;
  provider: WalletProviderId;
  enabled: boolean;
  providerPriceId?: string | null;
};

export type BillingPlan = {
  id: string;
  name: string;
  description: string;
  family: PlanFamily;
  cycle: PlanCycle;
  tier: StudyTier;
  creditsPerPeriod: number;
  periodDays: number;
  features: string[];
  showOnOnline: boolean;
  active: boolean;
  sortOrder: number;
  prices: PlanPrice[];
};

/** Shape returned to ilmai.online and the public: no provider ids, no secrets. */
export type PublicPlan = Omit<BillingPlan, 'active' | 'prices'> & {
  prices: Array<Pick<PlanPrice, 'currency' | 'amount' | 'provider'>>;
};

export type CreditBalances = {
  walletBalance: number;
  walletReserved: number;
  planBalance: number;
  planReserved: number;
  planId: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  frozen: boolean;
  /** spendable now = plan allowance + wallet - what in-flight jobs have reserved */
  available: number;
};

export type WalletSettings = {
  creditsPerUsd: number;
  defaultCredits: number;
  dailyFreeCredits: number;
  minCreditsPerMsg: number;
  studyCreditWeight: number; // wallet credits per legacy study "AI credit" unit (flat feature price)
  standardModelMultiplier: number; // ilmai.online standard text model cost multiplier
  premiumModelMultiplier: number; // ilmai.online premium text model cost multiplier
};

export class WalletError extends Error {
  constructor(message: string, readonly code: 'insufficient_credits' | 'user_unavailable' | 'invalid' | 'infra' | 'not_found') {
    super(message);
    this.name = 'WalletError';
  }
}
