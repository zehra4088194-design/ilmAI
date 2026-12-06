'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function StudyTextMeteringPanel() {
  const [hold, setHold] = useState('0');
  const [tariffs, setTariffs] = useState('[]');
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/billing/text-metering', { cache: 'no-store' }).then(async (r) => {
      if (!r.ok) throw new Error('Could not load token tariffs');
      const result = await r.json();
      if (cancelled) return;
      setHold(String(result.settings.holdCredits)); setTariffs(JSON.stringify(result.settings.tariffs, null, 2)); setActive(result.pilotEnabled); setReady(true);
    }).catch((e) => { if (!cancelled) toast.error(e.message); });
    return () => { cancelled = true; };
  }, []);
  async function save() {
    setSaving(true);
    try {
      const r = await fetch('/api/admin/billing/text-metering', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ holdCredits: Number(hold), tariffs: JSON.parse(tariffs) }) });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'Save failed');
      toast.success('Study token tariffs saved');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSaving(false); }
  }
  return <Card><CardHeader><CardTitle>Study text usage metering (pilot)</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
    <p className="text-muted-foreground">{active ? 'Pilot enabled by server configuration.' : 'Pilot disabled. Do not enable until shared wallet and all acceptance checks pass.'} Reported provider cost takes precedence; otherwise an approved exact-model input/output token tariff is required.</p>
    <label className="block space-y-1">Maximum credits reserved per chat request<Input type="number" min={0} step={1} disabled={!ready} value={hold} onChange={(e) => setHold(e.target.value)} /></label>
    <label className="block space-y-1">Model tariffs (USD per million tokens)<textarea className="w-full rounded-md border bg-background p-2 font-mono text-xs" rows={10} disabled={!ready} value={tariffs} onChange={(e) => setTariffs(e.target.value)} /></label>
    <p className="text-xs text-muted-foreground">Each row needs provider, model, inputUsdPerMillion and outputUsdPerMillion. Do not invent model rates. An empty list only permits responses with a reported cost.</p>
    <Button disabled={!ready || saving} onClick={save}>Save token tariffs</Button>
  </CardContent></Card>;
}
