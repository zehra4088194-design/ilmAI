'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function StudyTextMeteringPanel() {
  const [hold, setHold] = useState('0');
  const [maxHold, setMaxHold] = useState('');
  const [localPrintedCredits, setLocalPrintedCredits] = useState('');
  const [tariffs, setTariffs] = useState('[]');
  const [imageRate, setImageRate] = useState('');
  const [ocrRate, setOcrRate] = useState('');
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch('/api/admin/billing/text-metering', { cache: 'no-store' }).then(async (r) => {
      if (!r.ok) throw new Error('Could not load token tariffs');
      const result = await r.json();
      if (cancelled) return;
      setHold(String(result.settings.holdCredits)); setMaxHold(result.settings.maxHoldCredits?.toString() ?? ''); setLocalPrintedCredits(result.settings.localPrintedPageCredits?.toString() ?? ''); setTariffs(JSON.stringify(result.settings.tariffs, null, 2)); setImageRate(result.settings.unitRates?.image?.toString() ?? ''); setOcrRate(result.settings.unitRates?.ocrPage?.toString() ?? ''); setActive(result.pilotEnabled); setReady(true);
    }).catch((e) => { if (!cancelled) toast.error(e.message); });
    return () => { cancelled = true; };
  }, []);
  async function save() {
    setSaving(true);
    try {
      const r = await fetch('/api/admin/billing/text-metering', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ holdCredits: Number(hold), maxHoldCredits: maxHold !== '' ? Number(maxHold) : null, localPrintedPageCredits: localPrintedCredits !== '' ? Number(localPrintedCredits) : null, tariffs: JSON.parse(tariffs), ...(imageRate !== '' && ocrRate !== '' ? { unitRates:{image:Number(imageRate),ocrPage:Number(ocrRate)} } : {}) }) });
      const result = await r.json();
      if (!r.ok) throw new Error(result.error || 'Save failed');
      toast.success('Study token tariffs saved');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Save failed'); }
    finally { setSaving(false); }
  }
  return <Card><CardHeader><CardTitle>Study AI usage metering</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
    <p className="text-muted-foreground">{active ? 'Usage metering enabled by server configuration.' : 'Usage metering disabled. Do not enable until shared wallet and all acceptance checks pass.'} Reported provider cost takes precedence; otherwise an approved exact-model input/output token tariff is required.</p>
    <label className="block space-y-1">Minimum credits needed per text call<Input type="number" min={0} step={1} disabled={!ready} value={hold} onChange={(e) => setHold(e.target.value)} /></label>
    <label className="block space-y-1">Optional maximum temporary reservation<Input type="number" min={Math.max(1, Number(hold) || 1)} step={1} disabled={!ready} value={maxHold} onChange={(e) => setMaxHold(e.target.value)} /></label>
    <p className="text-xs text-muted-foreground">If blank, the minimum is also the maximum. A higher maximum allows longer answers without requiring every user to have that many credits. Only verified actual usage is charged; unused reservations are released.</p>
    <label className="block space-y-1">Model tariffs (USD per million tokens)<textarea className="w-full rounded-md border bg-background p-2 font-mono text-xs" rows={10} disabled={!ready} value={tariffs} onChange={(e) => setTariffs(e.target.value)} /></label>
    <p className="text-xs text-muted-foreground">Each row needs provider, model, inputUsdPerMillion and outputUsdPerMillion. Do not invent model rates. An empty list only permits responses with a reported cost.</p>
    <label className="block space-y-1">Local printed OCR credits per readable page<Input type="number" min={1} max={1000} step={1} value={localPrintedCredits} onChange={e => setLocalPrintedCredits(e.target.value)} disabled={!ready}/></label>
    <p className="text-xs text-muted-foreground">Independent local-only printed extraction. AI explanations use the tutor&apos;s token rates. Blank disables this opt-in; it does not enable other OCR providers.</p>
    <label className="block space-y-1">USD per generated image<Input type="number" min={0} step="any" value={imageRate} onChange={e => setImageRate(e.target.value)} disabled={!ready}/></label>
    <label className="block space-y-1">USD per processed OCR page<Input type="number" min={0} step="any" value={ocrRate} onChange={e => setOcrRate(e.target.value)} disabled={!ready}/></label>
    <p className="text-xs text-muted-foreground">Enter approved real usage tariffs. Leave both blank to keep image/OCR unavailable in usage metering mode.</p>
    <Button disabled={!ready || saving} onClick={save}>Save token tariffs</Button>
  </CardContent></Card>;
}
