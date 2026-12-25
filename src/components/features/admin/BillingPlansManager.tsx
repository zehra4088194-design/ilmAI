'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Archive, Plus, Save, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StudyTextMeteringPanel } from './StudyTextMeteringPanel';
import type { BillingPlan, PlanPrice, WalletSettings } from '@/lib/wallet/types';

type EditablePlan = BillingPlan;
type StudyPriceState = { enabled: boolean; plans: {plan_id:string; status:string; desired_usd:number; error_code:string|null}[] };
type UserRow = { id: string; email: string | null; fullName: string | null; tier: string | null; balance: number | null; reserved: number | null; frozen: boolean | null };
type LedgerRow = { id: number; created_at: string; app: string; delta: number; balance_after: number | null; reason: string; wallet_delta: number; plan_delta: number };

const blankPlan = (): EditablePlan => ({
  id: '', name: '', description: '', family: 'student', cycle: 'monthly', tier: 'PRO', creditsPerPeriod: 0, periodDays: 30,
  features: [], showOnOnline: false, active: false, sortOrder: 100,
  prices: [{ currency: 'USD', provider: 'paddle', amount: 0, enabled: true, providerPriceId: '' }],
});

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) } });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error((json as { error?: string }).error || `Request failed (${response.status})`);
  return json as T;
}

const money = (price?: PlanPrice) => (price ? `${price.currency} ${price.amount.toLocaleString()}` : '-');

function PlanCardPreview({ plan }: { plan: EditablePlan }) {
  const live = plan.prices.find((p) => p.enabled) ?? plan.prices[0];
  return (
    <div className="rounded-xl border p-4 text-sm">
      <div className="flex items-baseline justify-between">
        <span className="text-base font-semibold">{plan.name || 'Plan name'}</span>
        <span className="text-xs uppercase text-muted-foreground">{plan.cycle}</span>
      </div>
      <p className="mt-1 text-2xl font-bold">{money(live)}</p>
      <p className="text-xs text-muted-foreground">{plan.creditsPerPeriod.toLocaleString()} AI credits / {plan.periodDays} days</p>
      <ul className="mt-3 space-y-1 text-xs">
        {plan.features.map((f, i) => <li key={i}>• {f}</li>)}
      </ul>
      <div className="mt-3 rounded-md bg-primary px-3 py-1.5 text-center text-xs font-semibold text-primary-foreground">
        {plan.tier === 'FREE' ? 'Get started' : 'Choose plan'}
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">{plan.active ? 'Active' : 'Hidden'} • {plan.showOnOnline ? 'shown on ilmai.online' : 'not on ilmai.online'}</p>
    </div>
  );
}

export function BillingPlansManager({ initialPlans, initialSettings }: { initialPlans: BillingPlan[]; initialSettings: WalletSettings }) {
  const [plans, setPlans] = useState<BillingPlan[]>(initialPlans);
  const [playPrices,setPlayPrices] = useState<StudyPriceState|null>(null);
  const [onlinePlayPrices,setOnlinePlayPrices] = useState<StudyPriceState|null>(null);
  async function refreshPlayPrices() {
    try { setPlayPrices(await api<StudyPriceState>('/api/admin/billing/study-play-prices')); }
    catch { setPlayPrices(null); }
    try { setOnlinePlayPrices(await api<StudyPriceState>('/api/admin/billing/online-play-prices')); }
    catch { setOnlinePlayPrices(null); }
  }
  useEffect(() => { void refreshPlayPrices(); const timer=setInterval(() => void refreshPlayPrices(),15000); return () => clearInterval(timer); },[]);
  const [editing, setEditing] = useState<EditablePlan | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<WalletSettings>(initialSettings);
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [selected, setSelected] = useState<UserRow | null>(null);
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const sorted = useMemo(() => [...plans].sort((a, b) => a.sortOrder - b.sortOrder), [plans]);

  async function savePlan() {
    if (!editing) return;
    setSaving(true);
    try {
      const body = { ...editing, features: editing.features.filter((f) => f.trim()) };
      const result = await api<{ plans: BillingPlan[] }>('/api/admin/billing/plans', { method: 'POST', body: JSON.stringify(body) });
      setPlans(result.plans);
      setEditing(null);
      toast.success('Plan saved. Study and Online Google Play synchronization are tracked separately.');
      void refreshPlayPrices();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function archivePlan(id: string) {
    if (!window.confirm(`Archive plan "${id}"? Existing subscribers keep their credits; it disappears from pricing.`)) return;
    try {
      const result = await api<{ plans: BillingPlan[] }>(`/api/admin/billing/plans?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      setPlans(result.plans);
      setEditing(null);
      toast.success('Plan archived');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Archive failed');
    }
  }

  async function saveSettings() {
    try {
      const result = await api<{ settings: WalletSettings }>('/api/admin/billing/settings', { method: 'POST', body: JSON.stringify(settings) });
      setSettings(result.settings);
      toast.success('Wallet settings saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Save failed');
    }
  }

  async function search() {
    try {
      const result = await api<{ users: UserRow[] }>(`/api/admin/billing/users?q=${encodeURIComponent(query)}`);
      setUsers(result.users);
      if (!result.users.length) toast.info('No users found (type at least 3 characters of an email or name).');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Search failed');
    }
  }

  async function openUser(user: UserRow) {
    setSelected(user);
    try {
      setLedger((await api<{ ledger: LedgerRow[] }>(`/api/admin/billing/users?userId=${user.id}`)).ledger);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Ledger failed');
    }
  }

  async function adjust(sign: 1 | -1) {
    if (!selected) return;
    const n = Math.abs(Math.trunc(Number(amount)));
    if (!n) return toast.error('Enter a whole number of credits.');
    if (reason.trim().length < 3) return toast.error('A reason is required (it is audit-logged).');
    try {
      await api('/api/admin/billing/credits', { method: 'POST', body: JSON.stringify({ action: 'adjust', userId: selected.id, amount: sign * n, reason: reason.trim() }) });
      toast.success(sign > 0 ? 'Credits granted' : 'Credits deducted');
      setAmount(''); setReason('');
      await search();
      await openUser(selected);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Adjustment failed');
    }
  }

  const setPrice = (index: number, patch: Partial<PlanPrice>) =>
    setEditing((cur) => (cur ? { ...cur, prices: cur.prices.map((p, i) => (i === index ? { ...p, ...patch } : p)) } : cur));

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Plans</h2>
          <Button size="sm" onClick={() => { setEditing(blankPlan()); setIsNew(true); }}><Plus className="mr-1 h-4 w-4" />New plan</Button>
        </div>
        <p className="text-xs text-muted-foreground">Study Google Play prices follow the enabled USD price. {playPrices ? (playPrices.enabled ? "Automatic sync enabled." : "Automatic sync disabled; new app sales stay paused until verified.") : "Price synchronization status unavailable."} Existing subscribers keep their original terms.</p>
        <p className="text-xs text-muted-foreground">Online Google Play follows the enabled USD price of plans marked show on ilmai.online. {onlinePlayPrices ? (onlinePlayPrices.enabled ? "Automatic sync enabled." : "Automatic sync disabled; new app sales stay paused until verified.") : "Price synchronization status unavailable."}</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((plan) => (
            <button key={plan.id} type="button" className="text-left" onClick={() => { setEditing(structuredClone(plan)); setIsNew(false); }}>
              <PlanCardPreview plan={plan} />
              <span className="mt-1 block text-[11px] text-muted-foreground">{plan.id} - click to edit</span>
              {onlinePlayPrices?.plans.find(p => p.plan_id === plan.id) && <span className="block text-xs text-muted-foreground">Online Play: {onlinePlayPrices.plans.find(p => p.plan_id === plan.id)?.status} {onlinePlayPrices.plans.find(p => p.plan_id === plan.id)?.error_code || ""}</span>}
              {playPrices?.plans.find(p => p.plan_id === plan.id) && <span className="block text-xs text-muted-foreground">Study Play: {playPrices.plans.find(p => p.plan_id === plan.id)?.status} {playPrices.plans.find(p => p.plan_id === plan.id)?.error_code || ""}</span>}
            </button>
          ))}
          {!sorted.length && <p className="text-sm text-muted-foreground">No plans yet. Run migration 021 or create one.</p>}
        </div>
      </section>

      {editing && (
        <Card>
          <CardHeader><CardTitle>{isNew ? 'New plan' : `Edit ${editing.id}`}</CardTitle></CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="space-y-3 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">Plan id<Input value={editing.id} disabled={!isNew} onChange={(e) => setEditing({ ...editing, id: e.target.value.toLowerCase() })} placeholder="student-pro-monthly" /></label>
                <label className="space-y-1">Name<Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} /></label>
                <label className="space-y-1">Family
                  <select className="h-9 w-full rounded-md border bg-background px-2" value={editing.family} onChange={(e) => setEditing({ ...editing, family: e.target.value as BillingPlan['family'] })}>
                    {['student', 'parent', 'teacher', 'university'].map((f) => <option key={f}>{f}</option>)}
                  </select></label>
                <label className="space-y-1">Study tier granted
                  <select className="h-9 w-full rounded-md border bg-background px-2" value={editing.tier} onChange={(e) => setEditing({ ...editing, tier: e.target.value as BillingPlan['tier'] })}>
                    {['FREE', 'PRO', 'ELITE'].map((f) => <option key={f}>{f}</option>)}
                  </select></label>
                <label className="space-y-1">Billing cycle
                  <select className="h-9 w-full rounded-md border bg-background px-2" value={editing.cycle} onChange={(e) => setEditing({ ...editing, cycle: e.target.value as BillingPlan['cycle'] })}>
                    {['monthly', 'annual', 'one_time', 'none'].map((f) => <option key={f}>{f}</option>)}
                  </select></label>
                <label className="space-y-1">Sort order<Input type="number" value={editing.sortOrder} onChange={(e) => setEditing({ ...editing, sortOrder: Number(e.target.value) })} /></label>
                <label className="space-y-1">AI credits per period<Input type="number" value={editing.creditsPerPeriod} onChange={(e) => setEditing({ ...editing, creditsPerPeriod: Math.max(0, Math.trunc(Number(e.target.value))) })} /></label>
                <label className="space-y-1">Period days<Input type="number" value={editing.periodDays} onChange={(e) => setEditing({ ...editing, periodDays: Math.max(1, Math.trunc(Number(e.target.value))) })} /></label>
              </div>
              <label className="block space-y-1">Description<Input value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></label>
              <label className="block space-y-1">Features (one per line)
                <textarea className="min-h-24 w-full rounded-md border bg-background p-2" value={editing.features.join('\n')} onChange={(e) => setEditing({ ...editing, features: e.target.value.split('\n') })} /></label>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2"><input type="checkbox" checked={editing.active} onChange={(e) => setEditing({ ...editing, active: e.target.checked })} />Active (visible + purchasable)</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={editing.showOnOnline} onChange={(e) => setEditing({ ...editing, showOnOnline: e.target.checked })} />Show on ilmai.online</label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between"><span className="font-medium">Prices per currency / provider</span>
                  <Button size="sm" variant="outline" onClick={() => setEditing({ ...editing, prices: [...editing.prices, { currency: 'USD', provider: 'paddle', amount: 0, enabled: true, providerPriceId: '' }] })}>Add price</Button></div>
                {editing.prices.map((price, i) => (
                  <div key={i} className="grid grid-cols-2 items-end gap-2 rounded-md border p-2 sm:grid-cols-6">
                    <label className="space-y-1">Currency<Input value={price.currency} onChange={(e) => { const currency = e.target.value.toUpperCase(); setPrice(i, { currency, enabled: currency === 'USD' && price.provider === 'paddle' ? price.enabled : false }); }} /></label>
                    <label className="space-y-1">Provider<Input value={price.provider} onChange={(e) => { const provider = e.target.value.toLowerCase(); setPrice(i, { provider, enabled: provider === 'paddle' && price.currency === 'USD' ? price.enabled : false }); }} /></label>
                    <label className="space-y-1">Amount<Input type="number" step="0.01" value={price.amount} onChange={(e) => setPrice(i, { amount: Number(e.target.value) })} /></label>
                    <label className="space-y-1 sm:col-span-2">Provider price id<Input value={price.providerPriceId ?? ''} onChange={(e) => setPrice(i, { providerPriceId: e.target.value })} placeholder={price.provider === 'paddle' ? 'optional (pri_...)' : 'coming soon'} disabled={price.provider !== 'paddle'} /></label>
                    <div className="flex items-center gap-2"><label className="flex items-center gap-1"><input type="checkbox" checked={price.enabled} disabled={price.provider !== 'paddle' || price.currency !== 'USD'} onChange={(e) => setPrice(i, { enabled: e.target.checked })} />On</label>
                      <Button size="sm" variant="ghost" onClick={() => setEditing({ ...editing, prices: editing.prices.filter((_, j) => j !== i) })}>x</Button></div>
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">Card checkout uses Paddle. Manual bank and wallet payments are reviewed in Payment proofs.</p>
              </div>

              <div className="flex gap-2">
                <Button onClick={savePlan} disabled={saving}><Save className="mr-1 h-4 w-4" />{saving ? 'Saving...' : 'Save plan'}</Button>
                <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
                {!isNew && <Button variant="ghost" onClick={() => archivePlan(editing.id)}><Archive className="mr-1 h-4 w-4" />Archive</Button>}
              </div>
            </div>
            <div><p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Live preview</p><PlanCardPreview plan={editing} /></div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Wallet settings</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
          <p className="text-xs text-muted-foreground sm:col-span-3">Signup credits apply to new wallets. A scheduled free top-up only replenishes a balance below the configured target; it is not a guaranteed additional daily grant.</p>
          {([
            ['creditsPerUsd', 'Credits per USD (10000 = 1 credit is $0.0001)'],
            ['defaultCredits', 'New-account signup credits (one time)'],
            ['dailyFreeCredits', 'Daily free top-up target (FREE tier)'],
            ['minCreditsPerMsg', 'Minimum credits per message'],
            ['studyCreditWeight', 'Study: wallet credits per old AI-credit unit'],
          ] as Array<[keyof WalletSettings, string]>).map(([key, label]) => (
            <label key={key} className="space-y-1">{label}
              <Input type="number" value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: Math.max(0, Math.trunc(Number(e.target.value))) })} /></label>
          ))}
          {([
            ['standardModelMultiplier', 'Online: standard model multiplier'],
            ['premiumModelMultiplier', 'Online: premium model multiplier'],
          ] as const).map(([key, label]) => (
            <label key={key} className="space-y-1">{label}
              <Input type="number" min="0.001" max="20" step="0.001" value={settings[key]} onChange={(e) => setSettings({ ...settings, [key]: Number(e.target.value) })} /></label>
          ))}
          <div className="sm:col-span-3"><Button onClick={saveSettings}><Save className="mr-1 h-4 w-4" />Save settings</Button></div>
        </CardContent>
      </Card>

      <StudyTextMeteringPanel />
      <Card>
        <CardHeader><CardTitle>Users &amp; AI credits</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex gap-2"><Input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void search()} placeholder="Search by email or name (3+ characters)" />
            <Button onClick={() => void search()}><Search className="mr-1 h-4 w-4" />Search</Button></div>
          {users.map((u) => (
            <button key={u.id} type="button" onClick={() => void openUser(u)} className={`flex w-full items-center justify-between rounded-md border p-2 text-left ${selected?.id === u.id ? 'border-primary' : ''}`}>
              <span>{u.fullName || '(no name)'} <span className="text-muted-foreground">{u.email}</span></span>
              <span className="text-xs">{u.tier} • {u.balance === null ? 'no wallet' : `${u.balance.toLocaleString()} credits`}{u.frozen ? ' • FROZEN' : ''}</span>
            </button>
          ))}
          {selected && (
            <div className="space-y-3 rounded-md border p-3">
              <p className="font-medium">{selected.email}</p>
              <div className="flex flex-wrap items-end gap-2">
                <label className="space-y-1">Credits<Input className="w-32" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
                <label className="flex-1 space-y-1">Reason (required, audit-logged)<Input value={reason} onChange={(e) => setReason(e.target.value)} /></label>
                <Button onClick={() => void adjust(1)}>Grant</Button>
                <Button variant="outline" onClick={() => void adjust(-1)}>Deduct</Button>
                <Button variant="ghost" onClick={async () => { try { await api('/api/admin/billing/credits', { method: 'POST', body: JSON.stringify({ action: 'freeze', userId: selected.id, frozen: !selected.frozen }) }); toast.success('Updated'); await search(); } catch (e) { toast.error(e instanceof Error ? e.message : 'Failed'); } }}>{selected.frozen ? 'Unfreeze' : 'Freeze'}</Button>
              </div>
              <div className="max-h-72 overflow-auto"><table className="w-full text-xs"><thead><tr className="text-left text-muted-foreground"><th>When</th><th>App</th><th>Change</th><th>Plan / wallet</th><th>Reason</th></tr></thead>
                <tbody>{ledger.map((row) => (<tr key={row.id} className="border-t"><td>{new Date(row.created_at).toLocaleString()}</td><td>{row.app}</td><td>{row.delta > 0 ? '+' : ''}{row.delta.toLocaleString()}</td><td>{row.plan_delta} / {row.wallet_delta}</td><td>{row.reason}</td></tr>))}</tbody></table></div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
